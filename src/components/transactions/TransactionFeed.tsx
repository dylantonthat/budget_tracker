import { useMemo, useState } from 'react'
import AppleCard from '@/components/ui/AppleCard'
import type { Transaction, BudgetCategory } from '@/types'

interface Props {
  transactions: Transaction[]
  categories: BudgetCategory[]
  loading: boolean
  onDelete?: (id: string) => void
}

const fmt = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Math.abs(n))

export default function TransactionFeed({ transactions, categories, loading, onDelete }: Props) {
  const [institutionFilter, setInstitutionFilter] = useState<string>('all')

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  )

  const institutions = useMemo(() => {
    const set = new Set<string>()
    for (const t of transactions) {
      set.add(t.plaidInstitution ?? 'Manual')
    }
    return Array.from(set).sort()
  }, [transactions])

  const filtered = useMemo(() => {
    if (institutionFilter === 'all') return transactions
    return transactions.filter(
      (t) => (t.plaidInstitution ?? 'Manual') === institutionFilter,
    )
  }, [transactions, institutionFilter])

  if (loading) {
    return (
      <AppleCard>
        <p className="text-caption text-ink-48 text-center py-8">Loading transactions…</p>
      </AppleCard>
    )
  }

  return (
    <div>
      {institutions.length > 1 && (
        <div className="flex flex-wrap gap-2 mb-4">
          <FilterChip
            label="All"
            active={institutionFilter === 'all'}
            onClick={() => setInstitutionFilter('all')}
          />
          {institutions.map((inst) => (
            <FilterChip
              key={inst}
              label={inst}
              active={institutionFilter === inst}
              onClick={() => setInstitutionFilter(inst)}
            />
          ))}
        </div>
      )}

      <AppleCard>
        {filtered.length === 0 ? (
          <p className="text-caption text-ink-48 text-center py-8">
            No transactions this month. Connect a bank and sync to get started.
          </p>
        ) : (
          <div className="divide-y divide-hairline">
            {filtered.map((tx) => (
              <TransactionRow
                key={tx.id}
                tx={tx}
                categoryMap={categoryMap}
                onDelete={onDelete}
              />
            ))}
          </div>
        )}
      </AppleCard>
    </div>
  )
}

function FilterChip({
  label,
  active,
  onClick,
}: {
  label: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-lg text-caption transition-all ${
        active
          ? 'bg-canvas text-ink shadow-hairline font-semibold'
          : 'bg-divider text-ink-48 hover:text-ink'
      }`}
    >
      {label}
    </button>
  )
}

function TransactionRow({
  tx,
  categoryMap,
  onDelete,
}: {
  tx: Transaction
  categoryMap: Map<string, BudgetCategory>
  onDelete?: (id: string) => void
}) {
  const categoryName = tx.splits[0]
    ? categoryMap.get(tx.splits[0].categoryId)?.name
    : undefined

  return (
    <div className="flex items-start justify-between py-3 group">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="text-body-apple text-ink font-semibold">{tx.merchant}</p>
          {tx.plaidInstitution && (
            <span className="text-fine-print bg-divider text-ink-48 px-1.5 py-0.5 rounded-sm">
              {tx.plaidInstitution}
            </span>
          )}
          {tx.pending && (
            <span className="text-fine-print text-ink-48 bg-divider px-1.5 py-0.5 rounded-sm">
              pending
            </span>
          )}
        </div>
        <p className="text-caption text-ink-48 mt-0.5">
          {new Date(tx.date).toLocaleDateString()}
          {categoryName && ` · ${categoryName}`}
        </p>
      </div>
      <div className="flex items-center gap-3 ml-4 flex-shrink-0">
        <p className={`text-body-strong font-semibold ${tx.totalAmount < 0 ? 'text-kpi-green-text' : 'text-status-red'}`}>{fmt(tx.totalAmount)}</p>
        {onDelete && (
          <button
            onClick={() => onDelete(tx.id)}
            className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 text-ink-48 hover:text-status-red transition-all text-lg min-w-[44px] min-h-[44px] flex items-center justify-center"
            aria-label="Delete transaction"
          >
            ×
          </button>
        )}
      </div>
    </div>
  )
}
