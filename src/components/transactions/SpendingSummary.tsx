import AppleCard from '@/components/ui/AppleCard'
import type { Transaction, BudgetCategory } from '@/types'

interface Props {
  transactions: Transaction[]
  categories: BudgetCategory[]
  loading: boolean
  label?: string
  monthCount?: number
}

const fmt = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)

export default function SpendingSummary({ transactions, categories, loading, label, monthCount = 1 }: Props) {
  const bufferCategory = categories.find((c) => c.isBuffer)
  const bufferId = bufferCategory?.id

  const totalSpent = transactions.filter((t) => t.totalAmount > 0).reduce((sum, t) => sum + t.totalAmount, 0)
  const moneyBack = transactions.filter((t) => t.totalAmount < 0).reduce((sum, t) => sum + Math.abs(t.totalAmount), 0)
  const netSpend = totalSpent - moneyBack

  const uncategorizedCount = transactions.filter((t) => t.totalAmount > 0).filter((t) => {
    if (t.splits.length === 0) return true
    return t.splits.some((s) => s.categoryId === bufferId)
  }).length

  const isRange = monthCount > 1

  const perCard = isRange
    ? Object.entries(
        transactions
          .filter((t) => t.totalAmount > 0)
          .reduce<Record<string, number>>((acc, t) => {
            const key = t.plaidInstitution ?? 'Other'
            acc[key] = (acc[key] ?? 0) + t.totalAmount
            return acc
          }, {})
      ).sort(([, a], [, b]) => b - a)
    : null

  if (loading) {
    return (
      <AppleCard className="mb-10">
        <p className="text-caption text-ink-48 text-center py-4">Loading summary…</p>
      </AppleCard>
    )
  }

  return (
    <AppleCard className="mb-10">
      <h2 className="text-tagline text-ink font-semibold mb-4">
        {label ? `${label} · Spending Summary` : 'Spending Summary'}
      </h2>

      <div className="flex flex-wrap gap-4 mb-5">
        <div className="flex-1 min-w-[120px] rounded-lg bg-input-editable/40 p-4 text-center">
          <p className="text-caption text-ink-48">All Spending</p>
          <p className={`text-body-strong font-semibold mt-1 ${netSpend > 0 ? 'text-status-red' : netSpend < 0 ? 'text-kpi-green-text' : 'text-ink'}`}>{fmt(netSpend)}</p>
        </div>
        <div className="flex-1 min-w-[120px] rounded-lg bg-input-editable/40 p-4 text-center">
          <p className="text-caption text-ink-48">Total Spent</p>
          <p className="text-body-strong font-semibold text-status-red mt-1">{fmt(totalSpent)}</p>
        </div>
        <div className="flex-1 min-w-[120px] rounded-lg bg-input-editable/40 p-4 text-center">
          <p className="text-caption text-ink-48">Money Back</p>
          <p className="text-body-strong font-semibold text-kpi-green-text mt-1">{fmt(moneyBack)}</p>
        </div>
        <div className="flex-1 min-w-[120px] rounded-lg bg-input-editable/40 p-4 text-center">
          <p className="text-caption text-ink-48">Uncategorized</p>
          <p className="text-body-strong font-semibold text-ink mt-1">{uncategorizedCount}</p>
        </div>
      </div>

      {isRange && (
        <div className="pt-4 border-t border-divider">
          <p className="text-caption text-ink-48 mb-3">Monthly averages ({monthCount} months)</p>
          <div className="flex flex-wrap gap-4 mb-4">
            <div className="flex-1 min-w-[120px] rounded-lg bg-input-editable/40 p-4 text-center">
              <p className="text-caption text-ink-48">Avg Net / mo</p>
              <p className={`text-body-strong font-semibold mt-1 ${netSpend / monthCount > 0 ? 'text-status-red' : 'text-kpi-green-text'}`}>
                {fmt(netSpend / monthCount)}
              </p>
            </div>
            <div className="flex-1 min-w-[120px] rounded-lg bg-input-editable/40 p-4 text-center">
              <p className="text-caption text-ink-48">Avg Spent / mo</p>
              <p className="text-body-strong font-semibold text-status-red mt-1">{fmt(totalSpent / monthCount)}</p>
            </div>
            <div className="flex-1 min-w-[120px] rounded-lg bg-input-editable/40 p-4 text-center">
              <p className="text-caption text-ink-48">Avg Back / mo</p>
              <p className="text-body-strong font-semibold text-kpi-green-text mt-1">{fmt(moneyBack / monthCount)}</p>
            </div>
          </div>

          {perCard && perCard.length > 0 && (
            <div>
              <p className="text-caption text-ink-48 mb-2">Avg spend per card / month</p>
              <div className="flex flex-col gap-1.5">
                {perCard.map(([institution, total]) => (
                  <div key={institution} className="flex items-center justify-between px-3 py-2 rounded-lg bg-input-editable/40">
                    <span className="text-caption text-ink">{institution}</span>
                    <div className="flex items-center gap-3">
                      <span className="text-fine-print text-ink-48">{fmt(total)} total</span>
                      <span className="text-caption font-semibold text-status-red">{fmt(total / monthCount)} / mo</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </AppleCard>
  )
}
