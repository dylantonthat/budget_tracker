import AppleCard from '@/components/ui/AppleCard'
import type { Transaction, BudgetCategory } from '@/types'

interface Props {
  transactions: Transaction[]
  categories: BudgetCategory[]
  loading: boolean
  label?: string
}

const fmt = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)

export default function SpendingSummary({ transactions, categories, loading, label }: Props) {
  const bufferCategory = categories.find((c) => c.isBuffer)
  const bufferId = bufferCategory?.id

  const totalSpent = transactions.filter((t) => t.totalAmount > 0).reduce((sum, t) => sum + t.totalAmount, 0)
  const moneyBack = transactions.filter((t) => t.totalAmount < 0).reduce((sum, t) => sum + Math.abs(t.totalAmount), 0)
  const netSpend = totalSpent - moneyBack

  const uncategorizedCount = transactions.filter((t) => t.totalAmount > 0).filter((t) => {
    if (t.splits.length === 0) return true
    return t.splits.some((s) => s.categoryId === bufferId)
  }).length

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

    </AppleCard>
  )
}
