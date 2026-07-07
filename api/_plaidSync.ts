import type { Transaction as PlaidTransaction } from 'plaid'
import { PlaidApi, PlaidEnvironments, Configuration } from 'plaid'
import { readFileSync } from 'fs'
import { join } from 'path'
import { prisma } from './_db.js'
import { resolveBudgetCategoryName } from './_plaidCategoryMap.js'
import { linkRefundIfMatch } from './_refundLinker.js'

const merchantKeywordRules: { rules: { keyword: string; category: string }[] } = JSON.parse(
  readFileSync(join(process.cwd(), 'config', 'merchant-keyword-rules.json'), 'utf-8'),
)

export function findCategoryByKeyword(merchant: string, categoryLookup: Map<string, string>): string | undefined {
  const lower = merchant.toLowerCase()
  for (const rule of merchantKeywordRules.rules) {
    if (lower.includes(rule.keyword)) return categoryLookup.get(rule.category)
  }
  return undefined
}

const plaidEnvKey = process.env.PLAID_ENV as keyof typeof PlaidEnvironments
if (!plaidEnvKey || !(plaidEnvKey in PlaidEnvironments)) {
  throw new Error(
    `PLAID_ENV must be set to a valid Plaid environment (e.g. "sandbox" or "production"). Got: "${process.env.PLAID_ENV}"`
  )
}

const plaidConfig = new Configuration({
  basePath: PlaidEnvironments[plaidEnvKey],
  baseOptions: {
    headers: {
      'PLAID-CLIENT-ID': process.env.PLAID_CLIENT_ID,
      'PLAID-SECRET': process.env.PLAID_SECRET,
    },
  },
})

export const plaidClient = new PlaidApi(plaidConfig)

async function buildCategoryLookup(): Promise<Map<string, string>> {
  const categories = await prisma.budgetCategory.findMany({ select: { id: true, name: true } })
  return new Map(categories.map((c) => [c.name, c.id]))
}

async function buildSubscriptionCategoryIds(): Promise<Set<string>> {
  const categories = await prisma.budgetCategory.findMany({
    where: { group: 'Subscriptions' },
    select: { id: true },
  })
  return new Set(categories.map((c) => c.id))
}

async function buildRuleMap(): Promise<Map<string, string>> {
  const rules = await prisma.categoryRule.findMany({
    select: { merchantString: true, targetCategoryId: true },
  })
  return new Map(rules.map((r) => [r.merchantString, r.targetCategoryId]))
}

function plaidCategories(tx: PlaidTransaction) {
  const pfc = tx.personal_finance_category
  return {
    primary: pfc?.primary ?? null,
    detailed: pfc?.detailed ?? null,
  }
}

// Matches raw Apple Pay / virtual card merchant strings that banks post alongside the clean merchant charge.
// Patterns seen: "LYFT *STANDARD 06-09 ... CAAPPLE PAY ENDING IN 7608", "UBER* TRIP ... APPLE PAY ENDING IN ..."
function isApplePayRawName(name: string): boolean {
  const upper = name.toUpperCase()
  return upper.includes('APPLE PAY') || /ENDING IN \d{4}/.test(upper)
}

// Pull the leading merchant token out of a raw Apple Pay name so we can fuzzy-match it
// against the clean merchant that Plaid already stored.
// "LYFT *STANDARD 06-09 8552800278 CAAPPLE PAY ENDING IN 7608" → "lyft"
function extractMerchantHint(rawName: string): string {
  return rawName.split(/[\s*]+/)[0].toLowerCase()
}

export async function deleteEPaymentTransactions(): Promise<number> {
  const result = await prisma.transaction.deleteMany({
    where: {
      isUserOverridden: false,
      OR: [
        { merchant: { contains: 'epayment', mode: 'insensitive' } },
        { merchant: { contains: 'e-payment', mode: 'insensitive' } },
        { merchant: { contains: 'internet payment', mode: 'insensitive' } },
        { merchant: { contains: 'autopay', mode: 'insensitive' } },
      ],
    },
  })
  return result.count
}

export async function deleteSubscriptionTransactions(): Promise<number> {
  const subscriptionCategoryIds = await buildSubscriptionCategoryIds()
  if (subscriptionCategoryIds.size === 0) return 0

  const result = await prisma.transaction.deleteMany({
    where: {
      splits: { some: { categoryId: { in: [...subscriptionCategoryIds] } } },
    },
  })
  return result.count
}

