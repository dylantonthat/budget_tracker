import AppleCard from '@/components/ui/AppleCard'
import { useHoldings } from '@/hooks/useHoldings'

const fmtTotal = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n)

const fmtGain = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(n)

const fmtValue = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(n)

const fmtPct = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`

function cleanName(name: string): string {
  return name
    .replace(/\s*-\s*(Ordinary Shares?|Common Stock|Class [A-Z]|ADR|ETF).*$/i, '')
    .replace(/\s+(Inc\.?|Corp\.?|Ltd\.?|plc\.?|LLC\.?)$/i, '')
    .trim()
}

export default function HoldingsCard() {
  const { holdings, portfolioTotalGain, portfolioCostBasis, loading } = useHoldings()

  if (loading) {
    return (
      <AppleCard>
        <div className="animate-pulse space-y-2">
          <div className="h-4 bg-ink/10 rounded w-1/3" />
          <div className="h-6 bg-ink/10 rounded w-1/2" />
          <div className="h-3 bg-ink/10 rounded w-2/3" />
        </div>
      </AppleCard>
    )
  }

  if (holdings.length === 0) {
    return (
      <AppleCard>
        <h2 className="text-tagline text-ink font-semibold mb-2">Stocks</h2>
        <p className="text-caption text-ink-48">No holdings synced yet.</p>
      </AppleCard>
    )
  }

  const totalValue = holdings.reduce((s, h) => s + h.currentValue, 0)

  // Use gain stored at sync time from Plaid's raw response — matches what Robinhood shows
  const totalGainPct =
    portfolioTotalGain !== null && portfolioCostBasis !== null && portfolioCostBasis > 0
      ? (portfolioTotalGain / portfolioCostBasis) * 100
      : null

  return (
    <AppleCard className="flex flex-col h-full">
      <div className="flex items-baseline justify-between mb-1">
        <h2 className="text-tagline text-ink font-semibold">Stocks</h2>
        <span className="text-tagline font-semibold text-status-green">{fmtTotal(totalValue)}</span>
      </div>

      {portfolioTotalGain !== null && totalGainPct !== null && (
        <div className="flex items-center gap-2 mb-4">
          <span className={`text-fine-print font-semibold ${portfolioTotalGain >= 0 ? 'text-kpi-green-text' : 'text-status-red'}`}>
            {portfolioTotalGain >= 0 ? '+' : ''}{fmtGain(portfolioTotalGain)} ({fmtPct(totalGainPct)}) all time
          </span>
          <span className="text-fine-print text-ink-48">unrealized</span>
        </div>
      )}

      <div className="overflow-y-auto max-h-80 space-y-3 scrollbar-apple">
        {holdings
          .filter((h) => !['DOGE', 'DOGECOIN'].includes((h.ticker ?? '').toUpperCase()) && !/dogecoin/i.test(h.name))
          .map((h) => {
            const gainPct = h.costBasis !== null && h.costBasis > 0
              ? ((h.currentValue - h.costBasis) / h.costBasis) * 100
              : null
            const displayName = cleanName(h.ticker ? h.name : '')

            return (
              <div key={h.id} className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 rounded-md bg-divider flex items-center justify-center flex-shrink-0">
                    <span className="text-fine-print font-bold text-ink-80">
                      {(h.ticker ?? h.name).slice(0, 3).toUpperCase()}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-caption font-semibold text-ink leading-tight">{h.ticker ?? cleanName(h.name)}</p>
                    {displayName && <p className="text-fine-print text-ink-48 truncate leading-tight">{displayName}</p>}
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-caption font-semibold text-ink">{fmtValue(h.currentValue)}</p>
                  <p className="text-fine-print text-ink-48">
                    {h.quantity % 1 === 0 ? h.quantity : h.quantity.toFixed(4)} sh
                    {h.currentPrice !== null ? ` @ ${fmtValue(h.currentPrice)}` : ''}
                  </p>
                  {gainPct !== null && (
                    <p className={`text-fine-print font-medium ${gainPct >= 0 ? 'text-kpi-green-text' : 'text-status-red'}`}>
                      {fmtPct(gainPct)}
                    </p>
                  )}
                </div>
              </div>
            )
          })}
      </div>
    </AppleCard>
  )
}
