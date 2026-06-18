import { useState, useEffect } from 'react'

export interface AnnualSummaryRow {
  bucket: 'needs' | 'lifestyle' | 'financial'
  month: number
  total: number
}

export function useAnnualSummary(year: number) {
  const [data, setData] = useState<AnnualSummaryRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    fetch(`/api/transactions/aggregate?type=annual&year=${year}`)
      .then((r) => r.ok ? r.json() : [])
      .then((d) => { setData(d); setLoading(false) })
      .catch(() => setLoading(false))
  }, [year])

  return { data, loading }
}
