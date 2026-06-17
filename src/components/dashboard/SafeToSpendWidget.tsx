import { calcSafeToSpend } from '@/lib/income'

interface Props {
  netMonthlyBase: number
  needsTotal: number
  financialTotal: number
  lifestyleSpent: number
  allSpent: number
  loading?: boolean
  className?: string
  monthLabel?: string
}

function SkeletonBar({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse bg-white/10 rounded-md ${className}`} />
}

export default function SafeToSpendWidget({
  netMonthlyBase,
  needsTotal,
  financialTotal,
  lifestyleSpent,
  allSpent,
  loading = false,
  className = '',
  monthLabel,
}: Props) {
  if (loading) {
    return (
      <div className={`bg-surface-tile-1 rounded-xl p-5 sm:p-8 text-white border border-white/10 shadow-product ${className}`}>
        <div className="flex items-center justify-between mb-3">
          <p className="text-nav-link text-muted uppercase tracking-widest">Safe to Spend</p>
          {monthLabel && <p className="text-caption text-muted/60">{monthLabel}</p>}
        </div>
        <SkeletonBar className="h-14 w-48 mb-3" />
        <SkeletonBar className="h-4 w-64" />
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-white/10 pt-5">
          <SkeletonBar className="h-10" />
          <SkeletonBar className="h-10" />
          <SkeletonBar className="h-10" />
        </div>
      </div>
    )
  }

  const amount = calcSafeToSpend(netMonthlyBase, needsTotal, financialTotal, lifestyleSpent)
  const isPositive = amount >= 0

  const fmt = (n: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(Math.abs(n))

  return (
    <div className={`bg-surface-tile-1 rounded-xl p-5 sm:p-8 text-white border border-white/10 shadow-product ${className}`}>
      <div className="flex items-center justify-between mb-3">
        <p className="text-nav-link text-muted uppercase tracking-widest">Safe to Spend</p>
        {monthLabel && <p className="text-caption text-muted/60">{monthLabel}</p>}
      </div>
      <p
        className={`font-display text-display-lg sm:text-hero font-semibold tracking-tight ${
          isPositive ? 'text-status-green' : 'text-status-red'
        }`}
      >
        {isPositive ? '' : '−'}{fmt(amount)}
      </p>
      <p className="text-muted text-caption mt-3">Remaining this month after all commitments</p>

      <div className="mt-6 flex flex-nowrap items-end gap-x-4 border-t border-white/10 pt-5 overflow-x-auto scrollbar-hide">
        <div className="flex-shrink-0">
          <p className="text-fine-print text-muted mb-1.5">Net Monthly</p>
          <p className="text-body-strong font-semibold text-white">{fmt(netMonthlyBase)}</p>
        </div>
        <span className="text-body-strong font-semibold text-muted/50 pb-1 flex-shrink-0" aria-hidden>−</span>
        <div className="flex-shrink-0">
          <p className="text-fine-print text-muted mb-1.5">Fixed Costs</p>
          <p className="text-body-strong font-semibold text-white">{fmt(needsTotal + financialTotal)}</p>
        </div>
        <span className="text-body-strong font-semibold text-muted/50 pb-1 flex-shrink-0" aria-hidden>−</span>
        <div className="flex-shrink-0">
          <p className="text-fine-print text-muted mb-1.5">All Spending</p>
          <p className="text-body-strong font-semibold text-white">{fmt(allSpent)}</p>
        </div>
        <div className="flex items-end gap-x-4 flex-shrink-0 ml-auto">
          <span className="text-body-strong font-semibold text-muted/50 pb-1" aria-hidden>=</span>
          <div>
            <p className="text-fine-print text-muted mb-1.5">Savings Rate</p>
            {(() => {
              const rate = netMonthlyBase > 0
                ? ((netMonthlyBase - needsTotal - financialTotal - Math.max(lifestyleSpent, 0)) / netMonthlyBase) * 100
                : 0
              const color = rate >= 20 ? 'text-status-green' : rate >= 10 ? 'text-status-yellow' : 'text-status-red'
              return <p className={`text-body-strong font-semibold ${color}`}>{rate.toFixed(0)}%</p>
            })()}
          </div>
        </div>
      </div>
    </div>
  )
}
