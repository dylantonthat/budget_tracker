import HoldingsCard from '@/components/dashboard/HoldingsCard'
import BurnRateBar from '@/components/dashboard/BurnRateBar'
import MilestoneTracker from '@/components/dashboard/MilestoneTracker'
import NeedsCategoryList from '@/components/dashboard/NeedsCategoryList'
import ProjectionCard from '@/components/dashboard/ProjectionCard'
import ReviewQueueWidget from '@/components/dashboard/ReviewQueueWidget'
import SafeToSpendWidget from '@/components/dashboard/SafeToSpendWidget'
import SavingsTotalsCard from '@/components/dashboard/SavingsTotalsCard'
import AppleCard from '@/components/ui/AppleCard'
import { FadeInView } from '@/components/ui/motion'
import MonthYearPicker from '@/components/transactions/MonthYearPicker'
import { useBootstrap } from '@/hooks/useBootstrap'
import { usePrevMonthSpend } from '@/hooks/usePrevMonthSpend'
import { usePlaidSync } from '@/hooks/usePlaidSync'
import { useSubscriptionBillingDays } from '@/hooks/useSubscriptionBillingDays'
import { useTransactionBounds } from '@/hooks/useTransactionBounds'
import { chartTooltipLabelStyle, chartTooltipStyle } from '@/lib/chartTheme'
import { calcIncome } from '@/lib/income'
import AppleConfirmDialog from '@/components/ui/AppleConfirmDialog'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'

function shiftMonth(year: number, month: number, delta: number) {
  const d = new Date(year, month - 1 + delta, 1)
  return { year: d.getFullYear(), month: d.getMonth() + 1 }
}

