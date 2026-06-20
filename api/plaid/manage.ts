import type { VercelRequest, VercelResponse } from '@vercel/node'
import type { AccountBase } from 'plaid'
import { Products, CountryCode } from 'plaid'
import { requireAuth } from '../_auth.js'
import { prisma } from '../_db.js'
import { shouldThrottleSync, syncAllTransactionItems, syncPlaidItemTransactions, applyKeywordRulesToExistingTransactions, deduplicateApplePayTransactions, plaidClient } from '../_plaidSync.js'

// ── Sync helpers ────────────────────────────────────────────────────────────

const INSTITUTION_PLAID_KEY_MAP: Array<{
  keywords: string[]
  plaidKey: string
  accountFilter?: (acct: AccountBase) => boolean
}> = [
  { keywords: ['wells fargo', 'wellsfargo', 'platypus'], plaidKey: 'wells_fargo' },
  { keywords: ['chase', 'jpmorgan'],                     plaidKey: 'chase' },
  { keywords: ['amex', 'american express'],              plaidKey: 'amex' },
  { keywords: ['discover'],                              plaidKey: 'discover' },
  {
    keywords: ['fidelity'],
    plaidKey: 'roth_ira',
    accountFilter: (a) => (a.subtype ?? '').toLowerCase().includes('ira'),
  },
  {
    keywords: ['fidelity'],
    plaidKey: 'k401',
    accountFilter: (a) => (a.subtype ?? '').toLowerCase().includes('401'),
  },
  { keywords: ['robinhood'], plaidKey: 'robinhood' },
]

function resolveBalanceEntries(institution: string) {
  const lower = institution.toLowerCase()
  return INSTITUTION_PLAID_KEY_MAP.filter((e) => e.keywords.some((k) => lower.includes(k)))
}

