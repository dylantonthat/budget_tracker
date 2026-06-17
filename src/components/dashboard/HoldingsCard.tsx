import AppleCard from '@/components/ui/AppleCard'
import { useHoldings } from '@/hooks/useHoldings'

const fmt = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(n)

const fmtPct = (n: number) =>
  `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`

export default function HoldingsCard() {
  const { holdings, loading } = useHoldings()

  if (loading) {
    return (
      <AppleCard>
        <h2 className="text-tagline text-ink font-semibold mb-4">Stocks</h2>
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="animate-pulse flex justify-between">
              <div className="h-4 bg-ink/10 rounded w-1/3" />
              <div className="h-4 bg-ink/10 rounded w-1/4" />
            </div>
          ))}
        </div>
      </AppleCard>
    )
  }

  if (holdings.length === 0) {
    return (
      <AppleCard>
        <h2 className="text-tagline text-ink font-semibold mb-4">Stocks</h2>
        <p className="text-caption text-ink-48">No holdings synced yet. Connect Robinhood via Plaid and sync to see your positions.</p>
      </AppleCard>
    )
  }

  const totalValue = holdings.reduce((s, h) => s + h.currentValue, 0)
  const totalCost = holdings.reduce((s, h) => s + (h.costBasis ?? h.currentValue), 0)
  const totalGain = totalValue - totalCost
  const totalGainPct = totalCost > 0 ? (totalGain / totalCost) * 100 : 0

  return (
    <AppleCard>
      <div className="flex items-baseline justify-between mb-1">
        <h2 className="text-tagline text-ink font-semibold">Stocks</h2>
        <span className="text-caption-strong font-semibold text-ink">{fmt(totalValue)}</span>
      </div>
      <div className="flex items-center gap-2 mb-5">
        <span className={`text-fine-print font-semibold ${totalGain >= 0 ? 'text-kpi-green-text' : 'text-status-red'}`}>
          {totalGain >= 0 ? '+' : ''}{fmt(totalGain)} ({fmtPct(totalGainPct)}) total
        </span>
        <span className="text-fine-print text-ink-48">unrealized</span>
      </div>

      <div className="space-y-3">
        {holdings.map((h) => {
          const cost = h.costBasis ?? h.currentValue
          const gain = h.currentValue - cost
          const gainPct = cost > 0 ? (gain / cost) * 100 : 0
          const isPositive = gain >= 0

          return (
            <div key={h.id} className="flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-divider flex items-center justify-center flex-shrink-0">
                  <span className="text-fine-print font-bold text-ink-80">
                    {(h.ticker ?? h.name).slice(0, 3).toUpperCase()}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="text-caption font-semibold text-ink truncate">{h.ticker ?? h.name}</p>
                  <p className="text-fine-print text-ink-48 truncate">{h.ticker ? h.name : ''}</p>
                </div>
              </div>
              <div className="text-right flex-shrink-0 ml-3">
                <p className="text-caption font-semibold text-ink">{fmt(h.currentValue)}</p>
                <p className={`text-fine-print font-medium ${isPositive ? 'text-kpi-green-text' : 'text-status-red'}`}>
                  {fmtPct(gainPct)}
                </p>
              </div>
            </div>
          )
        })}
      </div>

      <p className="text-fine-print text-ink-48 mt-4 pt-3 border-t border-hairline">
        Synced via Plaid · prices from last market close
      </p>
    </AppleCard>
  )
}
