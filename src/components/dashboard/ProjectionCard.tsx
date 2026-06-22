import { useState, useEffect } from 'react'
import AppleCard from '@/components/ui/AppleCard'
import { calcIncome } from '@/lib/income'
import { totalInstitutionSavings, balanceForRole } from '@/lib/savingsBalances'
import { calcFire, formatTimeToFire } from '@/lib/fireProjection'
import { COL_CITIES, DEFAULT_CURRENT_CITY, DEFAULT_RETIREMENT_CITY, adjustExpenseForCoL } from '@/lib/colIndex'
import { chartAxisTick, chartTooltipStyle, chartTooltipLabelStyle } from '@/lib/chartTheme'
import { useAnnualSummary } from '@/hooks/useAnnualSummary'
import type { SavingsSnapshot, SavingsAccount, IncomeConfig, BudgetCategory, Transaction } from '@/types'
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, ResponsiveContainer,
} from 'recharts'

const MONTH_LABELS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
const BUCKET_COLORS: Record<string, string> = {
  needs: '#0a84ff',
  lifestyle: '#ff9f0a',
  financial: '#30d158',
}
const BUCKET_LABELS: Record<string, string> = {
  needs: 'Needs',
  lifestyle: 'Lifestyle',
  financial: 'Financial',
}

interface Props {
  snapshot: SavingsSnapshot | null
  accounts: SavingsAccount[]
  income: IncomeConfig | null
  categories: BudgetCategory[]
  transactions: Transaction[]
  year: number
  currentMonth: number
}

type Tab = 'ytd' | 'fire'

const fmt = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n)

