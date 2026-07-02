import AppleCard from '@/components/ui/AppleCard'
import SimpleIcon from '@/components/ui/SimpleIcon'
import { getIconForTicker } from '@/lib/simpleIcon'
import { useHoldings } from '@/hooks/useHoldings'
import { useStockPrice } from '@/hooks/useStockPrice'
import type { IncomeConfig } from '@/types'

const fmtTotal = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n)

const fmtValue = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(n)

const fmtPct = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`

function cleanName(name: string): string {
  return name
    .replace(/\s*-\s*(Ordinary Shares?|Common Stock|Class [A-Z]|ADR|ETF).*$/i, '')
    .replace(/\s+(Inc\.?|Corp\.?|Ltd\.?|plc\.?|LLC\.?)$/i, '')
    .trim()
}

function TickerIcon({ ticker, name }: { ticker: string | null | undefined; name?: string }) {
  const icon = getIconForTicker(ticker, name)
  if (icon) {
    return (
      <div
        className="w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0"
        style={{ backgroundColor: `#${icon.hex}18` }}
      >
        <SimpleIcon icon={icon} className="w-4 h-4" />
      </div>
    )
  }
  return (
    <div className="w-7 h-7 rounded-md bg-divider flex items-center justify-center flex-shrink-0">
      <span className="text-fine-print font-bold text-ink-80">
        {(ticker ?? '?').slice(0, 3).toUpperCase()}
      </span>
    </div>
  )
}

export default function HoldingsCard({ income }: { income?: IncomeConfig | null }) {
  const { holdings, loading } = useHoldings()
  const pltrHolding = holdings.find((h) => h.ticker?.toUpperCase() === 'PLTR')
  const pltrPrice = pltrHolding?.currentPrice ?? null

  const grantDate = income?.employmentStartDate ?? null
  const grantDatePast = grantDate ? new Date(grantDate) <= new Date() : false
  const { price: grantPrice } = useStockPrice('PLTR', grantDatePast ? grantDate : null)

  const showRsu = (income?.rsuAnnualValue ?? 0) > 0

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

  return (
    <AppleCard className="flex flex-col h-full">
      <div className="flex items-baseline justify-between mb-4">
        <h2 className="text-tagline text-ink font-semibold">Stocks</h2>
        <span className="text-tagline font-semibold text-status-green">{fmtTotal(totalValue)}</span>
      </div>

      {showRsu && (
        <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-hairline">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/logos/company.png"
              alt="Palantir"
              className="w-7 h-7 rounded-md object-contain bg-white border border-hairline flex-shrink-0"
            />
            <div className="min-w-0">
              <p className="text-caption font-semibold text-ink leading-tight">PLTR</p>
              {!grantDatePast ? (
                <p className="text-fine-print text-ink-48 leading-tight">Price not final yet</p>
              ) : (
                <p className="text-fine-print text-ink-48 leading-tight">
                  {grantPrice !== null ? `Grant $${grantPrice.toFixed(2)}` : 'Grant —'}
                  {pltrPrice !== null ? ` · Now $${pltrPrice.toFixed(2)}` : ''}
                </p>
              )}
            </div>
          </div>
          <p className="text-caption font-semibold text-ink flex-shrink-0">
            {fmtValue(income!.rsuAnnualValue)}
          </p>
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
                  <TickerIcon ticker={h.ticker ?? h.name} name={h.name} />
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