async function handleSync(req: VercelRequest, res: VercelResponse) {
  const type = req.query.type as string

  if (type === 'all') {
    const force = req.query.force === 'true'
    try {
      const itemCount = await prisma.plaidItem.count({ where: { product: 'transactions' } })
      if (itemCount === 0) {
        return res.status(200).json({ synced: 0, imported: 0, skipped: true })
      }

      if (!force && (await shouldThrottleSync())) {
        const items = await prisma.plaidItem.findMany({
          where: { product: 'transactions' },
          select: { lastSynced: true },
        })
        const latest = items.reduce<Date | null>((max, item) => {
          if (!item.lastSynced) return max
          return !max || item.lastSynced > max ? item.lastSynced : max
        }, null)

        await applyKeywordRulesToExistingTransactions()
        return res.status(200).json({ synced: 0, imported: 0, skipped: true, lastSynced: latest?.toISOString() ?? null })
      }

      const resetCursor = req.query.resetCursor === 'true'
      const result = await syncAllTransactionItems(resetCursor)
      return res.status(200).json({ ...result, skipped: false, lastSynced: new Date().toISOString() })
    } catch (err) {
      console.error('Plaid sync-all error:', err)
      return res.status(500).json({ error: 'Sync failed' })
    }
  }

  if (type === 'deduplicate') {
    try {
      const removed = await deduplicateApplePayTransactions()
      return res.status(200).json({ removed })
    } catch (err) {
      console.error('Plaid deduplicate error:', err)
      return res.status(500).json({ error: 'Deduplication failed' })
    }
  }

  if (type === 'transactions') {
    const { itemId } = req.body as { itemId: string }
    try {
      const result = await syncPlaidItemTransactions(itemId)
      return res.status(200).json(result)
    } catch (err) {
      if (err instanceof Error && err.message === 'Plaid item not found') {
        return res.status(404).json({ error: err.message })
      }
      console.error('Plaid sync-transactions error:', err)
      return res.status(500).json({ error: 'Sync failed' })
    }
  }

  if (type === 'balances') {
    const { itemId } = (req.body ?? {}) as { itemId?: string }
    const items = itemId
      ? await prisma.plaidItem.findMany({ where: { itemId } })
      : await prisma.plaidItem.findMany()

    if (items.length === 0) {
      return res.status(404).json({ error: 'No Plaid items found' })
    }

    const now = new Date()
    const year = now.getFullYear()
    const month = now.getMonth() + 1

    const snapshot = await prisma.savingsSnapshot.upsert({
      where: { year_month: { year, month } },
      update: {},
      create: { year, month, efCapReached: false },
    })

    let updated = 0
    const errors: string[] = []

    for (const item of items) {
      try {
        const response = await plaidClient.accountsBalanceGet({ access_token: item.accessToken })
        const entries = resolveBalanceEntries(item.institution)

        if (entries.length === 0) {
          errors.push(`No plaidKey mapping for institution: ${item.institution}`)
          continue
        }

        for (const entry of entries) {
          const accounts = entry.accountFilter
            ? response.data.accounts.filter(entry.accountFilter)
            : response.data.accounts

          if (accounts.length === 0) continue

          const savingsAccount = await prisma.savingsAccount.findFirst({ where: { plaidKey: entry.plaidKey } })
          if (!savingsAccount) {
            errors.push(`No SavingsAccount found for plaidKey: ${entry.plaidKey}`)
            continue
          }

          const totalBalance = accounts.reduce((sum, acct) => {
            return sum + (acct.balances.current ?? acct.balances.available ?? 0)
          }, 0)

          await prisma.savingsAccountBalance.upsert({
            where: { snapshotId_accountId: { snapshotId: snapshot.id, accountId: savingsAccount.id } },
            update: { balance: totalBalance },
            create: { snapshotId: snapshot.id, accountId: savingsAccount.id, balance: totalBalance },
          })

          updated++
        }

        await prisma.plaidItem.update({ where: { itemId: item.itemId }, data: { lastSynced: new Date() } })
      } catch (err) {
        console.error(`sync-balances error for item ${item.itemId}:`, err)
        errors.push(`Failed to sync ${item.institution}: ${err instanceof Error ? err.message : String(err)}`)
      }
    }

    return res.status(200).json({ updated, errors: errors.length > 0 ? errors : undefined })
  }

  if (type === 'holdings') {
    const { itemId } = req.body as { itemId: string }
    const balanceInclude = {
      balances: {
        include: { account: true },
        orderBy: { account: { sortOrder: 'asc' as const } },
      },
    }

    const plaidItem = await prisma.plaidItem.findUnique({ where: { itemId } })
    if (!plaidItem || plaidItem.product !== 'investments') {
      return res.status(404).json({ error: 'Investment Plaid item not found' })
    }

    try {
      const response = await plaidClient.investmentsHoldingsGet({ access_token: plaidItem.accessToken })
      const { holdings, securities } = response.data
      const securityMap = new Map(securities.map((s) => [s.security_id, s]))

      const totalValue = holdings.reduce(
        (sum, h) => sum + (h.institution_value ?? h.quantity * (h.cost_basis ?? 0)),
        0
      )

      // Compute total gain directly from Plaid's raw data
      const totalCostBasis = holdings
        .filter((h) => h.cost_basis !== null && h.cost_basis !== undefined)
        .reduce((sum, h) => sum + h.cost_basis!, 0)
      const totalCurrentOfCostHoldings = holdings
        .filter((h) => h.cost_basis !== null && h.cost_basis !== undefined)
        .reduce((sum, h) => sum + (h.institution_value ?? h.quantity * (h.institution_price ?? 0)), 0)
      const portfolioTotalGain = totalCurrentOfCostHoldings - totalCostBasis

      // Build map of current tickers from Plaid so we can remove stale holdings
      const currentTickers = new Set(
        holdings.map((h) => securityMap.get(h.security_id)?.ticker_symbol ?? null).filter((t): t is string => t !== null)
      )

      await Promise.all(
        holdings.map((h) => {
          const security = securityMap.get(h.security_id)
          const ticker = security?.ticker_symbol ?? null
          const name = security?.name ?? security?.ticker_symbol ?? 'Unknown'
          const currentValue = h.institution_value ?? h.quantity * (h.institution_price ?? 0)

          return prisma.investmentHolding.upsert({
            where: { plaidItemId_ticker: { plaidItemId: plaidItem.id, ticker: ticker ?? '' } },
            update: { name, quantity: h.quantity, costBasis: h.cost_basis ?? null, currentValue, currentPrice: h.institution_price ?? null, syncedAt: new Date() },
            create: { plaidItemId: plaidItem.id, ticker, name, quantity: h.quantity, costBasis: h.cost_basis ?? null, currentValue, currentPrice: h.institution_price ?? null },
          })
        })
      )

      // Remove holdings that are no longer in Robinhood
      await prisma.investmentHolding.deleteMany({
        where: { plaidItemId: plaidItem.id, ticker: { notIn: Array.from(currentTickers) } },
      })

      // Persist portfolio-level gain computed from Plaid's raw response
      await prisma.appSettings.upsert({
        where: { id: 'default' },
        update: { portfolioCostBasis: totalCostBasis, portfolioTotalGain },
        create: { id: 'default', portfolioCostBasis: totalCostBasis, portfolioTotalGain },
      })

      const institution = plaidItem.institution.toLowerCase()
      let plaidKey: string | null = null
      if (institution.includes('robinhood')) plaidKey = 'robinhood'
      else if (institution.includes('401')) plaidKey = 'k401'
      else plaidKey = 'roth_ira'

      const account = plaidKey ? await prisma.savingsAccount.findFirst({ where: { plaidKey } }) : null
      if (!account) {
        return res.status(404).json({ error: `No savings account configured for Plaid key "${plaidKey}"` })
      }

      const now = new Date()
      const year = now.getFullYear()
      const month = now.getMonth() + 1

      const snapshot = await prisma.savingsSnapshot.upsert({
        where: { year_month: { year, month } },
        update: {},
        create: { year, month, efCapReached: false },
      })

      await prisma.savingsAccountBalance.upsert({
        where: { snapshotId_accountId: { snapshotId: snapshot.id, accountId: account.id } },
        update: { balance: totalValue },
        create: { snapshotId: snapshot.id, accountId: account.id, balance: totalValue },
      })

      const updatedSnapshot = await prisma.savingsSnapshot.findUniqueOrThrow({
        where: { id: snapshot.id },
        include: balanceInclude,
      })

      await prisma.plaidItem.update({ where: { itemId }, data: { lastSynced: new Date() } })

      const persistedHoldings = await prisma.investmentHolding.findMany({
        where: { plaidItemId: plaidItem.id },
        orderBy: { currentValue: 'desc' },
      })

      return res.status(200).json({ totalValue, snapshot: updatedSnapshot, holdings: persistedHoldings })
    } catch (err: any) {
      const detail = err?.response?.data ?? err?.message ?? String(err)
      console.error('Plaid sync-holdings error:', detail)
      return res.status(500).json({ error: 'Holdings sync failed', detail })
    }
  }

  return res.status(400).json({ error: 'Unknown sync type' })
}