export default function Dashboard() {
  const now = new Date()
  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth() + 1

  const [viewDate, setViewDate] = useState({ year: currentYear, month: currentMonth })
  const { year, month } = viewDate

  const transactionBounds = useTransactionBounds()
  const isCurrentMonth = year === currentYear && month === currentMonth

  // Always current month for savings/income/categories/projections
  const {
    income,
    categories,
    currentSavings,
    savingsAccounts,
    transactions: currentTransactions,
    loading: baseLoading,
    hasData: baseHasData,
  } = useBootstrap(currentYear, currentMonth)

  // Selected month for spending data
  const {
    transactions,
    rollovers,
    loading: spendLoading,
    hasData: spendHasData,
  } = useBootstrap(year, month)

  // Show spinner on every month switch; spendLoading extends it for uncached months
  const [showSwitchSpinner, setShowSwitchSpinner] = useState(false)
  const switchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isFirstMount = useRef(true)
  useEffect(() => {
    if (isFirstMount.current) { isFirstMount.current = false; return }
    if (switchTimerRef.current) clearTimeout(switchTimerRef.current)
    setShowSwitchSpinner(true)
    switchTimerRef.current = setTimeout(() => setShowSwitchSpinner(false), 500)
    return () => { if (switchTimerRef.current) clearTimeout(switchTimerRef.current) }
  }, [year, month])
  useEffect(() => {
    if (!spendLoading) setShowSwitchSpinner(false)
  }, [spendLoading])

  const fmt = (n: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n)

  const needsCategories = categories.filter((c) => c.bucket === 'needs')
  const lifestyleCategories = categories.filter((c) => c.bucket === 'lifestyle')
  const financialCategories = categories.filter((c) => c.bucket === 'financial')

  const needsTotal = needsCategories.reduce((s, c) => s + c.monthlyTarget, 0)
  const financialTotal = financialCategories.reduce((s, c) => s + c.monthlyTarget, 0)

  const spentByCategory = (categoryId: string) =>
    transactions
      .flatMap((t) => t.splits)
      .filter((s) => s.categoryId === categoryId)
      .reduce((sum, s) => sum + s.amount, 0)

  const lifestyleSpent = lifestyleCategories.reduce(
    (sum, c) => sum + spentByCategory(c.id),
    0
  )

  const lifestyleBudgetTotal = useMemo(() => {
    return lifestyleCategories.reduce((sum, c) => {
      const prev = rollovers.find(
        (r) =>
          r.categoryId === c.id &&
          r.year === (month === 1 ? year - 1 : year) &&
          r.month === (month === 1 ? 12 : month - 1)
      )
      return sum + c.monthlyTarget + (prev?.rolloverAmount ?? 0)
    }, 0)
  }, [lifestyleCategories, rollovers, year, month])

  const prevYear = month === 1 ? year - 1 : year
  const prevMonth = month === 1 ? 12 : month - 1
  const prevSpendMap = usePrevMonthSpend(prevYear, prevMonth)

  const subscriptionCategories = needsCategories.filter((c) => c.group === 'Subscriptions')
  const billingDayMap = useSubscriptionBillingDays(subscriptionCategories, year, month)

  const { statusLabel, refresh } = usePlaidSync()
  const [confirmSync, setConfirmSync] = useState(false)

  const [lifestyleExpanded, setLifestyleExpanded] = useState(false)
  const [spendingTab, setSpendingTab] = useState<'needs' | 'lifestyle'>('needs')
  const [savingsTab, setSavingsTab] = useState<'balances' | 'emergency'>('balances')

  const derived = income ? calcIncome(income) : null
  const netMonthlyBase = derived?.netMonthlyBase ?? 0

  const donutData = categories
    .map((cat) => ({ name: cat.name, value: spentByCategory(cat.id), color: cat.color }))
    .filter((d) => d.value > 0)
  const donutTotal = donutData.reduce((s, d) => s + d.value, 0)

  const totalSpent = transactions.reduce((s, t) => s + t.totalAmount, 0)
  const monthLabel = new Date(year, month - 1).toLocaleString('default', { month: 'long', year: 'numeric' })

  if (baseLoading && !baseHasData) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] gap-4">
        <div className="w-8 h-8 rounded-full border-2 border-ink/15 border-t-ink/60 animate-spin" />
        <p className="text-caption text-ink-48">Loading your snapshot…</p>
      </div>
    )
  }

  return (
    <div className="w-[90%] mx-auto py-8 md:py-section">
      {/* Header */}
      <FadeInView>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between mb-6 md:mb-8">
          <div>
            <h1 className="font-display text-tagline sm:text-display-md text-ink font-semibold tracking-tight">
              Welcome back, Dylan
            </h1>
            <p className="text-body-apple text-ink-48 mt-1">Your financial snapshot</p>
            {statusLabel && (
              <span className="inline-flex items-center gap-1.5 mt-0.5">
                <span className="text-fine-print text-ink-48">{statusLabel}</span>
                <button
                  onClick={() => setConfirmSync(true)}
                  aria-label="Sync all data"
                  className="text-ink hover:opacity-60 transition-opacity"
                >
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 10 10" fill="none">
                    <path d="M8.5 5a3.5 3.5 0 1 1-.8-2.2M8.5 1.5V3.5H6.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </button>
              </span>
            )}
            <AppleConfirmDialog
              open={confirmSync}
              title="Sync all data now?"
              message="Forces a fresh pull from Plaid for transactions, balances, and holdings."
              confirmLabel="Sync"
              destructive={false}
              onConfirm={() => { setConfirmSync(false); refresh() }}
              onCancel={() => setConfirmSync(false)}
            />
          </div>
          <div className="flex items-center gap-1 self-start sm:self-auto">
            {showSwitchSpinner && (
              <div className="w-4 h-4 rounded-full border-2 border-ink/15 border-t-ink/60 animate-spin mr-2" />
            )}
            <button
              aria-label="Previous month"
              disabled={transactionBounds ? year === transactionBounds.minYear && month === transactionBounds.minMonth : false}
              onClick={() => setViewDate((d) => shiftMonth(d.year, d.month, -1))}
              className="p-1 rounded-md text-ink-48 hover:text-ink hover:bg-surface-pearl transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M10 12L6 8l4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
            <MonthYearPicker
              year={year}
              month={month}
              bounds={transactionBounds}
              label={monthLabel}
              onChange={(y, m) => setViewDate({ year: y, month: m })}
              labelClassName="text-body-apple font-semibold"
            />
            <button
              aria-label="Next month"
              disabled={isCurrentMonth}
              onClick={() => setViewDate((d) => shiftMonth(d.year, d.month, 1))}
              className="p-1 rounded-md text-ink-48 hover:text-ink hover:bg-surface-pearl transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M6 12l4-4-4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
          </div>
        </div>
      </FadeInView>

      {/* Review Queue — only when pending */}

      <FadeInView>
        <div className="mb-6 md:mb-8">
          <ReviewQueueWidget year={currentYear} month={currentMonth} categories={categories} />
        </div>
      </FadeInView>

      {/* Row 1: Safe to Spend + Savings Balances | FIRE Projection */}
      <FadeInView>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6 md:mb-8 items-stretch">
          <div className="flex flex-col gap-5">
            <SafeToSpendWidget
              netMonthlyBase={netMonthlyBase}
              needsTotal={needsTotal}
              financialTotal={financialTotal}
              allSpent={totalSpent}
              loading={spendLoading && !spendHasData}
            />
            <AppleCard glass className="flex-1 flex flex-col">
              <div className="flex items-center justify-between mb-3 flex-shrink-0">
                <p className="text-fine-print text-ink-80 font-semibold uppercase tracking-wide">
                  {savingsTab === 'balances' ? 'Savings Balances' : 'Barclays'}
                </p>
                <div className="flex items-center gap-0.5 bg-ink/8 rounded-full p-0.5">
                  {(['balances', 'emergency'] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => setSavingsTab(t)}
                      className={`px-3 py-0.5 rounded-full text-fine-print font-semibold transition-colors ${
                        savingsTab === t ? 'bg-surface text-ink shadow-sm' : 'text-ink-48 hover:text-ink'
                      }`}
                    >
                      {t === 'balances' ? 'Balances' : 'Emergency'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex-1 flex items-center">
                {savingsTab === 'balances' && (
                  <SavingsTotalsCard snapshot={currentSavings} accounts={savingsAccounts} bare compact />
                )}
                {savingsTab === 'emergency' && (
                  <MilestoneTracker snapshot={currentSavings} needsTotal={needsTotal} loading={baseLoading && !baseHasData} bare />
                )}
              </div>
            </AppleCard>
          </div>
          <ProjectionCard
            snapshot={currentSavings}
            accounts={savingsAccounts}
            income={income}
            categories={categories}
            transactions={currentTransactions}
            year={currentYear}
            currentMonth={currentMonth}
          />
        </div>
      </FadeInView>

      {/* Row 2: Needs+Lifestyle | All Spending | Stocks */}
      <FadeInView>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-6 md:mb-8">
          {/* Needs + Lifestyle (tabbed) */}
          <AppleCard glass>
            <div className="flex items-center justify-between mb-4">
              <p className="text-caption-strong text-ink-80 font-semibold uppercase tracking-wide">
                {spendingTab === 'needs' ? 'Needs' : 'Lifestyle'}
              </p>
              <div className="flex items-center gap-0.5 bg-ink/8 rounded-full p-0.5">
                {(['needs', 'lifestyle'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setSpendingTab(t)}
                    className={`px-3 py-0.5 rounded-full text-fine-print font-semibold transition-colors ${
                      spendingTab === t ? 'bg-surface text-ink shadow-sm' : 'text-ink-48 hover:text-ink'
                    }`}
                  >
                    {t === 'needs' ? 'Needs' : 'Lifestyle'}
                  </button>
                ))}
              </div>
            </div>

            {spendingTab === 'needs' && (
              <>
                <NeedsCategoryList
                  categories={[
                    ...needsCategories.filter(c => c.group === 'Housing').map((c, i) => ({ ...c, sortOrder: 0 + i })),
                    ...financialCategories.map((c, i) => ({ ...c, group: 'Financial', sortOrder: 100 + i })),
                    ...needsCategories.filter(c => c.group === 'Subscriptions').map((c, i) => ({ ...c, sortOrder: 200 + i })),
                    ...needsCategories.filter(c => c.group && c.group !== 'Housing' && c.group !== 'Subscriptions').map((c, i) => ({ ...c, sortOrder: 300 + i })),
                    ...needsCategories.filter(c => !c.group).map((c, i) => ({ ...c, sortOrder: 400 + i })),
                  ]}
                  spentByCategory={spentByCategory}
                  fmt={fmt}
                  loading={spendLoading && !spendHasData}
                  prevSpendMap={prevSpendMap}
                  billingDayMap={billingDayMap}
                />
                <div className="border-t border-hairline mt-4 pt-3 flex justify-between">
                  <span className="text-caption-strong font-semibold text-ink">Total</span>
                  <span className="text-caption-strong font-semibold text-ink">{fmt(needsTotal + financialTotal)}/mo</span>
                </div>
              </>
            )}

            {spendingTab === 'lifestyle' && (
              <>
                <button
                  type="button"
                  onClick={() => setLifestyleExpanded((v) => !v)}
                  className="flex w-full items-center justify-between mb-3 text-left"
                >
                  <span className="flex items-center gap-1.5">
                    <svg aria-hidden="true" width="10" height="10" viewBox="0 0 10 10" fill="none" className={`flex-shrink-0 text-ink-48 transition-transform ${lifestyleExpanded ? 'rotate-90' : ''}`}>
                      <path d="M3 2l4 3-4 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                    <span className="text-caption text-ink-48">Show categories</span>
                  </span>
                  <span className={`text-caption-strong font-semibold${lifestyleSpent < 0 ? ' text-kpi-green-text' : ' text-ink-48'}`}>{fmt(lifestyleSpent)}</span>
                </button>
                <BurnRateBar spent={lifestyleSpent} budget={lifestyleBudgetTotal} loading={spendLoading && !spendHasData} />
                {lifestyleExpanded && (
                  <div className="mt-4 border-t border-hairline pt-4 space-y-3">
                    {lifestyleCategories.map((cat) => {
                      const spent = spentByCategory(cat.id)
                      const effective = cat.monthlyTarget + (rollovers.find(r => r.categoryId === cat.id && r.year === prevYear && r.month === prevMonth)?.rolloverAmount ?? 0)
                      const pct = effective > 0 ? (spent / effective) * 100 : 0
                      return (
                        <div key={cat.id}>
                          <div className="flex justify-between mb-1">
                            <span className="text-caption text-ink flex items-center gap-1.5">
                              {cat.name}{cat.isBuffer && <span className="ml-1 text-fine-print text-ink-48"></span>}
                              {(() => {
                                const prev = prevSpendMap.get(cat.id)
                                if (!prev || prev <= 0 || spent <= 0) return null
                                const pctChange = ((spent - prev) / prev) * 100
                                if (Math.abs(pctChange) < 3) return null
                                const up = pctChange > 0
                                return (
                                  <span className={`text-fine-print ${up ? 'text-status-red' : 'text-kpi-green-text'}`}>
                                    {up ? '+' : ''}{pctChange.toFixed(0)}%
                                  </span>
                                )
                              })()}
                            </span>
                            <span className={`text-caption text-ink-48${spent < 0 ? ' font-bold' : ''}`}>{fmt(spent)} / {fmt(effective)}</span>
                          </div>
                          <div className="h-1.5 bg-divider rounded-pill overflow-hidden">
                            <div
                              className="h-full rounded-pill transition-all"
                              style={{ width: `${Math.min(Math.max(pct, 0), 100)}%`, backgroundColor: pct > 100 ? 'var(--color-status-red, #ff3b30)' : cat.color }}
                            />
                          </div>
                          {pct > 100 && (
                            <p className="text-fine-print text-status-red mt-0.5">
                              Over by {fmt(spent - effective)} — deducts from next month
                            </p>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </>
            )}
          </AppleCard>

          {/* All Spending Donut */}
          <AppleCard>
            <div className="mb-4">
              <div className="flex items-baseline justify-between">
                <h2 className="text-tagline text-ink font-semibold">All Spending</h2>
                <span className="text-tagline font-semibold text-status-red">{fmt(totalSpent)}</span>
              </div>
              <p className="text-fine-print text-ink-48 mt-0.5">All categories this month</p>
            </div>
            {donutData.length === 0 ? (
              <div className="flex items-center justify-center h-48 text-caption text-ink-48">No spending data yet</div>
            ) : (
              <div className="flex flex-col items-center gap-4">
                <div className="w-full max-w-[180px] aspect-square">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={donutData} cx="50%" cy="50%" innerRadius={50} outerRadius={82} dataKey="value" paddingAngle={2}>
                        {donutData.map((entry, idx) => <Cell key={idx} fill={entry.color} />)}
                      </Pie>
                      <Tooltip
                        formatter={(value: number, _name: string, props: { payload?: { name?: string } }) => [`${fmt(value)} (${donutTotal > 0 ? ((value / donutTotal) * 100).toFixed(1) : 0}%)`, props.payload?.name ?? 'Spent']}
                        contentStyle={chartTooltipStyle}
                        labelStyle={chartTooltipLabelStyle}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="w-full space-y-1.5">
                  {donutData.slice(0, 8).map((d) => (
                    <div key={d.name} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: d.color }} />
                        <span className="text-fine-print text-ink">{d.name}</span>
                      </div>
                      <span className="text-fine-print text-ink-48">{fmt(d.value)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </AppleCard>

          {/* Stocks */}
          <HoldingsCard income={income} />
        </div>
      </FadeInView>

    </div>
  )
}
