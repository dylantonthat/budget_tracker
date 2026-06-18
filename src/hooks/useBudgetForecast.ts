import { useState, useEffect } from 'react'
import type { BudgetCategory } from '@/types'
import { computeForecasts, type BudgetForecastResult } from '@/lib/budgetForecast'

function shiftBack(year: number, month: number, offset: number) {
  const d = new Date(year, month - 1 - offset, 1)
  return { year: d.getFullYear(), month: d.getMonth() + 1 }
}

export function useBudgetForecast(categories: BudgetCategory[]) {
  const [result, setResult] = useState<BudgetForecastResult | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (categories.length === 0) return

    const now = new Date()
    const currentYear = now.getFullYear()
    const currentMonth = now.getMonth() + 1

    // Fetch last 6 months in parallel
    const months = Array.from({ length: 6 }, (_, i) => shiftBack(currentYear, currentMonth, i + 1))

    Promise.all(
      months.map(({ year, month }) =>
        fetch(`/api/transactions/aggregate?type=monthly&year=${year}&month=${month}`)
          .then((r) => r.json())
          .then((data: Array<{ categoryId: string; total: number }>) => ({ year, month, data }))
          .catch(() => ({ year, month, data: [] as Array<{ categoryId: string; total: number }> }))
      )
    ).then((results) => {
      // results are newest-first (index 0 = last month, 5 = 6 months ago)
      // reverse so history is oldest → newest
      const reversed = [...results].reverse()

      const historyByCategory = new Map<string, number[]>()
      for (const cat of categories) {
        historyByCategory.set(
          cat.id,
          reversed.map((r) => r.data.find((d) => d.categoryId === cat.id)?.total ?? 0)
        )
      }

      setResult(computeForecasts(categories, historyByCategory, now))
      setLoading(false)
    })
  }, [categories])

  return { forecast: result, loading }
}