export default function ProjectionCard({ snapshot, accounts, income, categories, transactions, year, currentMonth }: Props) {
  const [tab, setTab] = useState<Tab>('ytd')
  const [annualReturnPct, setAnnualReturnPct] = useState(7)
  const [withdrawalRatePct, setWithdrawalRatePct] = useState(4)
  const [lookback, setLookback] = useState(12)
  const [currentCity, setCurrentCity] = useState(DEFAULT_CURRENT_CITY)
  const [retirementCity, setRetirementCity] = useState(DEFAULT_RETIREMENT_CITY)
  const [salaryGrowthPct, setSalaryGrowthPct] = useState(3)
  const [spendHistory, setSpendHistory] = useState<{ year: number; month: number; total: number }[]>([])

  useEffect(() => {
    fetch('/api/transactions/aggregate?type=history&lookbackMonths=24')
      .then((r) => r.ok ? r.json() : [])
      .then(setSpendHistory)
      .catch(() => {})
  }, [])

  const { data: annualData, loading: annualLoading } = useAnnualSummary(year)

  const buckets = ['needs', 'lifestyle'] as const
  const ytdChartData = MONTH_LABELS.slice(0, currentMonth).map((label, i) => {
    const mo = i + 1
    const row = (bucket: string) => annualData.find((d) => d.bucket === bucket && d.month === mo)?.total ?? 0
    return { month: label, needs: row('needs'), lifestyle: row('lifestyle') }
  })
  const ytdByBucket = buckets.map((bucket) => {
    const spent = annualData.filter((d) => d.bucket === bucket).reduce((s, d) => s + d.total, 0)
    const budgetPerMonth = categories.filter((c) => c.bucket === bucket).reduce((s, c) => s + c.monthlyTarget, 0)
    const ytdBudget = budgetPerMonth * currentMonth
    return { bucket, spent, ytdBudget, delta: ytdBudget - spent }
  })

  const incomeResult = income ? calcIncome(income) : null
  const monthlyNetIncome = (incomeResult?.netMonthlyBase ?? 0) + (incomeResult?.rsuMonthlyCashFlow ?? 0)

  // Fallback expense from current month transactions
  const currentMonthExpenses = categories
    .filter((c) => c.bucket === 'needs' || c.bucket === 'lifestyle')
    .reduce((sum, cat) => {
      const spent = transactions
        .filter((t) => t.reviewed)
        .flatMap((t) => t.splits)
        .filter((s) => s.categoryId === cat.id)
        .reduce((s2, sp) => s2 + sp.amount, 0)
      return sum + (spent > 0 ? spent : (cat.monthlyTarget ?? 0))
    }, 0)

  // Slice history to selected lookback window
  const historySlice = spendHistory.slice(-lookback).map((m) => m.total)

  // CoL adjustment
  const currentColIndex = COL_CITIES.find((c) => c.city === currentCity)?.index ?? 1.0
  const retirementColIndex = COL_CITIES.find((c) => c.city === retirementCity)?.index ?? 1.0

  // Adjust history totals for retirement CoL
  const adjustedHistory = historySlice.map((v) =>
    adjustExpenseForCoL(v, currentColIndex, retirementColIndex)
  )
  const adjustedFallback = adjustExpenseForCoL(currentMonthExpenses, currentColIndex, retirementColIndex)

  const effectiveSalaryGrowth = salaryGrowthPct / 100

  const fireResult = calcFire({
    currentNetWorth: totalInstitutionSavings(snapshot, accounts),
    monthlyExpenses: adjustedFallback,
    monthlyContribution: Math.max(0, monthlyNetIncome - (adjustedHistory.length > 0
      ? adjustedHistory.reduce((s, v) => s + v, 0) / adjustedHistory.length
      : adjustedFallback)),
    annualReturnRate: annualReturnPct / 100,
    withdrawalRate: withdrawalRatePct / 100,
    currentRSU: balanceForRole(snapshot, 'equity'),
    rsuGrowthRate: income?.rsuGrowthRate ?? 0.05,
    spendHistory: adjustedHistory.length > 0 ? adjustedHistory : undefined,
    birthDate: income?.birthDate,
    annualSalaryGrowthRate: effectiveSalaryGrowth,
  })

  const slopeLabel = fireResult.spendSlope >= 0
    ? `+${fmt(fireResult.spendSlope)}/mo`
    : `${fmt(fireResult.spendSlope)}/mo`
  const slopeColor = fireResult.spendSlope > 50
    ? 'text-status-red'
    : fireResult.spendSlope < -50
    ? 'text-kpi-green-text'
    : 'text-ink-48'

  return (
    <AppleCard>
      {/* Header with toggle */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-tagline text-ink font-semibold">
          {tab === 'ytd' ? `${year} Year to Date` : 'FIRE Projection'}
        </h2>
        <div className="flex items-center gap-0.5 bg-ink/8 rounded-full p-0.5">
          {(['ytd', 'fire'] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3 py-0.5 rounded-full text-fine-print font-semibold transition-colors ${
                tab === t ? 'bg-surface text-ink shadow-sm' : 'text-ink-48 hover:text-ink'
              }`}
            >
              {t === 'ytd' ? 'YTD' : 'FIRE'}
            </button>
          ))}
        </div>
      </div>

      {tab === 'ytd' && (
        <div className="flex flex-col h-[380px]">
          {annualLoading ? (
            <div className="flex-1 animate-pulse bg-ink/5 rounded-lg" />
          ) : (
            <div className="flex-1 min-h-0">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={ytdChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-divider)" vertical={false} />
                  <XAxis dataKey="month" tick={chartAxisTick} axisLine={false} tickLine={false} />
                  <YAxis tick={chartAxisTick} axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v/1000).toFixed(0)}k`} width={38} />
                  <Tooltip
                    formatter={(value: number, name: string) => [fmt(value), BUCKET_LABELS[name] ?? name]}
                    contentStyle={chartTooltipStyle}
                    labelStyle={chartTooltipLabelStyle}
                  />
                  {buckets.map((bucket) => (
                    <Line key={bucket} type="monotone" dataKey={bucket} stroke={BUCKET_COLORS[bucket]} strokeWidth={2} dot={{ r: 3, fill: BUCKET_COLORS[bucket] }} activeDot={{ r: 5 }} />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="flex-shrink-0 mt-5 grid grid-cols-2 gap-3 border-t border-hairline pt-4">
            {ytdByBucket.map(({ bucket, spent, ytdBudget, delta }) => (
              <div key={bucket}>
                <div className="flex items-center gap-1.5 mb-1">
                  <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: BUCKET_COLORS[bucket] }} />
                  <p className="text-fine-print text-ink-48 uppercase tracking-wide">{BUCKET_LABELS[bucket]}</p>
                </div>
                <p className="text-caption-strong font-semibold text-ink">{fmt(spent)}</p>
                <p className="text-fine-print text-ink-48">of {fmt(ytdBudget)}</p>
                <p className={`text-fine-print font-semibold mt-0.5 ${delta >= 0 ? 'text-kpi-green-text' : 'text-status-red'}`}>
                  {delta >= 0 ? '+' : ''}{fmt(delta)} {delta >= 0 ? 'under' : 'over'}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'fire' && (
        <div className="flex flex-col h-[380px]">
          {/* Controls row */}
          <div className="flex-shrink-0 w-[95%] mx-auto grid grid-cols-6 gap-x-3 gap-y-2 mb-4">
            <div>
              <p className="text-fine-print text-ink-48 mb-0.5">Withdrawal rate</p>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  className="input-editable text-fine-print w-full"
                  value={withdrawalRatePct}
                  min={1} max={10} step={0.5}
                  onChange={(e) => setWithdrawalRatePct(parseFloat(e.target.value) || 4)}
                />
                <span className="text-fine-print text-ink-48">%</span>
              </div>
            </div>
            <div>
              <p className="text-fine-print text-ink-48 mb-0.5">Annual return</p>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  className="input-editable text-fine-print w-full"
                  value={annualReturnPct}
                  min={1} max={20} step={0.5}
                  onChange={(e) => setAnnualReturnPct(parseFloat(e.target.value) || 7)}
                />
                <span className="text-fine-print text-ink-48">%</span>
              </div>
            </div>
            <div>
              <p className="text-fine-print text-ink-48 mb-0.5">History</p>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  className="input-editable text-fine-print w-full"
                  value={lookback}
                  min={1} max={24} step={1}
                  onChange={(e) => setLookback(parseInt(e.target.value) || 12)}
                />
                <span className="text-fine-print text-ink-48">mo</span>
              </div>
            </div>
            <div>
              <p className="text-fine-print text-ink-48 mb-0.5">Salary growth</p>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  className="input-editable text-fine-print w-full"
                  value={salaryGrowthPct}
                  min={0} max={20} step={0.5}
                  onChange={(e) => setSalaryGrowthPct(parseFloat(e.target.value) ?? 3)}
                />
                <span className="text-fine-print text-ink-48">%</span>
              </div>
            </div>
            <div>
              <p className="text-fine-print text-ink-48 mb-0.5">Current location</p>
              <select
                className="input-editable text-fine-print w-full"
                value={currentCity}
                onChange={(e) => setCurrentCity(e.target.value)}
              >
                {COL_CITIES.map((c) => (
                  <option key={c.city} value={c.city}>{c.city}</option>
                ))}
              </select>
            </div>
            <div>
              <p className="text-fine-print text-ink-48 mb-0.5">Retirement location</p>
              <select
                className="input-editable text-fine-print w-full"
                value={retirementCity}
                onChange={(e) => setRetirementCity(e.target.value)}
              >
                {COL_CITIES.map((c) => (
                  <option key={c.city} value={c.city}>{c.city}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Key stats */}
          <div className="flex-shrink-0 grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
            <div>
              <p className="text-fine-print text-ink-48 mb-0.5">FIRE Number</p>
              <p className="text-caption-strong font-semibold text-ink">{fmt(fireResult.fireNumber)}</p>
            </div>
            <div>
              <p className="text-fine-print text-ink-48 mb-0.5">Current Net Worth</p>
              <p className="text-caption-strong font-semibold text-ink">{fmt(totalInstitutionSavings(snapshot, accounts))}</p>
            </div>
            <div>
              <p className="text-fine-print text-ink-48 mb-0.5">
                Avg Spend
                {fireResult.dataMonths > 0 && (
                  <span className="ml-1">({fireResult.dataMonths}mo)</span>
                )}
              </p>
              <p className="text-caption-strong font-semibold text-ink">{fmt(fireResult.avgMonthlySpend)}/mo</p>
              {fireResult.dataMonths >= 3 && (
                <p className={`text-fine-print ${slopeColor}`}>trend {slopeLabel}</p>
              )}
            </div>
            <div>
              <p className="text-fine-print text-ink-48 mb-0.5">Projected FIRE</p>
              {fireResult.fireDate ? (
                <>
                  <p className="text-caption-strong font-semibold text-ink">
                    {fireResult.fireDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
                    {fireResult.ageAtFire !== undefined && (
                      <span className="text-fine-print text-ink-48 ml-1">(age {fireResult.ageAtFire})</span>
                    )}
                  </p>
                  <p className="text-fine-print text-ink-48">in {formatTimeToFire(fireResult.monthsToFire!)}</p>
                </>
              ) : (
                <p className="text-caption-strong font-semibold text-ink-48">50+ years</p>
              )}
            </div>
          </div>

          {/* Progress bar */}
          <div className="flex-shrink-0 mb-4">
            <div className="flex items-center justify-between mb-1">
              <p className="text-fine-print text-ink-48">Progress to FIRE</p>
              <p className="text-fine-print font-semibold text-ink">{fireResult.progressPct.toFixed(1)}%</p>
            </div>
            <div className="h-1.5 bg-divider rounded-full overflow-hidden">
              <div
                className="h-full bg-apple-blue rounded-full transition-all duration-500"
                style={{ width: `${fireResult.progressPct}%` }}
              />
            </div>
          </div>

          {/* Chart — fills remaining height */}
          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={fireResult.projectionPoints} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-hairline, #e5e5e5)" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: 'var(--color-ink-48, #888)' }}
                  interval={Math.floor(fireResult.projectionPoints.length / 5)}
                />
                <YAxis
                  tickFormatter={(v: number) =>
                    v >= 1_000_000 ? `$${(v / 1_000_000).toFixed(1)}M`
                    : v >= 1_000 ? `$${(v / 1_000).toFixed(0)}k`
                    : `$${v}`
                  }
                  tick={{ fontSize: 10, fill: 'var(--color-ink-48, #888)' }}
                  width={48}
                />
                <Tooltip
                  formatter={(value: number, name: string) => [fmt(value), name === 'netWorth' ? 'Net Worth' : 'FIRE Number']}
                  contentStyle={chartTooltipStyle}
                  labelStyle={chartTooltipLabelStyle}
                />
                <ReferenceLine
                  y={fireResult.fireNumber}
                  stroke="#FF9500"
                  strokeDasharray="6 3"
                  label={{ value: 'FIRE', position: 'insideTopRight', fontSize: 10, fill: '#FF9500' }}
                />
                <Line type="monotone" dataKey="netWorth" stroke="#007AFF" strokeWidth={2} dot={false} name="netWorth" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </AppleCard>
  )
}
