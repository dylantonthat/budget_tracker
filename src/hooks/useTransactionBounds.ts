import { useState, useEffect } from 'react'

export interface TransactionBounds {
  minYear: number
  minMonth: number
  maxYear: number
  maxMonth: number
}

export function useTransactionBounds(): TransactionBounds | null {
  const [bounds, setBounds] = useState<TransactionBounds | null>(null)

  useEffect(() => {
    fetch('/api/transactions?bounds=true')
      .then((r) => r.json())
      .then(({ min, max }: { min: string | null; max: string | null }) => {
        if (!min || !max) return
        const minD = new Date(min)
        const maxD = new Date(max)
        setBounds({
          minYear: minD.getUTCFullYear(),
          minMonth: minD.getUTCMonth() + 1,
          maxYear: maxD.getUTCFullYear(),
          maxMonth: maxD.getUTCMonth() + 1,
        })
      })
      .catch(() => {})
  }, [])

  return bounds
}
