import { useState, useEffect } from 'react'
import { cacheKeys, readCache, writeCache } from '@/lib/appCache'

export interface AnnualSummaryRow {
  bucket: 'needs' | 'lifestyle' | 'financial'
  month: number
  total: number
}

export function useAnnualSummary(year: number) {
  const key = cacheKeys.annualSummary(year)
  const [data, setData] = useState<AnnualSummaryRow[]>(() => readCache<AnnualSummaryRow[]>(key) ?? [])
  const [loading, setLoading] = useState(() => readCache<AnnualSummaryRow[]>(key) === null)

  useEffect(() => {
    fetch(`/api/transactions/aggregate?type=annual&year=${year}`)
      .then((r) => r.ok ? r.json() : [])
      .then((d) => { setData(d); writeCache(key, d); setLoading(false) })
      .catch(() => setLoading(false))
  }, [year, key])

  return { data, loading }
}