// ── Main handler ────────────────────────────────────────────────────────────

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Plaid webhook — no auth, called by Plaid's servers
  if (req.method === 'POST' && req.body && typeof req.body.webhook_type === 'string') {
    const { webhook_type, webhook_code, item_id } = req.body as {
      webhook_type: string
      webhook_code: string
      item_id: string
    }

    res.status(200).json({ received: true })

    if (webhook_type === 'TRANSACTIONS') {
      const syncCodes = ['SYNC_UPDATES_AVAILABLE', 'INITIAL_UPDATE', 'HISTORICAL_UPDATE']
      if (syncCodes.includes(webhook_code) && item_id) {
        try {
          await syncPlaidItemTransactions(item_id)
        } catch (err) {
          console.error('[webhook] transaction sync failed for item', item_id, err)
        }
      }
    }

    return
  }

  if (!requireAuth(req, res)) return

  // Sync operations (?type=all|transactions|balances|holdings)
  if (req.method === 'POST' && req.query.type) {
    return handleSync(req, res)
  }

  // GET — list linked items
  if (req.method === 'GET') {
    const items = await prisma.plaidItem.findMany({
      select: { id: true, itemId: true, institution: true, product: true, lastSynced: true },
      orderBy: { createdAt: 'asc' },
    })
    return res.status(200).json(items)
  }

  // DELETE — remove item and its transactions
  if (req.method === 'DELETE') {
    const { itemId } = req.query as { itemId: string }
    const item = await prisma.plaidItem.findUnique({ where: { itemId }, select: { institution: true } })
    if (item) {
      await prisma.$transaction([
        prisma.transaction.deleteMany({ where: { plaidInstitution: item.institution } }),
        prisma.plaidItem.delete({ where: { itemId } }),
      ])
    }
    return res.status(204).end()
  }

  if (req.method === 'POST') {
    const action = req.query.action as string | undefined

    if (action === 'link-token') {
      const { product, institution_id } = req.body as {
        product: 'transactions' | 'investments'
        institution_id?: string
      }

      const products: Products[] = product === 'investments' ? [Products.Investments] : [Products.Transactions]

      const appUrl = process.env.APP_URL
      const redirectUri = appUrl ? `${appUrl}/oauth` : undefined
      const webhookUrl = appUrl ? `${appUrl}/api/plaid/manage` : undefined

      try {
        const response = await plaidClient.linkTokenCreate({
          user: {
            client_user_id: 'budget-owner',
            ...(process.env.PLAID_ENV === 'production' && process.env.USER_PHONE_NUMBER ? { phone_number: process.env.USER_PHONE_NUMBER } : {}),
            ...(process.env.PLAID_ENV === 'production' && process.env.USER_EMAIL        ? { email_address: process.env.USER_EMAIL }        : {}),
          },
          client_name: 'Budget Tracker',
          products,
          country_codes: [CountryCode.Us],
          language: 'en',
          ...(institution_id ? { institution_id } : {}),
          ...(redirectUri ? { redirect_uri: redirectUri } : {}),
          ...(webhookUrl ? { webhook: webhookUrl } : {}),
        })
        return res.status(200).json({ link_token: response.data.link_token })
      } catch (err: any) {
        const detail = err?.response?.data ?? err?.message ?? String(err)
        console.error('Plaid create-link-token error:', detail)
        return res.status(500).json({ error: 'Failed to create link token', detail })
      }
    }

    if (action === 'exchange') {
      const { public_token, institution, product } = req.body as {
        public_token: string
        institution: string
        product: 'transactions' | 'investments'
      }

      try {
        const response = await plaidClient.itemPublicTokenExchange({ public_token })
        const { access_token, item_id } = response.data

        await prisma.plaidItem.upsert({
          where: { itemId: item_id },
          update: { accessToken: access_token, institution, product },
          create: { itemId: item_id, accessToken: access_token, institution, product },
        })

        return res.status(200).json({ ok: true, institution, product, itemId: item_id })
      } catch (err) {
        console.error('Plaid exchange-token error:', err)
        return res.status(500).json({ error: 'Failed to exchange token' })
      }
    }

    if (action === 'update-webhook') {
      const appUrl = process.env.APP_URL
      if (!appUrl) return res.status(400).json({ error: 'APP_URL not configured' })
      const webhook = `${appUrl}/api/plaid/manage`
      const items = await prisma.plaidItem.findMany({ select: { itemId: true, accessToken: true } })
      const results = await Promise.allSettled(
        items.map((item) => plaidClient.itemWebhookUpdate({ access_token: item.accessToken, webhook }))
      )
      const failed = results.filter((r) => r.status === 'rejected').length
      return res.status(200).json({ updated: items.length - failed, failed })
    }

    return res.status(400).json({ error: 'Unknown action' })
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
