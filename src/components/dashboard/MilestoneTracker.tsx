import { computeEFTarget, getEFProgress } from '@/lib/milestones'
import { balanceForRole } from '@/lib/savingsBalances'
import type { SavingsSnapshot } from '@/types'

interface Props {
  snapshot: SavingsSnapshot | null
  needsTotal: number
  loading?: boolean
  bare?: boolean
}

export default function MilestoneTracker({ snapshot, needsTotal, loading = false, bare = false }: Props) {
  if (loading) {
    const inner = (
      <>
        <div className="animate-pulse bg-ink/8 rounded-md h-4 w-36 mb-4" />
        <div className="flex items-center gap-6">
          <div className="animate-pulse bg-ink/8 rounded-full w-[100px] h-[100px] flex-shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="animate-pulse bg-ink/8 rounded-md h-4 w-48" />
            <div className="animate-pulse bg-ink/8 rounded-md h-3 w-64" />
          </div>
        </div>
      </>
    )
    return bare ? <div>{inner}</div> : <div className="apple-card">{inner}</div>
  }

  const balance = balanceForRole(snapshot, 'emergency_fund')
  const efTarget = computeEFTarget(needsTotal)
  const progress = getEFProgress(balance, needsTotal)
  const capped = snapshot?.efCapReached ?? false

  const fmt = (n: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n)

  const circumference = 2 * Math.PI * 44
  const dashOffset = circumference - (progress / 100) * circumference

  const content = (
    <>
      {!bare && <p className="text-body-strong text-ink mb-4">Emergency Fund</p>}

      <div className="flex items-center gap-6">
        <div className="relative w-[100px] h-[100px] flex-shrink-0">
          <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
            <circle cx="50" cy="50" r="44" fill="none" stroke="var(--color-divider-soft, #f0f0f0)" strokeWidth="8" />
            <circle
              cx="50"
              cy="50"
              r="44"
              fill="none"
              stroke={capped ? 'var(--color-status-green, #34c759)' : 'var(--color-apple-blue, #0066cc)'}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-all duration-700"
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-caption-strong font-semibold text-ink">
              {progress.toFixed(0)}%
            </span>
          </div>
        </div>

        <div className="flex-1">
          {capped ? (
            <div className="bg-kpi-green rounded-md px-3 py-2 mb-2">
              <p className="text-caption-strong text-kpi-green-text font-semibold">
                Milestone Unlocked
              </p>
              <p className="text-fine-print text-kpi-green-text">
                $500/mo now redirected to Robinhood
              </p>
            </div>
          ) : (
            <p className="text-body-apple text-ink mb-1">
              {fmt(balance)} <span className="text-ink-48">/ {fmt(efTarget)}</span>
            </p>
          )}
          <p className="text-caption text-ink-48">
            {capped
              ? 'Emergency fund fully funded — 6 months of needs covered'
              : `${fmt(efTarget - balance)} remaining to reach 6-month target`}
          </p>
        </div>
      </div>
    </>
  )

  return bare ? <div>{content}</div> : <div className="apple-card">{content}</div>
}
