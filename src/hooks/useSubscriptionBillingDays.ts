import { useEffect, useState } from 'react'
import type { BudgetCategory, Transaction } from '@/types'

function fetchMonth(year: number, month: number): Promise<Transaction[]> {
  const params = new URLSearchParams({ year: String(year), month: String(month) })
  return fetch(`/api/transactions?${params}`).then((r) => (r.ok ? r.json() : []))
}

function last12Months(year: number, month: number): Array<{ year: number; month: number }> {
  const result = []
  let y = year
  let m = month
  for (let i = 0; i < 12; i++) {
    m -= 1
    if (m === 0) { m = 12; y -= 1 }
    result.push({ year: y, month: m })
  }
  return result
}

// Normalise to lowercase words for loose matching
function tokens(s: string): string[] {
  return s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean)
}

// A transaction merchant matches a subscription category if the category's first
// meaningful token appears in the merchant name (or vice versa).
function merchantMatchesCat(merchant: string, catName: string): boolean {
  const merchantToks = new Set(tokens(merchant))
  const catToks = tokens(catName)
  // Match on the first substantive token of the category name
  const stopWords = new Set(['the', 'a', 'an', 'and', 'or', 'of', 'for', 'by', 'dr', 'inc'])
  const key = catToks.find((t) => t.length > 2 && !stopWords.has(t))
  if (!key) return false
  return merchantToks.has(key) || [...merchantToks].some((t) => t.includes(key) || key.includes(t))
}

function detectBillingDay(days: number[]): number | null {
  if (days.length < 2) return null
  const buckets = new Map<number, number>()
  for (const d of days) {
    const existing = [...buckets.keys()].find((k) => Math.abs(k - d) <= 2)
    if (existing !== undefined) {
      buckets.set(existing, buckets.get(existing)! + 1)
    } else {
      buckets.set(d, 1)
    }
  }
  let bestDay = -1
  let bestCount = 0
  for (const [day, count] of buckets) {
    if (count > bestCount) { bestCount = count; bestDay = day }
  }
  return bestCount >= 2 ? bestDay : null
}

export function useSubscriptionBillingDays(
  categories: BudgetCategory[],
  year: number,
  month: number
): Map<string, number> {
  const [result, setResult] = useState<Map<string, number>>(new Map())
  const key = categories.map((c) => c.id).join(',')

  useEffect(() => {
    if (categories.length === 0) return
    const months = last12Months(year, month)

    Promise.all(months.map((m) => fetchMonth(m.year, m.month))).then((allTxns) => {
      const daysByCat = new Map<string, number[]>()

      for (const txns of allTxns) {
        for (const tx of txns) {
          const day = new Date(tx.date).getUTCDate()
          for (const cat of categories) {
            // Match by split category ID first, fall back to merchant name
            const matchesBySplit = tx.splits.some((s) => s.categoryId === cat.id)
            const matchesByMerchant = !matchesBySplit && merchantMatchesCat(tx.merchant, cat.name)
            if (!matchesBySplit && !matchesByMerchant) continue
            const arr = daysByCat.get(cat.id) ?? []
            arr.push(day)
            daysByCat.set(cat.id, arr)
          }
        }
      }

      const map = new Map<string, number>()
      for (const [catId, days] of daysByCat) {
        const d = detectBillingDay(days)
        if (d !== null) map.set(catId, d)
      }
      setResult(map)
    })
  }, [key, year, month])

  return result
}
