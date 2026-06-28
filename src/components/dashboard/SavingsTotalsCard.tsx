import AppleCard from '@/components/ui/AppleCard'
import InstitutionLogo from '@/components/ui/InstitutionLogo'
import { useHoldings } from '@/hooks/useHoldings'
import { accountRows, totalInstitutionSavings } from '@/lib/savingsBalances'
import type { SavingsAccount, SavingsSnapshot } from '@/types'

interface Props {
  snapshot: SavingsSnapshot | null
  accounts: SavingsAccount[]
  bare?: boolean
  compact?: boolean
}

export default function SavingsTotalsCard({ snapshot, accounts, bare = false, compact = false }: Props) {
  const { holdings } = useHoldings()
  const holdingsTotal = holdings.reduce((s, h) => s + h.currentValue, 0)

  const rawRows = accountRows(snapshot, accounts).filter((r) => r.account.role !== 'equity')
  const displayRows = rawRows.map((r) =>
    r.account.plaidKey === 'robinhood' && holdingsTotal > 0
      ? { ...r, balance: holdingsTotal }
      : r
  )
  const total = displayRows.reduce((s, r) => s + r.balance, 0)

  const fmt = (n: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n)

  if (displayRows.length === 0) {
    const inner = (
      <>
        <p className="text-caption-strong text-ink-80 font-semibold uppercase tracking-wide mb-2">
          Savings Balances
        </p>
        <p className="text-caption text-ink-48">No accounts configured</p>
      </>
    )
    return bare ? <div>{inner}</div> : <AppleCard glass>{inner}</AppleCard>
  }

  const inner = compact ? (
    <div className="w-full flex flex-nowrap items-end justify-between gap-x-3 overflow-x-auto scrollbar-hide">
      <div className="flex flex-nowrap items-end gap-x-3">
        {displayRows.map((row, idx) => (
          <span key={row.account.id} className="contents">
            {idx > 0 && (
              <span className="text-fine-print font-semibold text-ink-48 pb-0.5 flex-shrink-0" aria-hidden>+</span>
            )}
            <div className="flex-shrink-0">
              <div className="flex items-center gap-1 mb-0.5">
                <InstitutionLogo institution={row.account.name} size="sm" />
                <p className="text-fine-print text-ink-48 whitespace-nowrap">{row.account.name}</p>
              </div>
              <p className="text-caption font-semibold text-ink whitespace-nowrap">{fmt(row.balance)}</p>
            </div>
          </span>
        ))}
      </div>
      <div className="flex items-end gap-x-3 flex-shrink-0">
        <span className="text-fine-print font-semibold text-ink-48 pb-0.5" aria-hidden>=</span>
        <div>
          <p className="text-fine-print text-ink-48 mb-0.5 whitespace-nowrap">Total Savings</p>
          <p className="text-caption-strong font-semibold text-ink whitespace-nowrap">{fmt(total)}</p>
        </div>
      </div>
    </div>
  ) : (
    <div className="flex flex-nowrap items-end justify-between gap-x-4 overflow-x-auto scrollbar-hide">
      <div className="flex flex-nowrap items-end gap-x-4 md:gap-x-6">
        {displayRows.map((row, idx) => (
          <span key={row.account.id} className="contents">
            {idx > 0 && (
              <span className="text-body-strong font-semibold text-ink-48 pb-1 flex-shrink-0" aria-hidden>+</span>
            )}
            <div className="flex-shrink-0">
              <div className="flex items-center gap-1.5 mb-1.5">
                <InstitutionLogo institution={row.account.name} size="sm" />
                <p className="text-caption text-ink-48 whitespace-nowrap">{row.account.name}</p>
              </div>
              <p className="text-body-strong font-semibold text-ink whitespace-nowrap">{fmt(row.balance)}</p>
            </div>
          </span>
        ))}
      </div>
      <div className="flex items-end gap-x-4 md:gap-x-6 flex-shrink-0">
        <span className="text-body-strong font-semibold text-ink-48 pb-1" aria-hidden>=</span>
        <div>
          <p className="text-caption text-ink-48 mb-1.5">Total Savings</p>
          <p className="text-tagline font-semibold text-ink whitespace-nowrap">{fmt(total)}</p>
        </div>
      </div>
    </div>
  )

  return bare ? inner : <AppleCard glass>{inner}</AppleCard>
}
