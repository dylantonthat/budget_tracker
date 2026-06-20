import { useState } from 'react'
import AppleCard from '@/components/ui/AppleCard'
import { useBudgetForecast } from '@/hooks/useBudgetForecast'
import type { BudgetCategory } from '@/types'

const fmt = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n)

const STATUS_STYLES = {
  'on track': { dot: 'bg-kpi-green', text: 'text-kpi-green-text' },
  'at risk': { dot: 'bg-status-yellow', text: 'text-status-yellow' },
  'over budget': { dot: 'bg-status-red', text: 'text-status-red' },
}

const TREND_ARROW = { rising: '↑', stable: '→', falling: '↓' }
const TREND_COLOR = { rising: 'text-status-red', stable: 'text-ink-48', falling: 'text-kpi-green-text' }

const MONTHS_AHEAD = ['Next month', '+2 months', '+3 months']

interface Props {
  categories: BudgetCategory[]
}

export default function BudgetForecastCard({ categories }: Props) {
  const { forecast, loading } = useBudgetForecast(categories)
  const [monthOffset, setMonthOffset] = useState(0)

  if (loading) {
    return (
      <AppleCard>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-tagline text-ink font-semibold">Spending Forecast</h2>
        </div>
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="animate-pulse flex justify-between items-center">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-ink/10" />
                <div className="h-4 bg-ink/10 rounded w-20" />
              </div>
              <div className="h-4 bg-ink/10 rounded w-16" />
            </div>
          ))}
        </div>
      </AppleCard>
    )
  }

  if (!forecast || forecast.categories.length === 0) return null

  const atRiskCount = forecast.categories.filter((c) => c.status !== 'on track').length

  return (
    <AppleCard>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-tagline text-ink font-semibold">Spending Forecast</h2>
          {atRiskCount > 0 && (
            <p className="text-fine-print text-status-yellow mt-0.5">
              {atRiskCount} categor{atRiskCount === 1 ? 'y' : 'ies'} trending toward budget limit
            </p>
          )}
        </div>
        <div className="flex gap-1">
          {MONTHS_AHEAD.map((label, i) => (
            <button
              key={i}
              onClick={() => setMonthOffset(i)}
              className={`px-2 py-1 rounded-md text-fine-print font-semibold transition-colors ${
                monthOffset === i ? 'bg-ink text-white dark:bg-white dark:text-surface-tile-1' : 'bg-divider text-ink-48 hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {forecast.categories.map((cat) => {
          const projected = cat.next3Months[monthOffset]
          const pct = cat.monthlyTarget > 0 ? (projected / cat.monthlyTarget) * 100 : 0
          const styles = STATUS_STYLES[cat.status]

          return (
            <div key={cat.categoryId}>
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${styles.dot}`} />
                  <span className="text-caption text-ink">{cat.name}</span>
                  <span className={`text-fine-print font-semibold ${TREND_COLOR[cat.trend]}`} title={`${cat.slope >= 0 ? '+' : ''}${cat.slope.toFixed(1)}/mo trend`}>
                    {TREND_ARROW[cat.trend]}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-caption font-semibold ${styles.text}`}>{fmt(projected)}</span>
                  {cat.monthlyTarget > 0 && (
                    <span className="text-fine-print text-ink-48">/ {fmt(cat.monthlyTarget)}</span>
                  )}
                </div>
              </div>
              {cat.monthlyTarget > 0 && (
                <div className="h-1 bg-divider rounded-pill overflow-hidden">
                  <div
                    className="h-full rounded-pill transition-all"
                    style={{
                      width: `${Math.min(pct, 100)}%`,
                      backgroundColor: pct >= 100 ? 'var(--color-status-red)' : pct >= 85 ? 'var(--color-status-yellow)' : cat.color,
                    }}
                  />
                </div>
              )}
            </div>
          )
        })}
      </div>

      <p className="text-fine-print text-ink-48 mt-4 pt-3 border-t border-hairline">
        Based on 6 months of spending history · linear trend projection
      </p>
    </AppleCard>
  )
}
