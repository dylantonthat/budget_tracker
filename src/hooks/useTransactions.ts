import { useState, useEffect, useCallback } from 'react'
import type { Transaction, CategoryRuleMeta } from '@/types'
import { cacheKeys, notifyDataChanged, patchBootstrapCache, readCache, writeCache } from '@/lib/appCache'

function transactionsKey(year?: number, month?: number, reviewed?: boolean, hidden?: boolean) {
  const base = year && month ? cacheKeys.transactions(year, month, reviewed) : cacheKeys.transactions(0, 0, reviewed)
  return hidden ? `${base}:hidden` : base
}

export function useTransactions(year?: number, month?: number, reviewed?: boolean, hidden?: boolean) {
  const key = year && month ? transactionsKey(year, month, reviewed, hidden) : null
  const [transactions, setTransactions] = useState<Transaction[]>(() =>
    key ? (readCache<Transaction[]>(key) ?? []) : []
  )
  const [loading, setLoading] = useState(() => (key ? readCache<Transaction[]>(key) === null : true))

  useEffect(() => {
    if (!key) return
    const cached = readCache<Transaction[]>(key)
    setTransactions(cached ?? [])
    setLoading(cached === null)
  }, [key])

  const fetch_ = useCallback(async () => {
    const hadCache = key ? readCache<Transaction[]>(key) !== null : false
    if (!hadCache) setLoading(true)

    const params = new URLSearchParams()
    if (year) params.set('year', String(year))
    if (month) params.set('month', String(month))
    if (reviewed !== undefined) params.set('reviewed', String(reviewed))
    if (hidden) params.set('hidden', 'true')

    const res = await fetch(`/api/transactions?${params}`)
    if (res.ok) {
      const data = (await res.json()) as Transaction[]
      setTransactions(data)
      if (key) writeCache(key, data)
    }
    setLoading(false)
  }, [key, year, month, reviewed, hidden])

  useEffect(() => {
    fetch_()
  }, [fetch_])

  const updateList = (updater: (prev: Transaction[]) => Transaction[]) => {
    setTransactions((prev) => {
      const next = updater(prev)
      if (key) writeCache(key, next)
      if (year && month) {
        patchBootstrapCache(year, month, { transactions: next })
      }
      return next
    })
    notifyDataChanged()
  }

  const add = async (data: Omit<Transaction, 'id' | 'createdAt'>) => {
    const res = await fetch('/api/transactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (res.ok) {
      const created = (await res.json()) as Transaction
      updateList((prev) => [created, ...prev])
      return created
    }
  }

  const update = async (id: string, data: Partial<Transaction>): Promise<(Transaction & { _meta?: CategoryRuleMeta }) | undefined> => {
    const res = await fetch(`/api/transactions/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (res.ok) {
      const updated = (await res.json()) as Transaction & { _meta?: CategoryRuleMeta }
      updateList((prev) => prev.map((t) => (t.id === id ? updated : t)))
      return updated
    }
  }

  const remove = async (id: string) => {
    await fetch(`/api/transactions/${id}`, { method: 'DELETE' })
    updateList((prev) => prev.filter((t) => t.id !== id))
  }

  const restore = async (id: string) => {
    const res = await fetch(`/api/transactions/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hidden: false }),
    })
    if (res.ok) {
      updateList((prev) => prev.filter((t) => t.id !== id))
    }
  }

  const spentByCategory = (categoryId: string) =>
    transactions
      .filter((t) => t.reviewed !== false)
      .flatMap((t) => t.splits)
      .filter((s) => s.categoryId === categoryId)
      .reduce((sum, s) => sum + s.amount, 0)

  return { transactions, loading, add, update, remove, restore, spentByCategory, refetch: fetch_ }
}
