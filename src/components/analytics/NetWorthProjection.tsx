import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts'
import { projectNetWorth } from '@/lib/projections'
import { chartAxisTick, chartTooltipLabelStyle, chartTooltipStyle } from '@/lib/chartTheme'
import type { ProjectionParams } from '@/types'

interface Props {
  params: ProjectionParams
}

export default function NetWorthProjection({ params }: Props) {
  const data = projectNetWorth(params)

  const fmt = (n: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      notation: 'compact',
      maximumFractionDigits: 0,
    }).format(n)

  const maxVal = Math.max(...data.map((d) => d.optimistic))

  return (
    <div>
      <div className="h-[240px] sm:h-[320px]">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 16, left: 8, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
          <XAxis
            dataKey="label"
            tick={chartAxisTick}
            tickLine={false}
            axisLine={false}
            interval={Math.floor(params.months / 6)}
          />
          <YAxis
            tickFormatter={fmt}
            tick={chartAxisTick}
            tickLine={false}
            axisLine={false}
            domain={[0, maxVal * 1.1]}
          />
          <Tooltip
            formatter={(value: number, name: string) => [
              fmt(value),
              name === 'conservative' ? 'Conservative (Cash + Brokerage)' : 'Optimistic (+ RSU Growth)',
            ]}
            contentStyle={chartTooltipStyle}
            labelStyle={chartTooltipLabelStyle}
            cursor={{ stroke: '#f0f0f0', strokeWidth: 1 }}
          />
          <Legend
            formatter={(value) =>
              value === 'conservative' ? 'Conservative' : 'Optimistic (+ RSU)'
            }
            wrapperStyle={{ fontSize: 12, color: '#1d1d1f', paddingTop: 8 }}
            iconType="plainline"
          />
          <ReferenceLine y={0} stroke="#f0f0f0" />
          <Line
            type="monotone"
            dataKey="conservative"
            stroke="#0066cc"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, fill: '#0066cc', stroke: '#ffffff', strokeWidth: 2 }}
          />
          <Line
            type="monotone"
            dataKey="optimistic"
            stroke="#34c759"
            strokeWidth={2}
            strokeDasharray="6 3"
            dot={false}
            activeDot={{ r: 4, fill: '#34c759', stroke: '#ffffff', strokeWidth: 2 }}
          />
        </LineChart>
      </ResponsiveContainer>
      </div>
      <div className="flex flex-col sm:flex-row flex-wrap gap-3 sm:gap-6 mt-2">
        <div className="flex items-center gap-2">
          <div className="w-4 h-0.5 bg-apple-blue" />
          <p className="text-fine-print text-ink-48">Conservative — Cash + Brokerage compounded monthly</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-0.5 bg-status-green" style={{ borderTop: '2px dashed #34c759', background: 'none' }} />
          <p className="text-fine-print text-ink-48">Optimistic — includes RSU at {(params.rsuGrowthRate * 100).toFixed(0)}% annual growth</p>
        </div>
      </div>
    </div>
  )
}
