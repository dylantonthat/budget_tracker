import { useState, useEffect, useCallback } from 'react'
import type { SavingsSnapshot } from '@/types'
import { cacheKeys, patchBootstrapCache, currentYearMonth, notifyDataChanged, readCache, writeCache } from '@/lib/appCache'

export function useSavings() {
  const key = cacheKeys.savings()
  const [snapshots, setSnapshots] = useState<SavingsSnapshot[]>(() => readCache<SavingsSnapshot[]>(key) ?? [])
  const [loading, setLoading] = useState(() => readCache<SavingsSnapshot[]>(key) === null)

  const fetch_ = useCallback(async () => {
    const hadCache = readCache<SavingsSnapshot[]>(key) !== null
    if (!hadCache) setLoading(true)

    const res = await fetch('/api/savings')
    if (res.ok) {
      const data = (await res.json()) as SavingsSnapshot[]
      setSnapshots(data)
      writeCache(key, data)
    }
    setLoading(false)
  }, [key])

  useEffect(() => {
    fetch_()
  }, [fetch_])

  const current = (() => {
    const now = new Date()
    return (
      snapshots.find(
        (s) => s.year === now.getFullYear() && s.month === now.getMonth() + 1
      ) ?? null
    )
  })()

  const upsert = async (data: {
    year: number
    month: number
    balances: Array<{ accountId: string; balance: number }>
    efCapReached?: boolean
  }) => {
    const res = await fetch('/api/savings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (res.ok) {
      const updated = (await res.json()) as SavingsSnapshot & { milestoneTriggered?: boolean }
      setSnapshots((prev) => {
        const idx = prev.findIndex((s) => s.year === updated.year && s.month === updated.month)
        const next = idx >= 0 ? prev.map((s, i) => (i === idx ? updated : s)) : [updated, ...prev]
        writeCache(key, next)
        const { year: y, month: m } = currentYearMonth()
        patchBootstrapCache(y, m, { savings: next })
        return next
      })
      notifyDataChanged()
      return updated
    }
  }

  return { snapshots, current, loading, upsert, refetch: fetch_ }
}
