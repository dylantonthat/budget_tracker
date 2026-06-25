import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import AppleButton from '@/components/ui/AppleButton'
import AppleConfirmDialog from '@/components/ui/AppleConfirmDialog'
import { FadeInView } from '@/components/ui/motion'
import { useTransactions } from '@/hooks/useTransactions'
import { useTransactionsRange } from '@/hooks/useTransactionsRange'
import type { MonthSpec } from '@/hooks/useTransactionsRange'
import { useCategories } from '@/hooks/useCategories'
import { usePlaidSync } from '@/hooks/usePlaidSync'
import SpendingSummary from '@/components/transactions/SpendingSummary'
import BankTransactionSections from '@/components/transactions/BankTransactionSections'
import ReviewQueue from '@/components/transactions/ReviewQueue'
import type { TransactionSplit } from '@/types'
import { matchRefunds } from '@/lib/refundMatcher'
import MonthYearPicker from '@/components/transactions/MonthYearPicker'
import { useTransactionBounds } from '@/hooks/useTransactionBounds'

function shiftMonth(year: number, month: number, delta: number) {
  const d = new Date(year, month - 1 + delta, 1)
  return { year: d.getFullYear(), month: d.getMonth() + 1 }
}

function monthsBetween(start: MonthSpec, end: MonthSpec): MonthSpec[] {
  const result: MonthSpec[] = []
  let cur = { ...start }
  while (cur.year < end.year || (cur.year === end.year && cur.month <= end.month)) {
    result.push({ ...cur })
    const next = shiftMonth(cur.year, cur.month, 1)
    cur = next
  }
  return result
}

