import { spendingTrend } from './fireProjection'
import type { BudgetCategory } from '@/types'

export type TrendLabel = 'rising' | 'stable' | 'falling'

export interface CategoryForecast {
  categoryId: string
  name: string
  color: string
  monthlyTarget: number
  history: number[]           // oldest → newest monthly spend
  avg: number
  slope: number               // $/month
  trend: TrendLabel
  next3Months: number[]       // projected spend for next 3 months
  status: 'on track' | 'at risk' | 'over budget'
}

export interface BudgetForecastResult {
  categories: CategoryForecast[]
  generatedForMonth: { year: number; month: number }
}

const TREND_THRESHOLD = 10  // $/month slope to count as rising or falling

function trendLabel(slope: number): TrendLabel {
  if (slope > TREND_THRESHOLD) return 'rising'
  if (slope < -TREND_THRESHOLD) return 'falling'
  return 'stable'
}

function forecastStatus(projectedNext: number, target: number): CategoryForecast['status'] {
  if (target <= 0) return 'on track'
  const ratio = projectedNext / target
  if (ratio >= 1) return 'over budget'
  if (ratio >= 0.85) return 'at risk'
  return 'on track'
}

/**
 * historyByCategory: Map<categoryId, number[]> — monthly spend oldest→newest
 */
export function computeForecasts(
  categories: BudgetCategory[],
  historyByCategory: Map<string, number[]>,
  now: Date = new Date()
): BudgetForecastResult {
  const year = now.getFullYear()
  const month = now.getMonth() + 1

  const result: CategoryForecast[] = []

  for (const cat of categories) {
    const history = historyByCategory.get(cat.id) ?? []
    if (history.length === 0 && cat.monthlyTarget === 0) continue

    const { slope, avg } = spendingTrend(history.length > 0 ? history : [0])

    const next3Months = [1, 2, 3].map((offset) =>
      Math.max(avg + slope * (history.length - 1 + offset), 0)
    )

    const nextMonthProjection = next3Months[0]

    result.push({
      categoryId: cat.id,
      name: cat.name,
      color: cat.color,
      monthlyTarget: cat.monthlyTarget,
      history,
      avg,
      slope,
      trend: trendLabel(slope),
      next3Months,
      status: forecastStatus(nextMonthProjection, cat.monthlyTarget),
    })
  }

  // Sort: over budget first, then at risk, then on track; within each group by projected desc
  const order = { 'over budget': 0, 'at risk': 1, 'on track': 2 }
  result.sort((a, b) => {
    const statusDiff = order[a.status] - order[b.status]
    if (statusDiff !== 0) return statusDiff
    return b.next3Months[0] - a.next3Months[0]
  })

  return { categories: result, generatedForMonth: { year, month } }
}
