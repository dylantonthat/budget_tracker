import { useState, useEffect, useCallback, useMemo } from 'react'
import type { BudgetCategory, IncomeConfig, MonthlyRollover, SavingsAccount, SavingsSnapshot, Transaction } from '@/types'
import { cacheKeys, invalidateBootstrap, readCache, writeCache } from '@/lib/appCache'

export interface BootstrapData {
  income: IncomeConfig
  categories: BudgetCategory[]
  rollovers: MonthlyRollover[]
  savings: SavingsSnapshot[]
  savingsAccounts: SavingsAccount[]
  transactions: Transaction[]
}

function syncIndividualCaches(data: BootstrapData, year: number, month: number) {
  writeCache(cacheKeys.income(year), data.income)
  writeCache(cacheKeys.categories(), data.categories)
  writeCache(cacheKeys.rollovers(), data.rollovers)
  writeCache(cacheKeys.savings(), data.savings)
  writeCache(cacheKeys.savingsAccounts(), data.savingsAccounts)
  writeCache(cacheKeys.transactions(year, month, true), data.transactions)
}

export function useBootstrap(year?: number, month?: number) {
  const now = new Date()
  const y = year ?? now.getFullYear()
  const m = month ?? now.getMonth() + 1
  const cacheKey = cacheKeys.bootstrap(y, m)

  const [data, setData] = useState<BootstrapData | null>(() => readCache<BootstrapData>(cacheKey))
  const [loading, setLoading] = useState(() => readCache<BootstrapData>(cacheKey) === null)

  const fetch_ = useCallback(async () => {
    const hadCache = readCache<BootstrapData>(cacheKey) !== null
    if (!hadCache) setLoading(true)

    const res = await fetch(`/api/bootstrap?year=${y}&month=${m}`)
    if (res.ok) {
      const payload = (await res.json()) as BootstrapData
      setData(payload)
      writeCache(cacheKey, payload)
      syncIndividualCaches(payload, y, m)
    }
    setLoading(false)
  }, [cacheKey, y, m])

  useEffect(() => {
    fetch_()
  }, [fetch_])

  useEffect(() => {
    const handler = () => fetch_()
    window.addEventListener('bt:dataChanged', handler)
    return () => window.removeEventListener('bt:dataChanged', handler)
  }, [fetch_])

  const currentSavings = useMemo(() => {
    if (!data) return null
    return data.savings.find((s) => s.year === y && s.month === m) ?? null
  }, [data, y, m])

  return {
    income: data?.income ?? null,
    categories: data?.categories ?? [],
    rollovers: data?.rollovers ?? [],
    savings: data?.savings ?? [],
    savingsAccounts: data?.savingsAccounts ?? [],
    transactions: data?.transactions ?? [],
    currentSavings,
    loading,
    hasData: data !== null,
    refetch: fetch_,
    invalidate: () => invalidateBootstrap(y, m),
  }
}
