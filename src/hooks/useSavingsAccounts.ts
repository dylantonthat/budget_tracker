import { useState, useEffect, useCallback } from 'react'
import type { SavingsAccount } from '@/types'
import { cacheKeys, patchBootstrapCache, currentYearMonth, readCache, writeCache } from '@/lib/appCache'

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const body = (await res.json()) as { error?: string }
    return body.error ?? fallback
  } catch {
    return fallback
  }
}

export function useSavingsAccounts() {
  const key = cacheKeys.savingsAccounts()
  const [accounts, setAccounts] = useState<SavingsAccount[]>(() => readCache<SavingsAccount[]>(key) ?? [])
  const [loading, setLoading] = useState(() => readCache<SavingsAccount[]>(key) === null)

  const fetch_ = useCallback(async () => {
    const hadCache = readCache<SavingsAccount[]>(key) !== null
    if (!hadCache) setLoading(true)

    const res = await fetch('/api/savings-accounts')
    if (res.ok) {
      const data = (await res.json()) as SavingsAccount[]
      setAccounts(data)
      writeCache(key, data)
    }
    setLoading(false)
  }, [key])

  useEffect(() => {
    fetch_()
  }, [fetch_])

  const create = async (
    data: Pick<SavingsAccount, 'name'> & Partial<Pick<SavingsAccount, 'hint' | 'role' | 'plaidKey'>>
  ): Promise<{ ok: true; account: SavingsAccount } | { ok: false; error: string }> => {
    const res = await fetch('/api/savings-accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (res.ok) {
      const account = (await res.json()) as SavingsAccount
      setAccounts((prev) => {
        const next = [...prev, account].sort((a, b) => a.sortOrder - b.sortOrder)
        writeCache(key, next)
        const { year: y, month: m } = currentYearMonth()
        patchBootstrapCache(y, m, { savingsAccounts: next })
        return next
      })
      return { ok: true, account }
    }
    return { ok: false, error: await parseError(res, 'Failed to create account') }
  }

  const update = async (
    id: string,
    patch: Partial<Pick<SavingsAccount, 'name' | 'hint' | 'sortOrder' | 'role' | 'plaidKey'>>
  ): Promise<{ ok: true } | { ok: false; error: string }> => {
    const res = await fetch('/api/savings-accounts', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...patch }),
    })
    if (res.ok) {
      const updated = (await res.json()) as SavingsAccount
      setAccounts((prev) => {
        const next = prev.map((a) => (a.id === id ? updated : a)).sort((a, b) => a.sortOrder - b.sortOrder)
        writeCache(key, next)
        const { year: y, month: m } = currentYearMonth()
        patchBootstrapCache(y, m, { savingsAccounts: next })
        return next
      })
      return { ok: true }
    }
    return { ok: false, error: await parseError(res, 'Failed to update account') }
  }

  const remove = async (id: string): Promise<{ ok: true } | { ok: false; error: string }> => {
    const res = await fetch(`/api/savings-accounts?id=${id}`, { method: 'DELETE' })
    if (res.ok) {
      setAccounts((prev) => {
        const next = prev.filter((a) => a.id !== id)
        writeCache(key, next)
        const { year: y, month: m } = currentYearMonth()
        patchBootstrapCache(y, m, { savingsAccounts: next })
        return next
      })
      return { ok: true }
    }
    return { ok: false, error: await parseError(res, 'Failed to delete account') }
  }

  return { accounts, loading, create, update, remove, refetch: fetch_ }
}
