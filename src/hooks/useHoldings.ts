import { useState, useEffect } from 'react'
import type { InvestmentHolding } from '@/types'

export function useHoldings() {
  const [holdings, setHoldings] = useState<InvestmentHolding[]>([])
  const [portfolioTotalGain, setPortfolioTotalGain] = useState<number | null>(null)
  const [portfolioCostBasis, setPortfolioCostBasis] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/holdings')
      .then((r) => r.json())
      .then((d) => {
        setHoldings(d.holdings ?? [])
        setPortfolioTotalGain(d.portfolioTotalGain ?? null)
        setPortfolioCostBasis(d.portfolioCostBasis ?? null)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  return { holdings, portfolioTotalGain, portfolioCostBasis, loading }
}