// After a sync batch, remove Apple Pay shadow transactions that duplicate an already-stored
// clean merchant transaction (same amount, same ±1 day window, matching merchant prefix).
// Never removes user-overridden transactions.
export async function deduplicateApplePayTransactions(): Promise<number> {
  const candidates = await prisma.transaction.findMany({
    where: { isUserOverridden: false },
    select: { id: true, merchant: true, totalAmount: true, date: true },
  })

  const applePayRows = candidates.filter((t) => isApplePayRawName(t.merchant))
  if (applePayRows.length === 0) return 0

  const idsToDelete: string[] = []

  for (const row of applePayRows) {
    const hint = extractMerchantHint(row.merchant)
    if (!hint) continue

    const windowStart = new Date(row.date)
    windowStart.setDate(windowStart.getDate() - 1)
    const windowEnd = new Date(row.date)
    windowEnd.setDate(windowEnd.getDate() + 1)

    const cleanMatch = await prisma.transaction.findFirst({
      where: {
        id: { not: row.id },
        totalAmount: row.totalAmount,
        date: { gte: windowStart, lte: windowEnd },
        merchant: { contains: hint, mode: 'insensitive' },
      },
      select: { id: true, merchant: true },
    })

    if (cleanMatch && !isApplePayRawName(cleanMatch.merchant)) {
      idsToDelete.push(row.id)
    }
  }

  if (idsToDelete.length > 0) {
    await prisma.transaction.deleteMany({ where: { id: { in: idsToDelete } } })
  }

  return idsToDelete.length
}

function isPeerTransferMerchant(merchant: string): boolean {
  return (
    merchant.includes('zelle') ||
    merchant.includes('venmo') ||
    merchant.includes('paypal') ||
    merchant.includes('cash app') ||
    merchant.includes('cashapp')
  )
}

function shouldSkipTransaction(tx: PlaidTransaction, _institution: string): boolean {
  const primary = tx.personal_finance_category?.primary ?? ''
  const merchant = (tx.merchant_name || tx.name || '').toLowerCase()

  // Let P2P transfers through so they land in their own category
  if (isPeerTransferMerchant(merchant)) return false

  if (primary === 'TRANSFER_IN' || primary === 'TRANSFER_OUT') return true

  // Food delivery subscription fees — baked into budget via monthlyTarget
  if (
    merchant.includes('subscription') &&
    (merchant.includes('doordash') || merchant.includes('dashpass') ||
     merchant.includes('grubhub') || merchant.includes('uber'))
  ) return true

  if (merchant.includes('epayment') || merchant.includes('e-payment') || merchant.includes('internet payment') || merchant.includes('autopay')) return true

  return false
}

async function upsertPlaidTransaction(
  tx: PlaidTransaction,
  institution: string,
  categoryLookup: Map<string, string>,
  ruleMap: Map<string, string>,
  subscriptionCategoryIds: Set<string>,
) {
  const { primary, detailed } = plaidCategories(tx)
  const merchant = tx.merchant_name || tx.name
  const rawDate = tx.authorized_date ?? tx.date
  const [y, m, d] = rawDate.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  const amount = tx.amount

  // Check if this transaction already exists and has been manually overridden
  const existing = await prisma.transaction.findUnique({
    where: { plaidTxId: tx.transaction_id },
    select: { isUserOverridden: true, linkedTransactionId: true },
  })

  if (existing?.isUserOverridden) {
    // Only update non-category fields — never stomp the user's manual assignment
    await prisma.transaction.update({
      where: { plaidTxId: tx.transaction_id },
      data: {
        merchant,
        totalAmount: amount,
        date,
        pending: tx.pending,
        plaidInstitution: institution,
        plaidCategoryPrimary: primary,
        plaidCategoryDetailed: detailed,
      },
    })
    return
  }

  // Resolve category: user rule > P2P auto-assign > keyword rule > Plaid mapping > Buffer
  const merchantLower = merchant.toLowerCase()
  const peerCategoryId = isPeerTransferMerchant(merchantLower) ? categoryLookup.get('Transfer') : undefined
  const userRuleCategoryId = [...ruleMap.entries()].sort((a, b) => b[0].length - a[0].length).find(([key]) => merchantLower.includes(key.toLowerCase()))?.[1]
  const categoryId =
    userRuleCategoryId ??
    peerCategoryId ??
    findCategoryByKeyword(merchant, categoryLookup) ??
    categoryLookup.get(resolveBudgetCategoryName(primary, detailed)) ??
    categoryLookup.get('Buffer')

  if (!categoryId) {
    throw new Error(`Budget category not found for mapping: ${merchant}`)
  }

  // Subscriptions are tracked via monthlyTarget in needs — skip importing as transactions
  if (subscriptionCategoryIds.has(categoryId)) return

  const saved = await prisma.transaction.upsert({
    where: { plaidTxId: tx.transaction_id },
    update: {
      merchant,
      totalAmount: amount,
      date,
      pending: tx.pending,
      plaidInstitution: institution,
      plaidCategoryPrimary: primary,
      plaidCategoryDetailed: detailed,
      reviewed: true,
      splits: {
        deleteMany: {},
        create: [{ categoryId, amount }],
      },
    },
    create: {
      plaidTxId: tx.transaction_id,
      merchant,
      totalAmount: amount,
      date,
      notes: '',
      tags: [],
      pending: tx.pending,
      plaidInstitution: institution,
      plaidCategoryPrimary: primary,
      plaidCategoryDetailed: detailed,
      reviewed: true,
      splits: {
        create: [{ categoryId, amount }],
      },
    },
  })

  if (amount < 0 && !existing?.linkedTransactionId) {
    await linkRefundIfMatch(saved)
  }
}

