import type { Transaction } from '@/types'

function normalizeMerchant(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function merchantMatch(a: string, b: string) {
  const na = normalizeMerchant(a)
  const nb = normalizeMerchant(b)
  return na.includes(nb) || nb.includes(na)
}

/** Returns a map of expenseId → refund Transaction for auto-matched pairs. */
export function matchRefunds(transactions: Transaction[]): Map<string, Transaction> {
  const expenses = transactions.filter((t) => t.totalAmount > 0)
  const refunds = transactions.filter((t) => t.totalAmount < 0)

  const result = new Map<string, Transaction>()
  const usedExpenseIds = new Set<string>()

  // Prefer the persisted server-side link (works across months) over the heuristic below
  for (const refund of refunds) {
    if (!refund.linkedTransactionId) continue
    const match = expenses.find((e) => e.id === refund.linkedTransactionId && !usedExpenseIds.has(e.id))
    if (match) {
      result.set(match.id, refund)
      usedExpenseIds.add(match.id)
    }
  }

  for (const refund of refunds) {
    if (refund.linkedTransactionId) continue
    const refundAmt = Math.abs(refund.totalAmount)
    const match = expenses.find(
      (e) =>
        !usedExpenseIds.has(e.id) &&
        Math.abs(e.totalAmount - refundAmt) < 0.01 &&
        merchantMatch(e.merchant, refund.merchant),
    )
    if (match) {
      result.set(match.id, refund)
      usedExpenseIds.add(match.id)
    }
  }

  return result
}
