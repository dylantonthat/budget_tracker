import { useState, useEffect, useCallback } from 'react'
import type { IncomeConfig } from '@/types'
import { calcIncome } from '@/lib/income'
import { cacheKeys, patchBootstrapCache, currentYearMonth, readCache, writeCache } from '@/lib/appCache'

export function useIncome(year = new Date().getFullYear()) {
  const key = cacheKeys.income(year)
  const [config, setConfig] = useState<IncomeConfig | null>(() => readCache<IncomeConfig>(key))
  const [loading, setLoading] = useState(() => readCache<IncomeConfig>(key) === null)

  const fetch_ = useCallback(async () => {
    const hadCache = readCache<IncomeConfig>(key) !== null
    if (!hadCache) setLoading(true)

    const res = await fetch(`/api/income?year=${year}`)
    if (res.ok) {
      const data = (await res.json()) as IncomeConfig
      setConfig(data)
      writeCache(key, data)
    }
    setLoading(false)
  }, [key, year])

  useEffect(() => {
    fetch_()
  }, [fetch_])

  const save = async (data: Partial<IncomeConfig>) => {
    const res = await fetch(`/api/income?year=${year}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, year }),
    })
    if (res.ok) {
      const updated = (await res.json()) as IncomeConfig
      setConfig(updated)
      writeCache(key, updated)
      const { year: y, month: m } = currentYearMonth()
      patchBootstrapCache(y, m, { income: updated })
      return updated
    }
  }

  const derived = config ? calcIncome(config) : null

  return { config, derived, loading, save, refetch: fetch_ }
}