export async function syncPlaidItemTransactions(itemId: string, resetCursor = false): Promise<{ imported: number }> {
  const plaidItem = await prisma.plaidItem.findUnique({ where: { itemId } })
  if (!plaidItem) throw new Error('Plaid item not found')
  if (plaidItem.product !== 'transactions') {
    return { imported: 0 }
  }

  const [categoryLookup, ruleMap, subscriptionCategoryIds] = await Promise.all([
    buildCategoryLookup(),
    buildRuleMap(),
    buildSubscriptionCategoryIds(),
  ])

  if (resetCursor) {
    await prisma.plaidItem.update({ where: { itemId }, data: { syncCursor: null } })

    // Remove previously imported transfers (credit card payments, savings moves)
    // but keep P2P transfers (Zelle, Venmo, PayPal, Cash App) — those go to Transfer category
    await prisma.transaction.deleteMany({
      where: {
        plaidInstitution: plaidItem.institution,
        isUserOverridden: false,
        OR: [
          { plaidCategoryPrimary: 'TRANSFER_IN' },
          { plaidCategoryPrimary: 'TRANSFER_OUT' },
        ],
        NOT: {
          OR: [
            { merchant: { contains: 'zelle', mode: 'insensitive' } },
            { merchant: { contains: 'venmo', mode: 'insensitive' } },
            { merchant: { contains: 'paypal', mode: 'insensitive' } },
            { merchant: { contains: 'cash app', mode: 'insensitive' } },
            { merchant: { contains: 'cashapp', mode: 'insensitive' } },
          ],
        },
      },
    })

  }
  const institution = plaidItem.institution

  let cursor: string | undefined = resetCursor ? undefined : (plaidItem.syncCursor ?? undefined)
  let added = 0
  let hasMore = true
  let finalCursor: string | undefined = cursor

  while (hasMore) {
    const response = await plaidClient.transactionsSync({
      access_token: plaidItem.accessToken,
      cursor,
    })

    const { added: newTxs, modified, removed, next_cursor, has_more } = response.data

    for (const tx of newTxs) {
      if (shouldSkipTransaction(tx, institution)) continue
      await upsertPlaidTransaction(tx, institution, categoryLookup, ruleMap, subscriptionCategoryIds)
      added++
    }

    for (const tx of modified) {
      if (shouldSkipTransaction(tx, institution)) continue
      await upsertPlaidTransaction(tx, institution, categoryLookup, ruleMap, subscriptionCategoryIds)
    }

    for (const tx of removed) {
      await prisma.transaction.deleteMany({ where: { plaidTxId: tx.transaction_id } })
    }

    cursor = next_cursor
    finalCursor = next_cursor
    hasMore = has_more
  }

  await prisma.plaidItem.update({
    where: { itemId },
    data: {
      lastSynced: new Date(),
      syncCursor: finalCursor ?? null,
    },
  })

  await Promise.all([
    deduplicateApplePayTransactions(),
    deleteSubscriptionTransactions(),
    deleteEPaymentTransactions(),
  ])

  return { imported: added }
}

export async function applyKeywordRulesToExistingTransactions(): Promise<number> {
  const categories = await prisma.budgetCategory.findMany({ select: { id: true, name: true } })
  const categoryLookup = new Map(categories.map((c) => [c.name, c.id]))

  const unreviewed = await prisma.transaction.findMany({
    where: { reviewed: false, isUserOverridden: false, hidden: false },
    select: { id: true, merchant: true, totalAmount: true },
  })

  let updated = 0
  for (const tx of unreviewed) {
    const categoryId = findCategoryByKeyword(tx.merchant, categoryLookup)
    if (!categoryId) continue

    await prisma.transaction.update({
      where: { id: tx.id },
      data: {
        reviewed: true,
        splits: {
          deleteMany: {},
          create: [{ categoryId, amount: tx.totalAmount }],
        },
      },
    })
    updated++
  }

  return updated
}

export async function syncAllTransactionItems(resetCursor = false): Promise<{ synced: number; imported: number }> {
  const items = await prisma.plaidItem.findMany({
    where: { product: 'transactions' },
  })

  let imported = 0
  for (const item of items) {
    const result = await syncPlaidItemTransactions(item.itemId, resetCursor)
    imported += result.imported
  }

  await applyKeywordRulesToExistingTransactions()

  return { synced: items.length, imported }
}

const SYNC_THROTTLE_MS = 15 * 60 * 1000

export async function shouldThrottleSync(): Promise<boolean> {
  const items = await prisma.plaidItem.findMany({
    where: { product: 'transactions' },
    select: { lastSynced: true },
  })

  if (items.length === 0) return true

  const latest = items.reduce<Date | null>((max, item) => {
    if (!item.lastSynced) return max
    const d = item.lastSynced
    return !max || d > max ? d : max
  }, null)

  if (!latest) return false
  return Date.now() - latest.getTime() < SYNC_THROTTLE_MS
}
