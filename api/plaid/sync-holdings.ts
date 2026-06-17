import type { VercelRequest, VercelResponse } from '@vercel/node'
import { PlaidApi, PlaidEnvironments, Configuration } from 'plaid'
import { requireAuth } from '../_auth.js'
import { prisma } from '../_db.js'

const plaidConfig = new Configuration({
  basePath: PlaidEnvironments[process.env.PLAID_ENV as keyof typeof PlaidEnvironments || 'sandbox'],
  baseOptions: {
    headers: {
      'PLAID-CLIENT-ID': process.env.PLAID_CLIENT_ID,
      'PLAID-SECRET': process.env.PLAID_SECRET,
    },
  },
})

const plaidClient = new PlaidApi(plaidConfig)

const balanceInclude = {
  balances: {
    include: { account: true },
    orderBy: { account: { sortOrder: 'asc' as const } },
  },
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const { itemId } = req.body as { itemId: string }

  const plaidItem = await prisma.plaidItem.findUnique({ where: { itemId } })
  if (!plaidItem || plaidItem.product !== 'investments') {
    return res.status(404).json({ error: 'Investment Plaid item not found' })
  }

  try {
    const response = await plaidClient.investmentsHoldingsGet({
      access_token: plaidItem.accessToken,
    })

    const { holdings, securities } = response.data

    const securityMap = new Map(securities.map((s) => [s.security_id, s]))

    const totalValue = holdings.reduce(
      (sum, h) => sum + (h.institution_value ?? h.quantity * (h.cost_basis ?? 0)),
      0
    )

    // Persist individual holdings
    await Promise.all(
      holdings.map((h) => {
        const security = securityMap.get(h.security_id)
        const ticker = security?.ticker_symbol ?? null
        const name = security?.name ?? security?.ticker_symbol ?? 'Unknown'
        const currentValue = h.institution_value ?? h.quantity * (h.institution_price ?? 0)

        return prisma.investmentHolding.upsert({
          where: {
            plaidItemId_ticker: {
              plaidItemId: plaidItem.id,
              ticker: ticker ?? '',
            },
          },
          update: {
            name,
            quantity: h.quantity,
            costBasis: h.cost_basis ?? null,
            currentValue,
            currentPrice: h.institution_price ?? null,
            syncedAt: new Date(),
          },
          create: {
            plaidItemId: plaidItem.id,
            ticker,
            name,
            quantity: h.quantity,
            costBasis: h.cost_basis ?? null,
            currentValue,
            currentPrice: h.institution_price ?? null,
          },
        })
      })
    )

    const institution = plaidItem.institution.toLowerCase()
    let plaidKey: string | null = null
    if (institution.includes('robinhood')) plaidKey = 'robinhood'
    else if (institution.includes('401')) plaidKey = 'k401'
    else plaidKey = 'roth_ira'

    const account = plaidKey
      ? await prisma.savingsAccount.findFirst({ where: { plaidKey } })
      : null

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
      where: {
        snapshotId_accountId: { snapshotId: snapshot.id, accountId: account.id },
      },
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
