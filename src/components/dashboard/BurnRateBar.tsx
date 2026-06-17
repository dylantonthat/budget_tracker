import { getBurnRateStatus } from '@/lib/projections'

interface Props {
  spent: number
  budget: number
  loading?: boolean
}

function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse bg-ink/8 rounded-md ${className}`} />
}

export default function BurnRateBar({ spent, budget, loading = false }: Props) {
  if (loading) {
    return (
      <div className="apple-card">
        <div className="flex items-center justify-between mb-3">
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3 w-20" />
          </div>
          <div className="text-right space-y-1.5">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-3 w-32" />
          </div>
        </div>
        <Skeleton className="h-3 rounded-pill" />
        <div className="flex justify-between mt-1">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-28" />
        </div>
      </div>
    )
  }

  const now = new Date()
  const day = now.getDate()
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()

  const { velocity, color, percentage } = getBurnRateStatus(spent, budget, day, daysInMonth)

  const colorMap = {
    green: 'bg-status-green',
    yellow: 'bg-status-yellow',
    red: 'bg-status-red animate-pulse-red',
  }

  const labelMap = {
    green: 'On track',
    yellow: 'Spending fast',
    red: 'Over budget pace',
  }

  const textMap = {
    green: 'text-status-green',
    yellow: 'text-status-yellow',
    red: 'text-status-red',
  }

  const fmt = (n: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n)

  const colorKey = color as keyof typeof colorMap

  return (
    <div className="apple-card">
      <div className="flex items-center justify-between mb-3">
        <div>
          <p className="text-body-strong text-ink">Lifestyle Burn Rate</p>
          <p className="text-caption text-ink-48">Day {day} of {daysInMonth}</p>
        </div>
        <div className="text-right">
          <p className={`text-body-strong font-semibold ${textMap[colorKey]}`}>{labelMap[colorKey]}</p>
          <p className="text-caption text-ink-48">{fmt(spent)} / {fmt(budget)}</p>
        </div>
      </div>

      {/* Track */}
      <div className="relative h-3 bg-divider rounded-pill overflow-hidden">
        {/* Expected pace marker */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-ink-48 z-10"
          style={{ left: `${(day / daysInMonth) * 100}%` }}
        />
        {/* Actual spend bar */}
        <div
          className={`h-full rounded-pill transition-all duration-500 ${colorMap[colorKey]}`}
          style={{ width: `${percentage}%` }}
        />
      </div>

      <div className="flex justify-between mt-1">
        <p className="text-fine-print text-ink-48">Velocity: {(velocity * 100).toFixed(0)}%</p>
        <p className="text-fine-print text-ink-48">{percentage.toFixed(0)}% of budget used</p>
      </div>
    </div>
  )
}
