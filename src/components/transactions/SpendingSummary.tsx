import AppleCard from '@/components/ui/AppleCard'
import InstitutionLogo from '@/components/ui/InstitutionLogo'
import type { Transaction, BudgetCategory } from '@/types'

interface Props {
  transactions: Transaction[]
  categories: BudgetCategory[]
  loading: boolean
  refundMatches?: Map<string, Transaction>
  selectedBank: string | null
  onBankChange: (bank: string | null) => void
}

const fmt = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)

export default function SpendingSummary({ transactions, categories, loading, refundMatches, selectedBank, onBankChange }: Props) {
  const bufferCategory = categories.find((c) => c.isBuffer)
  const bufferId = bufferCategory?.id

  const allSpendingTxs = transactions.filter((t) => t.totalAmount > 0)
  const spendingTxs = selectedBank
    ? allSpendingTxs.filter((t) => (t.plaidInstitution ?? 'Other') === selectedBank)
    : allSpendingTxs

  const totalSpent = spendingTxs.reduce((sum, t) => sum + t.totalAmount, 0)
  const totalRefunded = refundMatches
    ? Array.from(refundMatches.values()).reduce((sum, t) => sum + Math.abs(t.totalAmount), 0)
    : 0
  const netSpent = totalSpent - totalRefunded

  const byInstitution = allSpendingTxs.reduce<Record<string, number>>((acc, t) => {
    const key = t.plaidInstitution ?? 'Manual'
    acc[key] = (acc[key] ?? 0) + t.totalAmount
    return acc
  }, {})

  const uncategorizedCount = spendingTxs.filter((t) => {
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
      <h2 className="text-tagline text-ink font-semibold mb-4">Spending Summary</h2>

      <div className="flex flex-wrap gap-4 mb-5">
        <div className="flex-1 min-w-[120px] rounded-lg bg-input-editable/40 p-4 text-center">
          <svg className="mx-auto mb-2 text-ink-48" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="5" width="20" height="14" rx="2"/>
            <line x1="2" y1="10" x2="22" y2="10"/>
          </svg>
          <p className="text-caption text-ink-48">Total spent</p>
          <p className="text-body-strong font-semibold text-ink mt-1">{fmt(netSpent)}</p>
          {totalRefunded > 0 && (
            <p className="text-fine-print text-kpi-green-text mt-0.5">{fmt(totalRefunded)} refunded</p>
          )}
        </div>
        <div className="flex-1 min-w-[120px] rounded-lg bg-input-editable/40 p-4 text-center">
          <svg className="mx-auto mb-2 text-ink-48" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="9 11 12 14 22 4"/>
            <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
          </svg>
          <p className="text-caption text-ink-48">Transactions</p>
          <p className="text-body-strong font-semibold text-ink mt-1">{spendingTxs.length}</p>
        </div>
        <div className="flex-1 min-w-[120px] rounded-lg bg-input-editable/40 p-4 text-center">
          <svg className="mx-auto mb-2 text-ink-48" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10"/>
            <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
            <line x1="12" y1="17" x2="12.01" y2="17"/>
          </svg>
          <p className="text-caption text-ink-48">Uncategorized</p>
          <p className="text-body-strong font-semibold text-ink mt-1">{uncategorizedCount}</p>
        </div>
      </div>

      {Object.keys(byInstitution).length > 0 && (
        <div className="flex flex-wrap gap-2 justify-center">
          <button
            onClick={() => onBankChange(null)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-caption font-semibold transition-colors ${
              selectedBank === null ? 'bg-ink text-white dark:bg-white dark:text-surface-tile-1' : 'bg-divider text-ink-48 hover:text-ink'
            }`}
          >
            All
          </button>
          {Object.entries(byInstitution)
            .sort(([, a], [, b]) => b - a)
            .map(([institution, amount]) => (
              <button
                key={institution}
                onClick={() => onBankChange(selectedBank === institution ? null : institution)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-caption font-semibold transition-colors ${
                  selectedBank === institution ? 'bg-ink text-white dark:bg-white dark:text-surface-tile-1' : 'bg-divider text-ink-48 hover:text-ink'
                }`}
              >
                <InstitutionLogo institution={institution} size="sm" />
                {institution} · {fmt(amount)}
              </button>
            ))}
        </div>
      )}
    </AppleCard>
  )
}
