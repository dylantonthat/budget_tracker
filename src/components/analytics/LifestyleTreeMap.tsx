import { Treemap, ResponsiveContainer, Tooltip } from 'recharts'
import { chartTooltipLabelStyle, chartTooltipStyle } from '@/lib/chartTheme'
import type { BudgetCategory, Transaction } from '@/types'

interface Props {
  categories: BudgetCategory[]
  transactions: Transaction[]
}

interface TreeNode {
  name: string
  size: number
  fill: string
}

export default function LifestyleTreeMap({ categories, transactions }: Props) {
  const lifestyleCats = categories.filter((c) => c.bucket === 'lifestyle')

  const data: TreeNode[] = lifestyleCats
    .map((cat) => {
      const spent = transactions
        .filter((t) => t.reviewed)
        .flatMap((t) => t.splits)
        .filter((s) => s.categoryId === cat.id)
        .reduce((sum, s) => sum + s.amount, 0)
      return { name: cat.name, size: spent, fill: cat.color }
    })
    .filter((d) => d.size > 0)
    .sort((a, b) => b.size - a.size)

  const fmt = (n: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n)

  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-caption text-ink-48">
        No lifestyle spending recorded this month
      </div>
    )
  }

  return (
    <ResponsiveContainer width="100%" height={280}>
      <Treemap
        data={data}
        dataKey="size"
        nameKey="name"
        content={<CustomContent fmt={fmt} />}
      >
        <Tooltip
          formatter={(value: number) => [fmt(value), 'Spent']}
          contentStyle={chartTooltipStyle}
          labelStyle={chartTooltipLabelStyle}
          cursor={false}
        />
      </Treemap>
    </ResponsiveContainer>
  )
}

function CustomContent(props: {
  x?: number
  y?: number
  width?: number
  height?: number
  name?: string
  size?: number
  fill?: string
  fmt: (n: number) => string
}) {
  const { x = 0, y = 0, width = 0, height = 0, name, size, fill, fmt } = props
  if (width < 40 || height < 30) return null
  return (
    <g>
      <rect
        x={x + 2}
        y={y + 2}
        width={width - 4}
        height={height - 4}
        rx={12}
        fill={fill ?? '#0066cc'}
        fillOpacity={0.85}
      />
      {width > 60 && height > 40 && (
        <>
          <text
            x={x + width / 2}
            y={y + height / 2 - 8}
            textAnchor="middle"
            fill="#ffffff"
            fontSize={13}
            fontWeight={600}
            fontFamily="inherit"
          >
            {name}
          </text>
          <text
            x={x + width / 2}
            y={y + height / 2 + 10}
            textAnchor="middle"
            fill="rgba(255,255,255,0.8)"
            fontSize={12}
            fontFamily="inherit"
          >
            {size !== undefined ? fmt(size) : ''}
          </text>
        </>
      )}
    </g>
  )
}
