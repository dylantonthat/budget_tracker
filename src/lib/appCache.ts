const PREFIX = 'bt:'

export function readCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(`${PREFIX}${key}`)
    if (!raw) return null
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

export function writeCache<T>(key: string, data: T): void {
  try {
    localStorage.setItem(`${PREFIX}${key}`, JSON.stringify(data))
  } catch {
    // ignore quota / private mode errors
  }
}

export function invalidateCache(key: string): void {
  try {
    localStorage.removeItem(`${PREFIX}${key}`)
  } catch {
    // ignore
  }
}

export function invalidateCachePrefix(prefix: string): void {
  try {
    const fullPrefix = `${PREFIX}${prefix}`
    const keysToRemove: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith(fullPrefix)) keysToRemove.push(key)
    }
    for (const key of keysToRemove) {
      localStorage.removeItem(key)
    }
  } catch {
    // ignore
  }
}

export const cacheKeys = {
  income: (year: number) => `income:${year}`,
  categories: () => 'categories',
  rollovers: () => 'rollovers',
  savings: () => 'savings',
  savingsAccounts: () => 'savingsAccounts',
  transactions: (year: number, month: number, reviewed?: boolean) =>
    `transactions:${year}:${month}:${reviewed ?? 'all'}`,
  annualSummary: (year: number) => `annualSummary:${year}`,
  bootstrap: (year: number, month: number) => `bootstrap:${year}:${month}`,
}

export function invalidateBootstrap(year?: number, month?: number): void {
  if (year !== undefined && month !== undefined) {
    invalidateCache(cacheKeys.bootstrap(year, month))
    return
  }
  invalidateCachePrefix('bootstrap:')
}

export function patchBootstrapCache(
  year: number,
  month: number,
  patch: Record<string, unknown>
): void {
  const key = cacheKeys.bootstrap(year, month)
  const existing = readCache<Record<string, unknown>>(key)
  if (existing) {
    writeCache(key, { ...existing, ...patch })
  }
}

export function currentYearMonth() {
  const now = new Date()
  return { year: now.getFullYear(), month: now.getMonth() + 1 }
}

export function notifyDataChanged(): void {
  window.dispatchEvent(new CustomEvent('bt:dataChanged'))
}
