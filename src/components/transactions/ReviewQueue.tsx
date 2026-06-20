import { useState } from 'react'
import AppleButton from '@/components/ui/AppleButton'
import AppleConfirmDialog from '@/components/ui/AppleConfirmDialog'
import type { Transaction, BudgetCategory, TransactionSplit } from '@/types'

interface ConflictPrompt {
  merchant: string
  categoryId: string
  newCategoryName: string
  count: number
}

interface Props {
  pending: Transaction[]
  categories: BudgetCategory[]
  onApprove: (id: string, splits: TransactionSplit[]) => Promise<void>
  onDismiss: (id: string) => Promise<void>
  conflictPrompt?: ConflictPrompt | null
  onConflictYes?: () => Promise<void>
  onConflictNo?: () => void
}

export default function ReviewQueue({ pending, categories, onApprove, onDismiss, conflictPrompt, onConflictYes, onConflictNo }: Props) {
  const [conflictSaving, setConflictSaving] = useState(false)
  const fmt = (n: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Math.abs(n))

  if (pending.length === 0 && !conflictPrompt) {
    return (
      <div className="apple-card text-center py-12">
        <p className="text-tagline text-ink font-semibold mb-2">All caught up</p>
        <p className="text-caption text-ink-48">No transactions waiting for review.</p>
      </div>
    )
  }

  const handleConflictYes = async () => {
    if (!onConflictYes) return
    setConflictSaving(true)
    await onConflictYes()
    setConflictSaving(false)
  }

  return (
    <div className="space-y-3">
      <AppleConfirmDialog
        open={!!conflictPrompt}
        title={`Update other ${conflictPrompt?.merchant ?? ''} transactions?`}
        message={`Found ${conflictPrompt?.count ?? 0} other ${conflictPrompt?.merchant ?? ''} transaction${(conflictPrompt?.count ?? 0) !== 1 ? 's' : ''} already categorized differently. Update ${(conflictPrompt?.count ?? 0) !== 1 ? 'them' : 'it'} to "${conflictPrompt?.newCategoryName ?? ''}" too?`}
        confirmLabel="Update All"
        cancelLabel="Leave as-is"
        destructive={false}
        loading={conflictSaving}
        onConfirm={handleConflictYes}
        onCancel={onConflictNo ?? (() => {})}
      />
      {pending.length > 0 && (
        <>
          <p className="text-caption text-ink-48 mb-2">
            {pending.length} imported transaction{pending.length !== 1 ? 's' : ''} need category assignment
          </p>
          <div className="overflow-y-auto max-h-[800px] scrollbar-apple space-y-3">
            {pending.map((tx) => (
              <ReviewItem
                key={tx.id}
                tx={tx}
                categories={categories}
                onApprove={onApprove}
                onDismiss={onDismiss}
                fmt={fmt}
              />
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function ReviewItem({
  tx,
  categories,
  onApprove,
  onDismiss,
  fmt,
}: {
  tx: Transaction
  categories: BudgetCategory[]
  onApprove: (id: string, splits: TransactionSplit[]) => Promise<void>
  onDismiss: (id: string) => Promise<void>
  fmt: (n: number) => string
}) {
  const [categoryId, setCategoryId] = useState(tx.splits[0]?.categoryId ?? '')
  const [saving, setSaving] = useState(false)

  const handleApprove = async () => {
    if (!categoryId) return
    setSaving(true)
    await onApprove(tx.id, [{ categoryId, amount: tx.totalAmount }])
    setSaving(false)
  }

  return (
    <div className="apple-card flex items-center gap-4">
      <div className="flex-1">
        <div className="flex items-center gap-3">
          <p className="text-body-strong font-semibold text-ink">{tx.merchant}</p>
          {tx.pending && (
            <span className="text-fine-print text-ink-48 bg-divider px-1.5 py-0.5 rounded-sm">pending</span>
          )}
        </div>
        <p className="text-caption text-ink-48 mt-0.5">
          {new Date(tx.date).toLocaleDateString()} · <span className={tx.totalAmount < 0 ? 'text-kpi-green-text' : 'text-status-red'}>{fmt(tx.totalAmount)}</span>
        </p>
      </div>

      <select
        className="input-editable text-caption w-44"
        value={categoryId}
        onChange={(e) => setCategoryId(e.target.value)}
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

      <div className="flex gap-2">
        <AppleButton size="sm" onClick={handleApprove} loading={saving} disabled={!categoryId}>
          Confirm
        </AppleButton>
        <AppleButton size="sm" variant="ghost" onClick={() => onDismiss(tx.id)}>
          Dismiss
        </AppleButton>
      </div>
    </div>
  )
}
