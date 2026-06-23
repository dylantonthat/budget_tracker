import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import AppleCard from '@/components/ui/AppleCard'
import AppleButton from '@/components/ui/AppleButton'
import AppleConfirmDialog from '@/components/ui/AppleConfirmDialog'
import InstitutionLogo from '@/components/ui/InstitutionLogo'
import type { Transaction, BudgetCategory, PlaidItem } from '@/types'

interface Props {
  transactions: Transaction[]
  categories: BudgetCategory[]
  loading: boolean
  onDelete?: (id: string) => void
  onUpdate?: (id: string, data: Partial<Transaction> & { splits?: Array<{ categoryId: string; amount: number }> }) => Promise<unknown>
  refundMatches?: Map<string, Transaction>
  availableCategories: BudgetCategory[]
  selectedCategory: string | null
  onCategoryChange: (id: string | null) => void
  selectedBank: string | null
  onBankChange: (bank: string | null) => void
}

const fmt = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Math.abs(n))

const amountColor = (n: number) => (n < 0 ? 'text-kpi-green-text' : 'text-status-red')

export default function BankTransactionSections({
  transactions,
  categories,
  loading,
  onDelete,
  onUpdate,
  refundMatches,
  availableCategories,
  selectedCategory,
  onCategoryChange,
  selectedBank,
  onBankChange,
}: Props) {
  const [items, setItems] = useState<PlaidItem[]>([])
  const [itemsLoading, setItemsLoading] = useState(true)

  useEffect(() => {
    fetch('/api/plaid/manage')
      .then((r) => (r.ok ? r.json() : []))
      .then((data: PlaidItem[]) => {
        setItems(data.filter((i) => i.product === 'transactions'))
      })
      .finally(() => setItemsLoading(false))
  }, [])

  const categoryMap = new Map(categories.map((c) => [c.id, c]))

  const byInstitution = transactions.reduce<Record<string, Transaction[]>>((acc, tx) => {
    const key = tx.plaidInstitution ?? 'Other'
    if (!acc[key]) acc[key] = []
    acc[key].push(tx)
    return acc
  }, {})

  // Sort institutions by monthly spend descending
  const connectedInstitutions = items.map((i) => i.institution)
  const sortedInstitutions = [
    ...connectedInstitutions.filter((k) => !byInstitution[k]),
    ...Object.keys(byInstitution).filter((k) => !connectedInstitutions.includes(k)),
  ]
    .map((k) => ({ institution: k, total: 0 }))
    .concat(
      Object.entries(byInstitution).map(([k, txs]) => ({
        institution: k,
        total: txs.filter((t) => t.totalAmount > 0).reduce((s, t) => s + t.totalAmount, 0),
      }))
    )
    .filter((v, i, arr) => arr.findIndex((x) => x.institution === v.institution) === i)
    .sort((a, b) => b.total - a.total)

  if (loading || itemsLoading) {
    return (
      <AppleCard>
        <p className="text-caption text-ink-48 text-center py-8">Loading transactions…</p>
      </AppleCard>
    )
  }

  if (items.length === 0) {
    return (
      <AppleCard>
        <p className="text-caption text-ink-48 text-center py-8">
          Connect your banks in{' '}
          <Link to="/settings" className="text-apple-blue hover:underline">
            Settings
          </Link>{' '}
          to see spending here.
        </p>
      </AppleCard>
    )
  }

  const filteredTxs = selectedBank ? (byInstitution[selectedBank] ?? []) : transactions

  return (
    <div className="space-y-4">
      {/* Category filter chips */}
      {availableCategories.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => onCategoryChange(null)}
            className={`px-3 py-1.5 rounded-full text-caption font-semibold transition-colors ${
              selectedCategory === null
                ? 'bg-ink text-white dark:bg-white dark:text-surface-tile-1'
                : 'bg-divider text-ink-48 hover:text-ink'
            }`}
          >
            All
          </button>
          {availableCategories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => onCategoryChange(selectedCategory === cat.id ? null : cat.id)}
              className={`px-3 py-1.5 rounded-full text-caption font-semibold transition-colors ${
                selectedCategory === cat.id
                  ? 'bg-ink text-white dark:bg-white dark:text-surface-tile-1'
                  : 'bg-divider text-ink-48 hover:text-ink'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      )}

      {/* Single card with bank tabs */}
      <AppleCard>
        {/* Bank tab pills — only when multiple institutions */}
        {sortedInstitutions.length > 1 && (
          <div className="flex items-center gap-2 flex-wrap mb-5">
            <button
              onClick={() => onBankChange(null)}
              className={`px-3 py-1.5 rounded-full text-caption font-semibold transition-colors ${
                selectedBank === null
                  ? 'bg-ink text-white dark:bg-white dark:text-surface-tile-1'
                  : 'bg-divider text-ink-48 hover:text-ink'
              }`}
            >
              All
            </button>
            {sortedInstitutions.map(({ institution, total }) => (
              <button
                key={institution}
                onClick={() => onBankChange(selectedBank === institution ? null : institution)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-caption font-semibold transition-colors ${
                  selectedBank === institution
                    ? 'bg-ink text-white dark:bg-white dark:text-surface-tile-1'
                    : 'bg-divider text-ink-48 hover:text-ink'
                }`}
              >
                <InstitutionLogo institution={institution} size="sm" />
                {institution}
                {total > 0 && <span className="opacity-70">· {fmt(total)}</span>}
              </button>
            ))}
          </div>
        )}

        {/* Transaction content */}
        {selectedBank ? (
          // Single bank view
          <>
            <div className="flex items-center gap-3 mb-4">
              <InstitutionLogo institution={selectedBank} size="md" />
              <div>
                <h3 className="text-tagline text-ink font-semibold">{selectedBank}</h3>
                <p className="text-fine-print text-ink-48">
                  {fmt(filteredTxs.filter((t) => t.totalAmount > 0).reduce((s, t) => s + t.totalAmount, 0))} this month
                </p>
              </div>
            </div>
            {filteredTxs.length === 0 ? (
              <p className="text-caption text-ink-48 py-2">No spending this month</p>
            ) : (
              <div className="overflow-y-auto max-h-[565px] scrollbar-apple divide-y divide-hairline">
                {filteredTxs.map((tx) => (
                  <TransactionRow
                    key={tx.id}
                    tx={tx}
                    categories={categories}
                    categoryMap={categoryMap}
                    onDelete={onDelete}
                    onUpdate={onUpdate}
                    refund={refundMatches?.get(tx.id)}
                  />
                ))}
              </div>
            )}
          </>
        ) : (
          // All banks view — grouped by institution, sorted by spend
          <div className="overflow-y-auto max-h-[565px] scrollbar-apple divide-y divide-hairline">
            {sortedInstitutions.map(({ institution, total }, idx) => {
              const bankTxs = byInstitution[institution] ?? []
              return (
                <div key={institution} className={idx > 0 ? 'pt-6' : ''}>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2.5">
                      <InstitutionLogo institution={institution} size="md" />
                      <h3 className="text-tagline text-ink font-semibold">{institution}</h3>
                    </div>
                    {total > 0 && <p className="text-caption text-ink-48">{fmt(total)}</p>}
                  </div>
                  {bankTxs.length === 0 ? (
                    <p className="text-caption text-ink-48 py-2 mb-2">No spending this month</p>
                  ) : (
                    <div className="divide-y divide-hairline mb-2">
                      {bankTxs.map((tx) => (
                        <TransactionRow
                          key={tx.id}
                          tx={tx}
                          categories={categories}
                          categoryMap={categoryMap}
                          onDelete={onDelete}
                          onUpdate={onUpdate}
                          refund={refundMatches?.get(tx.id)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </AppleCard>
    </div>
  )
}

interface SplitRow {
  categoryId: string
  amount: number
}

function TransactionRow({
  tx,
  categories,
  categoryMap,
  onDelete,
  onUpdate,
  refund,
}: {
  tx: Transaction
  categories: BudgetCategory[]
  categoryMap: Map<string, BudgetCategory>
  onDelete?: (id: string) => void
  onUpdate?: (id: string, data: Partial<Transaction> & { splits?: SplitRow[] }) => Promise<unknown>
  refund?: Transaction
}) {
  const [expanded, setExpanded] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [splits, setSplits] = useState<SplitRow[]>(() =>
    tx.splits.length > 0
      ? tx.splits.map((s) => ({ categoryId: s.categoryId, amount: s.amount }))
      : [{ categoryId: '', amount: tx.totalAmount }]
  )
  const [saving, setSaving] = useState(false)

  const primaryCategory = tx.splits[0] ? categoryMap.get(tx.splits[0].categoryId) : undefined
  const splitsTotal = splits.reduce((sum, s) => sum + (s.amount || 0), 0)
  const splitsMismatch = Math.abs(splitsTotal - tx.totalAmount) > 0.01

  const handleSave = async () => {
    if (!onUpdate) return
    setSaving(true)
    await onUpdate(tx.id, { splits, isUserOverridden: true })
    setSaving(false)
    setExpanded(false)
  }

  const handleCancel = () => {
    setSplits(
      tx.splits.length > 0
        ? tx.splits.map((s) => ({ categoryId: s.categoryId, amount: s.amount }))
        : [{ categoryId: '', amount: tx.totalAmount }]
    )
    setExpanded(false)
  }

  const addSplit = () => {
    const remaining = tx.totalAmount - splits.reduce((s, r) => s + (r.amount || 0), 0)
    setSplits((prev) => [...prev, { categoryId: '', amount: parseFloat(remaining.toFixed(2)) }])
  }

  const removeSplit = (i: number) => setSplits((prev) => prev.filter((_, idx) => idx !== i))

  const updateSplit = (i: number, field: keyof SplitRow, value: string | number) =>
    setSplits((prev) => prev.map((s, idx) => (idx === i ? { ...s, [field]: value } : s)))

  const toggleExpanded = () => {
    if (onUpdate) setExpanded((v) => !v)
  }

  return (
    <div>
      <div
        className={`flex items-start justify-between py-3 group ${onUpdate ? 'cursor-pointer select-none' : ''}`}
        onClick={toggleExpanded}
        role={onUpdate ? 'button' : undefined}
        tabIndex={onUpdate ? 0 : undefined}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') toggleExpanded() }}
      >
        <div className="flex items-start gap-2.5 flex-1 min-w-0">
          <InstitutionLogo institution={tx.plaidInstitution ?? 'Other'} size="sm" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-body-apple text-ink font-semibold">{tx.merchant}</p>
              {tx.pending && (
                <span className="text-fine-print text-ink-48 bg-divider px-1.5 py-0.5 rounded-sm">
                  pending
                </span>
              )}
            </div>
            <p className="text-caption text-ink-48 mt-0.5">
              {new Date(tx.date).toLocaleDateString()}
              {primaryCategory && ` · ${primaryCategory.name}`}
              {tx.splits.length > 1 && ` · ${tx.splits.length} splits`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 ml-4 flex-shrink-0">
          <p className={`text-body-strong font-semibold ${amountColor(tx.totalAmount)}`}>{fmt(tx.totalAmount)}</p>
          {onUpdate && (
            <span
              className="text-ink-48 text-sm transition-transform duration-150 w-5 text-center"
              style={{ display: 'inline-block', transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)' }}
            >
              ⌄
            </span>
          )}
          {onDelete && (
            <button
              onClick={(e) => { e.stopPropagation(); setConfirmDelete(true) }}
              className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 text-ink-48 hover:text-status-red transition-all text-lg min-w-[44px] min-h-[44px] flex items-center justify-center"
              aria-label="Delete transaction"
            >
              ×
            </button>
          )}
          <AppleConfirmDialog
            open={confirmDelete}
            title="Delete transaction?"
            message={`"${tx.merchant}" will be held for 7 days before permanent deletion.`}
            confirmLabel="Delete"
            onConfirm={() => { setConfirmDelete(false); onDelete!(tx.id) }}
            onCancel={() => setConfirmDelete(false)}
          />
        </div>
      </div>

      {refund && (
        <div className="flex items-center justify-between pb-2 pl-9 -mt-1">
          <p className="text-fine-print text-kpi-green-text">
            ↩ Refund · {new Date(refund.date).toLocaleDateString()}
          </p>
          <p className="text-fine-print font-semibold text-kpi-green-text">
            -{fmt(Math.abs(refund.totalAmount))}
          </p>
        </div>
      )}

      {expanded && onUpdate && (
        <div className="pb-4 pt-2 pl-3 border-l-2 border-apple-blue/30 ml-1 mb-2 space-y-4">
          <div className="space-y-2">
            <p className="text-fine-print font-semibold text-ink-48 uppercase tracking-wide">
              Category splits
            </p>

            {splits.map((split, i) => (
              <div key={i} className="flex items-center gap-2">
                <select
                  className="input-editable text-caption w-40"
                  value={split.categoryId}
                  onChange={(e) => updateSplit(i, 'categoryId', e.target.value)}
                >
                  <option value="">Assign category…</option>
                  {(['needs', 'lifestyle', 'financial'] as const).map((bucket) => (
                    <optgroup key={bucket} label={bucket.charAt(0).toUpperCase() + bucket.slice(1)}>
                      {categories
                        .filter((c) => c.bucket === bucket)
                        .map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                    </optgroup>
                  ))}
                </select>

                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className="input-editable text-caption w-24"
                  value={split.amount !== 0 ? Math.abs(split.amount) : ''}
                  placeholder="0.00"
                  onChange={(e) => {
                    const abs = parseFloat(e.target.value || '0')
                    updateSplit(i, 'amount', tx.totalAmount < 0 ? -abs : abs)
                  }}
                />

                {splits.length > 1 && (
                  <button
                    onClick={() => removeSplit(i)}
                    className="text-ink-48 hover:text-status-red text-base w-7 h-7 flex items-center justify-center"
                    aria-label="Remove split"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}

            {splitsMismatch && (
              <p className="text-fine-print text-status-red">
                Splits total {fmt(splitsTotal)} — must equal {fmt(tx.totalAmount)}
              </p>
            )}

            <button
              onClick={addSplit}
              className="text-caption text-apple-blue hover:underline"
            >
              + Add split
            </button>
          </div>

          <div className="flex items-center gap-2">
            <AppleButton
              size="sm"
              onClick={handleSave}
              loading={saving}
              disabled={splitsMismatch || splits.some((s) => !s.categoryId)}
            >
              Save
            </AppleButton>
            <AppleButton size="sm" variant="ghost" onClick={handleCancel}>
              Cancel
            </AppleButton>
          </div>
        </div>
      )}
    </div>
  )
}
