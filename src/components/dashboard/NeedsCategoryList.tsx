import { useState } from 'react'
import { groupCategories, groupSubtotal, isAmountOnlyCategory } from '@/lib/categoryGroups'
import type { BudgetCategory } from '@/types'

interface Props {
  categories: BudgetCategory[]
  spentByCategory: (categoryId: string) => number
  fmt: (n: number) => string
  loading?: boolean
  prevSpendMap?: Map<string, number>
  billingDayMap?: Map<string, number>
}

function MoMBadge({ categoryId, spent, prevSpendMap }: { categoryId: string; spent: number; prevSpendMap?: Map<string, number> }) {
  if (!prevSpendMap) return null
  const prev = prevSpendMap.get(categoryId)
  if (!prev || prev <= 0 || spent <= 0) return null
  const pctChange = ((spent - prev) / prev) * 100
  if (Math.abs(pctChange) < 3) return null
  const up = pctChange > 0
  return (
    <span className={`text-fine-print ml-1 ${up ? 'text-status-red' : 'text-kpi-green-text'}`}>
      {up ? '+' : ''}{pctChange.toFixed(0)}%
    </span>
  )
}

function ordinal(day: number) {
  const s = day === 1 ? 'st' : day === 2 ? 'nd' : day === 3 ? 'rd' : 'th'
  return `${day}${s}`
}

function BudgetRow({
  cat,
  spent,
  fmt,
  amountOnly = false,
  prevSpendMap,
  billingDay,
}: {
  cat: BudgetCategory
  spent: number
  fmt: (n: number) => string
  amountOnly?: boolean
  prevSpendMap?: Map<string, number>
  billingDay?: number
}) {
  const label = billingDay !== undefined ? `${cat.name} (${ordinal(billingDay)})` : cat.name

  if (amountOnly) {
    return (
      <div className="flex justify-between items-start">
        <span className="text-caption text-ink">{label}</span>
        <span className="text-caption text-ink-48">{fmt(cat.monthlyTarget)}</span>
      </div>
    )
  }

  const pct = cat.monthlyTarget > 0 ? (spent / cat.monthlyTarget) * 100 : 0

  return (
    <div>
      <div className="flex justify-between items-start mb-1">
        <span className="text-caption text-ink flex items-center">
          {label}
          <MoMBadge categoryId={cat.id} spent={spent} prevSpendMap={prevSpendMap} />
        </span>
        <span className={`text-caption text-ink-48${spent < 0 ? ' font-bold' : ''}`}>
          {fmt(spent)} / {fmt(cat.monthlyTarget)}
        </span>
      </div>
      <div className="h-1.5 bg-divider rounded-pill overflow-hidden">
        <div
          className="h-full rounded-pill transition-all"
          style={{ width: `${Math.min(Math.max(pct, 0), 100)}%`, backgroundColor: cat.color }}
        />
      </div>
    </div>
  )
}

export default function NeedsCategoryList({ categories, spentByCategory, fmt, loading = false, prevSpendMap, billingDayMap }: Props) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})

  const isOpen = (groupName: string) => expanded[groupName] ?? false

  const toggle = (groupName: string) => {
    setExpanded((prev) => ({ ...prev, [groupName]: !(prev[groupName] ?? false) }))
  }

  if (loading) {
    return (
      <div className="space-y-3">
        {[80, 60, 72, 50].map((w, i) => (
          <div key={i} className="space-y-1.5">
            <div className="flex justify-between">
              <div className={`animate-pulse bg-ink/8 rounded-md h-3`} style={{ width: `${w}%` }} />
              <div className="animate-pulse bg-ink/8 rounded-md h-3 w-16" />
            </div>
            <div className="animate-pulse bg-ink/8 rounded-pill h-1.5" />
          </div>
        ))}
      </div>
    )
  }

  if (categories.length === 0) {
    return <p className="text-caption text-ink-48">No needs categories configured.</p>
  }

  return (
    <div className="space-y-3">
      {groupCategories(categories).map((item) => {
        if (item.type === 'group') {
          const open = isOpen(item.name)
          const amountOnly = item.categories.every(isAmountOnlyCategory)

          return (
            <div key={item.name}>
              <button
                type="button"
                onClick={() => toggle(item.name)}
                className="flex w-full items-center justify-between mb-2 text-left"
              >
                <span className="flex items-center gap-1.5">
                  <svg aria-hidden="true" width="10" height="10" viewBox="0 0 10 10" fill="none" className={`flex-shrink-0 text-ink-48 transition-transform ${open ? 'rotate-90' : ''}`}>
                    <path d="M3 2l4 3-4 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                  <span className="text-caption-strong text-ink-80 font-semibold">{item.name}</span>
                </span>
                <span className="text-caption text-ink-48">{fmt(groupSubtotal(item.categories))}</span>
              </button>
              {open && (
                <div className={`pl-3 border-l border-hairline ml-1 ${amountOnly ? 'space-y-2' : 'space-y-3'}`}>
                  {item.categories.map((cat) => (
                    <BudgetRow
                      key={cat.id}
                      cat={cat}
                      spent={spentByCategory(cat.id)}
                      fmt={fmt}
                      amountOnly={amountOnly}
                      prevSpendMap={prevSpendMap}
                      billingDay={billingDayMap?.get(cat.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          )
        }

        const cat = item.category
        return (
          <BudgetRow
            key={cat.id}
            cat={cat}
            spent={spentByCategory(cat.id)}
            fmt={fmt}
            amountOnly={isAmountOnlyCategory(cat)}
            prevSpendMap={prevSpendMap}
            billingDay={billingDayMap?.get(cat.id)}
          />
        )
      })}
    </div>
  )
}
