import type { VercelRequest, VercelResponse } from '@vercel/node'
import type { AccountBase } from 'plaid'
import { requireAuth } from '../_auth.js'
import { prisma } from '../_db.js'
import { plaidClient } from '../_plaidSync.js'

// Each entry maps an institution keyword set to a savings account plaidKey.
// Optional accountFilter narrows which Plaid accounts count (for institutions
// like Fidelity that expose multiple account subtypes under one PlaidItem).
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

function resolveEntries(institution: string) {
  const lower = institution.toLowerCase()
  return INSTITUTION_PLAID_KEY_MAP.filter((e) =>
    e.keywords.some((k) => lower.includes(k))
  )
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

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
      const response = await plaidClient.accountsBalanceGet({
        access_token: item.accessToken,
      })

      const entries = resolveEntries(item.institution)
      if (entries.length === 0) {
        errors.push(`No plaidKey mapping for institution: ${item.institution}`)
        continue
      }

      for (const entry of entries) {
        const accounts = entry.accountFilter
          ? response.data.accounts.filter(entry.accountFilter)
          : response.data.accounts

        if (accounts.length === 0) continue

        const savingsAccount = await prisma.savingsAccount.findFirst({
          where: { plaidKey: entry.plaidKey },
        })
        if (!savingsAccount) {
          errors.push(`No SavingsAccount found for plaidKey: ${entry.plaidKey}`)
          continue
        }

        const totalBalance = accounts.reduce((sum, acct) => {
          return sum + (acct.balances.current ?? acct.balances.available ?? 0)
        }, 0)

        await prisma.savingsAccountBalance.upsert({
          where: {
            snapshotId_accountId: { snapshotId: snapshot.id, accountId: savingsAccount.id },
          },
          update: { balance: totalBalance },
          create: { snapshotId: snapshot.id, accountId: savingsAccount.id, balance: totalBalance },
        })

        updated++
      }

      await prisma.plaidItem.update({
        where: { itemId: item.itemId },
        data: { lastSynced: new Date() },
      })
    } catch (err) {
      console.error(`sync-balances error for item ${item.itemId}:`, err)
      errors.push(`Failed to sync ${item.institution}: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  return res.status(200).json({ updated, errors: errors.length > 0 ? errors : undefined })
}
