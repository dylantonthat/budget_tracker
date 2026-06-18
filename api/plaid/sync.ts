import type { VercelRequest, VercelResponse } from '@vercel/node'
import type { AccountBase } from 'plaid'
import { requireAuth } from '../_auth.js'
import { prisma } from '../_db.js'
import { shouldThrottleSync, syncAllTransactionItems, syncPlaidItemTransactions, plaidClient } from '../_plaidSync.js'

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

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const type = req.query.type as string

  // type=all — sync all transaction items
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

        return res.status(200).json({ synced: 0, imported: 0, skipped: true, lastSynced: latest?.toISOString() ?? null })
      }

      const result = await syncAllTransactionItems()
      return res.status(200).json({ ...result, skipped: false, lastSynced: new Date().toISOString() })
    } catch (err) {
      console.error('Plaid sync-all error:', err)
      return res.status(500).json({ error: 'Sync failed' })
    }
  }

  // type=transactions — sync single item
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

  // type=balances — sync account balances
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
        const response = await sharedPlaidClient.accountsBalanceGet({ access_token: item.accessToken })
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

  // type=holdings — sync investment holdings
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

      const updated = await prisma.savingsSnapshot.findUniqueOrThrow({
        where: { id: snapshot.id },
        include: balanceInclude,
      })

      await prisma.plaidItem.update({ where: { itemId }, data: { lastSynced: new Date() } })

      const persistedHoldings = await prisma.investmentHolding.findMany({
        where: { plaidItemId: plaidItem.id },
        orderBy: { currentValue: 'desc' },
      })

      return res.status(200).json({ totalValue, snapshot: updated, holdings: persistedHoldings })
    } catch (err) {
      console.error('Plaid sync-holdings error:', err)
      return res.status(500).json({ error: 'Holdings sync failed' })
    }
  }

  return res.status(400).json({ error: 'Unknown sync type' })
}
