import { useState, useEffect } from 'react'

export function useStockPrice(ticker: string, date: string | null) {
  const [price, setPrice] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!date) return
    setLoading(true)
    fetch(`/api/stock-price?ticker=${encodeURIComponent(ticker)}&date=${encodeURIComponent(date)}`)
      .then((r) => r.json())
      .then((d: { price?: number | null }) => setPrice(d.price ?? null))
      .catch(() => setPrice(null))
      .finally(() => setLoading(false))
  }, [ticker, date])

  return { price, loading }
}
