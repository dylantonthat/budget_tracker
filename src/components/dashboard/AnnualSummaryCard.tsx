import AppleCard from '@/components/ui/AppleCard'
import { useAnnualSummary } from '@/hooks/useAnnualSummary'
import { chartAxisTick, chartTooltipLabelStyle, chartTooltipStyle } from '@/lib/chartTheme'
import type { BudgetCategory } from '@/types'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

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
  year: number
  categories: BudgetCategory[]
  currentMonth: number
}

const fmt = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n)

export default function AnnualSummaryCard({ year, categories, currentMonth }: Props) {
  const { data, loading } = useAnnualSummary(year)

  const chartData = MONTH_LABELS.slice(0, currentMonth).map((label, i) => {
    const month = i + 1
    const row = (bucket: string) => data.find((d) => d.bucket === bucket && d.month === month)?.total ?? 0
    return { month: label, needs: row('needs'), lifestyle: row('lifestyle'), financial: row('financial') }
  })

  const buckets = ['needs', 'lifestyle', 'financial'] as const
  const monthsElapsed = currentMonth

  const ytdByBucket = buckets.map((bucket) => {
    const spent = data.filter((d) => d.bucket === bucket).reduce((s, d) => s + d.total, 0)
    const budgetPerMonth = categories.filter((c) => c.bucket === bucket).reduce((s, c) => s + c.monthlyTarget, 0)
    const ytdBudget = budgetPerMonth * monthsElapsed
    return { bucket, spent, budgetPerMonth, ytdBudget, delta: ytdBudget - spent }
  })

  return (
    <AppleCard>
      <h2 className="text-tagline text-ink font-semibold mb-4">{year} Year to Date</h2>

      {loading ? (
        <div className="h-48 animate-pulse bg-ink/5 rounded-lg" />
      ) : (
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={chartData} barSize={10} barGap={2}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-divider)" vertical={false} />
            <XAxis dataKey="month" tick={chartAxisTick} axisLine={false} tickLine={false} />
            <YAxis tick={chartAxisTick} axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v/1000).toFixed(0)}k`} width={38} />
            <Tooltip
              formatter={(value: number, name: string) => [fmt(value), BUCKET_LABELS[name] ?? name]}
              contentStyle={chartTooltipStyle}
              labelStyle={chartTooltipLabelStyle}
            />
            {buckets.map((bucket) => (
              <Bar key={bucket} dataKey={bucket} fill={BUCKET_COLORS[bucket]} radius={[2, 2, 0, 0]} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      )}

      <div className="mt-5 grid grid-cols-3 gap-3 border-t border-hairline pt-4">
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
    </AppleCard>
  )
}
