import AppleCard from '@/components/ui/AppleCard'
import type { Transaction, BudgetCategory } from '@/types'

interface Props {
  transactions: Transaction[]
  categories: BudgetCategory[]
  loading: boolean
  refundMatches?: Map<string, Transaction>
}

const fmt = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)

export default function SpendingSummary({ transactions, categories, loading, refundMatches }: Props) {
  const bufferCategory = categories.find((c) => c.isBuffer)
  const bufferId = bufferCategory?.id

  const spendingTxs = transactions.filter((t) => t.totalAmount > 0)

  const totalSpent = spendingTxs.reduce((sum, t) => sum + t.totalAmount, 0)
  const totalRefunded = refundMatches
    ? Array.from(refundMatches.values()).reduce((sum, t) => sum + Math.abs(t.totalAmount), 0)
    : 0
  const netSpent = totalSpent - totalRefunded

  const byInstitution = spendingTxs.reduce<Record<string, number>>((acc, t) => {
    const key = t.plaidInstitution ?? 'Manual'
    acc[key] = (acc[key] ?? 0) + t.totalAmount
    return acc
  }, {})

  const uncategorizedCount = spendingTxs.filter((t) => {
    if (t.splits.length === 0) return true
    return t.splits.some((s) => s.categoryId === bufferId)
  }).length

  const overriddenCount = spendingTxs.filter((t) => t.isUserOverridden).length

  if (loading) {
    return (
      <AppleCard className="mb-10">
        <p className="text-caption text-ink-48 text-center py-4">Loading summary…</p>
      </AppleCard>
    )
  }

  return (
    <AppleCard className="mb-10">
      <h2 className="text-tagline text-ink font-semibold mb-4">Spending Summary</h2>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-5">
        <div className="rounded-lg bg-input-editable/40 p-4">
          <p className="text-caption text-ink-48">Total spent</p>
          <p className="text-body-strong font-semibold text-ink mt-1">{fmt(netSpent)}</p>
          {totalRefunded > 0 && (
            <p className="text-fine-print text-kpi-green-text mt-0.5">{fmt(totalRefunded)} refunded</p>
          )}
        </div>
        <div className="rounded-lg bg-input-editable/40 p-4">
          <p className="text-caption text-ink-48">Transactions</p>
          <p className="text-body-strong font-semibold text-ink mt-1">{spendingTxs.length}</p>
        </div>
        <div className="rounded-lg bg-input-editable/40 p-4">
          <p className="text-caption text-ink-48">Uncategorized</p>
          <p className="text-body-strong font-semibold text-ink mt-1">{uncategorizedCount}</p>
        </div>
        <div className="rounded-lg bg-apple-blue/5 border border-apple-blue/20 p-4">
          <p className="text-caption text-ink-48">Rules active</p>
          <p className="text-body-strong font-semibold text-apple-blue mt-1">{overriddenCount}</p>
        </div>
      </div>

      {Object.keys(byInstitution).length > 0 && (
        <div>
          <p className="text-caption-strong font-semibold text-ink-80 mb-2">By institution</p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(byInstitution)
              .sort(([, a], [, b]) => b - a)
              .map(([institution, amount]) => (
                <span
                  key={institution}
                  className="text-caption bg-divider text-ink px-3 py-1.5 rounded-lg"
                >
                  {institution} · {fmt(amount)}
                </span>
              ))}
          </div>
        </div>
      )}
    </AppleCard>
  )
}
