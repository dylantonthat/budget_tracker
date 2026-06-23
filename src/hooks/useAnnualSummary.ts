import { useState, useEffect, useCallback } from 'react'
import { cacheKeys, readCache, writeCache, invalidateCache } from '@/lib/appCache'

export interface AnnualSummaryRow {
  bucket: 'needs' | 'lifestyle' | 'financial'
  month: number
  total: number
}

export function useAnnualSummary(year: number) {
  const key = cacheKeys.annualSummary(year)
  const [data, setData] = useState<AnnualSummaryRow[]>(() => readCache<AnnualSummaryRow[]>(key) ?? [])
  const [loading, setLoading] = useState(true)
  const [fetchTick, setFetchTick] = useState(0)

  useEffect(() => {
    setLoading(true)
    fetch(`/api/transactions/aggregate?type=annual&year=${year}`)
      .then((r) => r.ok ? r.json() : [])
      .then((d) => { setData(d); writeCache(key, d); setLoading(false) })
      .catch(() => setLoading(false))
  }, [year, key, fetchTick])

  const refetch = useCallback(() => {
    invalidateCache(key)
    setFetchTick((n) => n + 1)
  }, [key])

  return { data, loading, refetch }
}