export default function Transactions() {
  const now = new Date()
  const [viewDate, setViewDate] = useState({
    year: now.getFullYear(),
    month: now.getMonth() + 1,
  })
  const [rangeEnd, setRangeEnd] = useState<{ year: number; month: number } | null>(null)
  const [reviewOpen, setReviewOpen] = useState(true)
  const [deletedOpen, setDeletedOpen] = useState(false)
  const [selectedBucket, setSelectedBucket] = useState<'needs' | 'lifestyle' | null>(null)
  const [selectedTag, setSelectedTag] = useState<string | null>(null)
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  const [selectedBank, setSelectedBank] = useState<string | null>(null)
  const [conflictPrompt, setConflictPrompt] = useState<{
    merchant: string
    categoryId: string
    newCategoryName: string
    count: number
  } | null>(null)

  const { year, month } = viewDate
  const isRangeMode = rangeEnd !== null

  const rangeMonths = useMemo<MonthSpec[]>(() => {
    if (!rangeEnd) return []
    return monthsBetween({ year, month }, rangeEnd)
  }, [year, month, rangeEnd])

  const transactionBounds = useTransactionBounds()
  const { transactions, loading, remove, update, refetch } = useTransactions(year, month)
  const { transactions: rangeTransactions, loading: rangeLoading, refetch: refetchRange } = useTransactionsRange(rangeMonths)

  const displayTransactions = isRangeMode ? rangeTransactions : transactions
  const displayLoading = isRangeMode ? rangeLoading : loading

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
    if (!loading) setShowSwitchSpinner(false)
  }, [loading])
  const { transactions: unreviewed, update: updateUnreviewed, refetch: refetchUnreviewed } = useTransactions(year, month, false)
  const { transactions: deleted, restore, refetch: refetchDeleted } = useTransactions(year, month, undefined, true)
  const { categories } = useCategories()
  const { statusLabel, refresh } = usePlaidSync(refetch)
  const [confirmSync, setConfirmSync] = useState(false)

  const monthLabel = new Date(year, month - 1).toLocaleString('default', {
    month: 'long',
    year: 'numeric',
  })

  const isCurrentMonth =
    year === now.getFullYear() && month === now.getMonth() + 1

  const refundMatches = matchRefunds(displayTransactions)
  const expenseTransactions = displayTransactions

  const categoryMap = new Map(categories.map((c) => [c.id, c]))

  const allTags = [...new Set(expenseTransactions.flatMap((t) => t.tags ?? []))].sort()
  const tagFiltered = selectedTag
    ? expenseTransactions.filter((t) => t.tags?.includes(selectedTag))
    : expenseTransactions

  const bucketCategoryIds = selectedBucket
    ? new Set(categories.filter((c) => c.bucket === selectedBucket).map((c) => c.id))
    : null
  const bucketFiltered = bucketCategoryIds
    ? tagFiltered.filter((t) => t.splits.some((s) => bucketCategoryIds.has(s.categoryId)))
    : tagFiltered

  const allCategoryIds = [...new Set(bucketFiltered.flatMap((t) => t.splits.map((s) => s.categoryId)))]
  const availableCategories = allCategoryIds
    .map((id) => categoryMap.get(id))
    .filter((c): c is NonNullable<typeof c> => c !== undefined && !c.isBuffer && (!selectedBucket || c.bucket === selectedBucket))
    .sort((a, b) => a.name.localeCompare(b.name))

  const typeFiltered = selectedCategory
    ? bucketFiltered.filter((t) => t.splits.some((s) => s.categoryId === selectedCategory))
    : bucketFiltered

  const bankFiltered = selectedBank
    ? typeFiltered.filter((t) => (t.plaidInstitution ?? 'Other') === selectedBank)
    : typeFiltered

  const handleBucketChange = (bucket: 'needs' | 'lifestyle' | null) => {
    setSelectedBucket(bucket)
    setSelectedCategory(null)
  }

  const handleApprove = async (id: string, splits: TransactionSplit[]) => {
    const result = await updateUnreviewed(id, { splits, reviewed: true } as Parameters<typeof updateUnreviewed>[1])
    await Promise.all([refetch(), refetchUnreviewed()])
    const meta = result?._meta
    if (meta && meta.conflicting.length > 0) {
      const newCategoryName = categories.find((c) => c.id === splits[0].categoryId)?.name ?? 'selected category'
      setConflictPrompt({
        merchant: result!.merchant,
        categoryId: splits[0].categoryId,
        newCategoryName,
        count: meta.conflicting.length,
      })
    }
  }

  const handleConflictYes = async () => {
    if (!conflictPrompt) return
    await fetch('/api/transactions?bulk=recategorize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ merchantString: conflictPrompt.merchant, categoryId: conflictPrompt.categoryId }),
    })
    setConflictPrompt(null)
    await Promise.all([refetch(), refetchUnreviewed()])
  }

  const handleDismiss = async (id: string) => {
    await updateUnreviewed(id, { reviewed: true } as Parameters<typeof updateUnreviewed>[1])
    await Promise.all([refetch(), refetchUnreviewed()])
  }

  const handleDelete = async (id: string) => {
    await remove(id)
    refetchDeleted()
    if (isRangeMode) await refetchRange()
  }

  const handleUpdate = async (id: string, data: Parameters<typeof update>[1]) => {
    const result = await update(id, data)
    if (isRangeMode) await refetchRange()
    return result
  }

  const handleRestore = async (id: string) => {
    await restore(id)
    await Promise.all([refetch(), refetchDeleted()])
  }

  return (
    <div className="max-w-content mx-auto px-4 sm:px-6 py-8 md:py-section">
      <FadeInView>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between mb-6 md:mb-10">
          <div>
            <h1 className="font-display text-tagline sm:text-display-md text-ink font-semibold tracking-tight">
              Transactions
            </h1>
            <div className="mt-1">
              <p className="text-body-apple text-ink-48">
                All your spending in one place
              </p>
              {statusLabel && (
                <span className="inline-flex items-center gap-1.5 mt-0.5">
                  <span className="text-fine-print text-ink-48">{statusLabel}</span>
                  <button
                    onClick={() => setConfirmSync(true)}
                    aria-label="Sync transactions"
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
                title="Sync transactions now?"
                message="Forces a fresh pull from Plaid for this month's transactions. Use this if you're missing recent charges or payments."
                confirmLabel="Sync"
                destructive={false}
                onConfirm={() => { setConfirmSync(false); refresh() }}
                onCancel={() => setConfirmSync(false)}
              />
            </div>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto">
            {!isRangeMode && showSwitchSpinner && (
              <div className="w-4 h-4 rounded-full border-2 border-ink/15 border-t-ink/60 animate-spin" />
            )}
            {isRangeMode ? (
              <>
                <MonthYearPicker
                  year={year}
                  month={month}
                  bounds={transactionBounds}
                  label={new Date(year, month - 1).toLocaleString('default', { month: 'short', year: 'numeric' })}
                  labelClassName="text-caption-strong"
                  onChange={(y, m) => {
                    setViewDate({ year: y, month: m })
                    if (rangeEnd && (y > rangeEnd.year || (y === rangeEnd.year && m > rangeEnd.month))) {
                      setRangeEnd({ year: y, month: m })
                    }
                  }}
                />
                <span className="text-ink-48 text-sm select-none">→</span>
                <MonthYearPicker
                  year={rangeEnd!.year}
                  month={rangeEnd!.month}
                  bounds={transactionBounds ? { ...transactionBounds, minYear: year, minMonth: month } : null}
                  label={new Date(rangeEnd!.year, rangeEnd!.month - 1).toLocaleString('default', { month: 'short', year: 'numeric' })}
                  labelClassName="text-caption-strong"
                  onChange={(y, m) => setRangeEnd({ year: y, month: m })}
                />
                <button
                  onClick={() => setRangeEnd(null)}
                  className="flex items-center justify-center w-7 h-7 rounded-md text-ink-48 hover:text-ink hover:bg-surface-pearl transition-colors text-sm"
                  aria-label="Clear range"
                >
                  ✕
                </button>
              </>
            ) : (
              <>
                <AppleButton
                  variant="ghost"
                  size="sm"
                  aria-label="Previous month"
                  disabled={
                    transactionBounds
                      ? year === transactionBounds.minYear && month === transactionBounds.minMonth
                      : false
                  }
                  onClick={() => setViewDate((d) => shiftMonth(d.year, d.month, -1))}
                >
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path d="M10 12L6 8l4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </AppleButton>
                <MonthYearPicker
                  year={year}
                  month={month}
                  bounds={transactionBounds}
                  label={monthLabel}
                  onChange={(y, m) => setViewDate({ year: y, month: m })}
                />
                <AppleButton
                  variant="ghost"
                  size="sm"
                  disabled={isCurrentMonth}
                  aria-label="Next month"
                  onClick={() => setViewDate((d) => shiftMonth(d.year, d.month, 1))}
                >
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path d="M6 12l4-4-4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </AppleButton>
                <button
                  onClick={() => setRangeEnd({ year, month })}
                  className="flex items-center gap-1 px-2 py-1 rounded-md text-ink-48 hover:text-ink hover:bg-surface-pearl transition-colors text-caption"
                  title="Compare multiple months"
                >
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <rect x="1.5" y="3.5" width="13" height="11" rx="1.5" stroke="currentColor" strokeWidth="1.2"/>
                    <path d="M5 1.5V4M11 1.5V4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
                    <path d="M4 8h4M4 11h8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
                  </svg>
                  Range
                </button>
              </>
            )}
          </div>
        </div>
      </FadeInView>

      {/* Review queue — shown when Plaid imports need category confirmation */}
      {unreviewed.length > 0 && (
        <FadeInView>
          <div className="mb-8">
            <button
              className="flex items-center gap-2 mb-3"
              onClick={() => setReviewOpen((v) => !v)}
            >
              <span
                className="text-ink-48 text-sm transition-transform duration-150"
                style={{ display: 'inline-block', transform: reviewOpen ? 'rotate(90deg)' : 'rotate(0deg)' }}
              >
                ›
              </span>
              <h2 className="text-tagline text-ink font-semibold">Review Queue</h2>
              <span className="text-caption bg-status-red/10 text-status-red px-2 py-0.5 rounded-full font-semibold">
                {unreviewed.length}
              </span>
            </button>

            {reviewOpen && (
              <ReviewQueue
                pending={unreviewed}
                categories={categories}
                onApprove={handleApprove}
                onDismiss={handleDismiss}
                conflictPrompt={conflictPrompt}
                onConflictYes={handleConflictYes}
                onConflictNo={() => setConflictPrompt(null)}
              />
            )}
          </div>
        </FadeInView>
      )}

      {/* Bucket + tag filters */}
      {!displayLoading && expenseTransactions.length > 0 && (
        <FadeInView>
          <div className="flex items-center gap-2 flex-wrap mb-6">
            {/* Needs / Lifestyle bucket pills */}
            {(['needs', 'lifestyle'] as const).map((bucket) => {
              const COLORS = { needs: '#0a84ff', lifestyle: '#ff9f0a' }
              const bucketTotal = expenseTransactions
                .flatMap((t) => t.splits)
                .filter((s) => categoryMap.get(s.categoryId)?.bucket === bucket)
                .reduce((sum, s) => sum + s.amount, 0)
              return (
                <button
                  key={bucket}
                  onClick={() => handleBucketChange(selectedBucket === bucket ? null : bucket)}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-caption font-semibold transition-colors ${
                    selectedBucket === bucket
                      ? 'bg-ink text-white dark:bg-white dark:text-surface-tile-1'
                      : 'bg-divider text-ink-48 hover:text-ink'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full flex-shrink-0"
                    style={{ backgroundColor: selectedBucket === bucket ? 'currentColor' : COLORS[bucket] }}
                  />
                  <span className="capitalize">{bucket}</span>
                  {bucketTotal !== 0 && (
                    <span className={`text-fine-print font-semibold ${selectedBucket === bucket ? 'opacity-80' : bucketTotal < 0 ? 'text-kpi-green-text' : 'text-status-red'}`}>
                      · {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(bucketTotal)}
                    </span>
                  )}
                </button>
              )
            })}

            {/* Divider between bucket and tag pills */}
            {allTags.length > 0 && (
              <span className="w-px h-4 bg-divider mx-1" aria-hidden />
            )}

            {/* Tag filter chips */}
            {allTags.map((tag) => (
              <button
                key={tag}
                onClick={() => setSelectedTag(selectedTag === tag ? null : tag)}
                className={`px-3 py-1 rounded-full text-caption font-semibold transition-colors ${
                  selectedTag === tag
                    ? 'bg-ink text-white dark:bg-white dark:text-surface-tile-1'
                    : 'bg-divider text-ink-48 hover:text-ink'
                }`}
              >
                {tag}
              </button>
            ))}

            {(selectedBucket || selectedTag) && (
              <button
                onClick={() => { handleBucketChange(null); setSelectedTag(null) }}
                className="text-caption text-apple-blue hover:underline ml-1"
              >
                Clear
              </button>
            )}
          </div>
        </FadeInView>
      )}

      <FadeInView>
        <SpendingSummary
          transactions={bankFiltered}
          categories={categories}
          loading={displayLoading}
          label={selectedBank ?? undefined}
          monthCount={isRangeMode ? rangeMonths.length : 1}
        />
      </FadeInView>

      <FadeInView>
        <BankTransactionSections
          transactions={typeFiltered}
          categories={categories}
          loading={displayLoading}
          onDelete={handleDelete}
          onUpdate={handleUpdate}
          refundMatches={refundMatches}
          availableCategories={availableCategories}
          selectedCategory={selectedCategory}
          onCategoryChange={setSelectedCategory}
          selectedBank={selectedBank}
          onBankChange={setSelectedBank}
        />
      </FadeInView>

      {!displayLoading && displayTransactions.length === 0 && (
        <p className="text-fine-print text-ink-48 text-center mt-4">
          Need to add a bank?{' '}
          <Link to="/settings" className="text-apple-blue hover:underline">
            Settings → Connected Banks
          </Link>
        </p>
      )}

      {deleted.length > 0 && (
        <FadeInView>
          <div className="mt-10">
            <button
              className="flex items-center gap-2 mb-3"
              onClick={() => setDeletedOpen((v) => !v)}
            >
              <span
                className="text-ink-48 text-sm transition-transform duration-150"
                style={{ display: 'inline-block', transform: deletedOpen ? 'rotate(90deg)' : 'rotate(0deg)' }}
              >
                ›
              </span>
              <h2 className="text-tagline text-ink-48 font-semibold">Deleted</h2>
              <span className="text-caption bg-divider text-ink-48 px-2 py-0.5 rounded-full font-semibold">
                {deleted.length}
              </span>
            </button>

            {deletedOpen && (
              <div className="flex flex-col gap-2">
                {deleted.map((tx) => {
                  const fmt = (n: number) =>
                    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Math.abs(n))
                  const dateStr = new Date(tx.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                  const category = tx.splits[0]?.category?.name ?? ''
                  const daysLeft = tx.deletedAt
                    ? Math.max(0, 7 - Math.floor((Date.now() - new Date(tx.deletedAt).getTime()) / (1000 * 60 * 60 * 24)))
                    : 7
                  return (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between px-4 py-3 rounded-xl bg-surface-tile-1 border border-divider opacity-60"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-fine-print text-ink-48 shrink-0">{dateStr}</span>
                        <div className="min-w-0">
                          <p className="text-body-apple text-ink font-medium truncate">{tx.merchant}</p>
                          <p className="text-fine-print text-ink-48">
                            {category && `${category} · `}Deleted in {daysLeft}d
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 ml-4">
                        <span className={`text-body-apple font-semibold ${tx.totalAmount < 0 ? 'text-kpi-green-text' : 'text-ink'}`}>
                          {tx.totalAmount < 0 ? '-' : ''}{fmt(tx.totalAmount)}
                        </span>
                        <button
                          onClick={() => handleRestore(tx.id)}
                          className="text-caption text-apple-blue hover:underline"
                        >
                          Restore
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </FadeInView>
      )}
    </div>
  )
}
