import { useState, useEffect } from 'react'
import type { InvestmentHolding } from '@/types'

export function useHoldings() {
  const [holdings, setHoldings] = useState<InvestmentHolding[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/holdings')
      .then((r) => r.json())
      .then((d) => {
        setHoldings(d.holdings ?? [])
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  return { holdings, loading }
}
