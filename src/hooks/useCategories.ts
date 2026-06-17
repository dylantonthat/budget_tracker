import { useState, useEffect, useCallback } from 'react'
import type { BudgetCategory, MonthlyRollover } from '@/types'
import { getEffectiveBalance } from '@/lib/rollover'
import { cacheKeys, patchBootstrapCache, currentYearMonth, readCache, writeCache } from '@/lib/appCache'

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const body = (await res.json()) as { error?: string }
    return body.error ?? fallback
  } catch {
    return fallback
  }
}

export function useCategories() {
  const catKey = cacheKeys.categories()
  const rollKey = cacheKeys.rollovers()

  const [categories, setCategories] = useState<BudgetCategory[]>(() => readCache<BudgetCategory[]>(catKey) ?? [])
  const [rollovers, setRollovers] = useState<MonthlyRollover[]>(() => readCache<MonthlyRollover[]>(rollKey) ?? [])
  const [loading, setLoading] = useState(
    () => readCache<BudgetCategory[]>(catKey) === null
  )

  const fetch_ = useCallback(async () => {
    const hadCache = readCache<BudgetCategory[]>(catKey) !== null
    if (!hadCache) setLoading(true)

    const [catRes, rollRes] = await Promise.all([
      fetch('/api/categories'),
      fetch('/api/rollovers'),
    ])
    if (catRes.ok) {
      const cats = (await catRes.json()) as BudgetCategory[]
      setCategories(cats)
      writeCache(catKey, cats)
    }
    if (rollRes.ok) {
      const rolls = (await rollRes.json()) as MonthlyRollover[]
      setRollovers(rolls)
      writeCache(rollKey, rolls)
    }
    setLoading(false)
  }, [catKey, rollKey])

  useEffect(() => {
    fetch_()
  }, [fetch_])

  const update = async (id: string, patch: Partial<BudgetCategory>) => {
    const res = await fetch('/api/categories', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...patch }),
    })
    if (res.ok) {
      const updated = (await res.json()) as BudgetCategory
      setCategories((prev) => {
        const next = prev.map((c) => (c.id === id ? updated : c))
        writeCache(catKey, next)
        const { year: y, month: m } = currentYearMonth()
        patchBootstrapCache(y, m, { categories: next })
        return next
      })
    }
  }

  const create = async (data: Omit<BudgetCategory, 'id'>): Promise<{ ok: true } | { ok: false; error: string }> => {
    const res = await fetch('/api/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (res.ok) {
      const created = (await res.json()) as BudgetCategory
      setCategories((prev) => {
        const next = [...prev, created]
        writeCache(catKey, next)
        const { year: y, month: m } = currentYearMonth()
        patchBootstrapCache(y, m, { categories: next })
        return next
      })
      return { ok: true }
    }
    return { ok: false, error: await parseError(res, 'Failed to create category') }
  }

  const remove = async (id: string): Promise<{ ok: true } | { ok: false; error: string }> => {
    const res = await fetch(`/api/categories?id=${id}`, { method: 'DELETE' })
    if (res.ok) {
      setCategories((prev) => {
        const next = prev.filter((c) => c.id !== id)
        writeCache(catKey, next)
        const { year: y, month: m } = currentYearMonth()
        patchBootstrapCache(y, m, { categories: next })
        return next
      })
      return { ok: true }
    }
    return { ok: false, error: await parseError(res, 'Failed to delete category') }
  }

  const effectiveBalance = (categoryId: string, year: number, month: number) => {
    const cat = categories.find((c) => c.id === categoryId)
    if (!cat) return 0
    return getEffectiveBalance(cat, rollovers, year, month)
  }

  const byBucket = (bucket: BudgetCategory['bucket']) =>
    categories.filter((c) => c.bucket === bucket)

  return { categories, rollovers, loading, update, create, remove, effectiveBalance, byBucket, refetch: fetch_ }
}
