import { useState, useEffect } from 'react'

export function usePrevMonthSpend(year: number, month: number): Map<string, number> {
  const [spendMap, setSpendMap] = useState<Map<string, number>>(new Map())

  useEffect(() => {
    fetch(`/api/transactions/aggregate?type=monthly&year=${year}&month=${month}`)
      .then((r) => r.ok ? r.json() : [])
      .then((data: { categoryId: string; total: number }[]) => {
        setSpendMap(new Map(data.map((d) => [d.categoryId, d.total])))
      })
      .catch(() => {})
  }, [year, month])

  return spendMap
}
