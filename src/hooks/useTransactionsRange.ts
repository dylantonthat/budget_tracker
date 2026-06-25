import { useState, useEffect, useCallback } from 'react'
import type { Transaction } from '@/types'
import { cacheKeys, readCache } from '@/lib/appCache'

export interface MonthSpec { year: number; month: number }

export function useTransactionsRange(months: MonthSpec[]) {
  const key = months.map((m) => `${m.year}-${m.month}`).join(',')
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(months.length > 0)

  const fetch_ = useCallback(async () => {
    if (months.length === 0) {
      setTransactions([])
      setLoading(false)
      return
    }
    setLoading(true)
    const results = await Promise.all(
      months.map(async ({ year, month }) => {
        const cached = readCache<Transaction[]>(cacheKeys.transactions(year, month, undefined))
        if (cached) return cached
        const params = new URLSearchParams({ year: String(year), month: String(month) })
        const res = await fetch(`/api/transactions?${params}`)
        return res.ok ? ((await res.json()) as Transaction[]) : []
      })
    )
    const combined = (results as Transaction[][])
      .flat()
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    setTransactions(combined)
    setLoading(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  useEffect(() => {
    fetch_()
  }, [fetch_])

  return { transactions, loading, refetch: fetch_ }
}
