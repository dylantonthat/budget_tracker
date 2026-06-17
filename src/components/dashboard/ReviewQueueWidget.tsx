import { useState, useEffect, useCallback } from 'react'
import AppleCard from '@/components/ui/AppleCard'
import AppleButton from '@/components/ui/AppleButton'
import type { Transaction, BudgetCategory } from '@/types'

interface Props {
  year: number
  month: number
  categories: BudgetCategory[]
}

const fmt = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)

export default function ReviewQueueWidget({ year, month, categories }: Props) {
  const [pending, setPending] = useState<Transaction[]>([])
  const [loaded, setLoaded] = useState(false)

  const load = useCallback(async () => {
    const res = await fetch(`/api/transactions?year=${year}&month=${month}&reviewed=false`)
    if (res.ok) setPending(await res.json())
    setLoaded(true)
  }, [year, month])

  useEffect(() => { load() }, [load])

  const approve = async (id: string, categoryId: string, amount: number) => {
    await fetch(`/api/transactions/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ splits: [{ categoryId, amount }], reviewed: true }),
    })
    setPending((prev) => prev.filter((t) => t.id !== id))
  }

  const dismiss = async (id: string) => {
    await fetch(`/api/transactions/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reviewed: true }),
    })
    setPending((prev) => prev.filter((t) => t.id !== id))
  }

  if (!loaded || pending.length === 0) return null

  const preview = pending.slice(0, 3)
  const remaining = pending.length - preview.length

  return (
    <AppleCard>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-status-red text-white text-fine-print font-bold">
            {pending.length}
          </span>
          <p className="text-caption-strong font-semibold text-ink">Transactions need review</p>
        </div>
        <a href="/transactions" className="text-fine-print text-ink-48 hover:text-ink transition-colors">
          Review all →
        </a>
      </div>

      <div className="space-y-2">
        {preview.map((tx) => (
          <ReviewRow
            key={tx.id}
            tx={tx}
            categories={categories}
            onApprove={approve}
            onDismiss={dismiss}
          />
        ))}
      </div>

      {remaining > 0 && (
        <p className="text-fine-print text-ink-48 mt-3">
          +{remaining} more — <a href="/transactions" className="underline">view all</a>
        </p>
      )}
    </AppleCard>
  )
}

function ReviewRow({
  tx,
  categories,
  onApprove,
  onDismiss,
}: {
  tx: Transaction
  categories: BudgetCategory[]
  onApprove: (id: string, categoryId: string, amount: number) => Promise<void>
  onDismiss: (id: string) => Promise<void>
}) {
  const [categoryId, setCategoryId] = useState(tx.splits[0]?.categoryId ?? '')
  const [saving, setSaving] = useState(false)

  const handleApprove = async () => {
    if (!categoryId) return
    setSaving(true)
    await onApprove(tx.id, categoryId, tx.totalAmount)
    setSaving(false)
  }

  return (
    <div className="flex items-center gap-3 py-2 border-b border-hairline last:border-0">
      <div className="flex-1 min-w-0">
        <p className="text-caption font-semibold text-ink truncate">{tx.merchant}</p>
        <p className="text-fine-print text-ink-48">{new Date(tx.date).toLocaleDateString()} · {fmt(tx.totalAmount)}</p>
      </div>
      <select
        className="input-editable text-caption w-36 flex-shrink-0"
        value={categoryId}
        onChange={(e) => setCategoryId(e.target.value)}
      >
        <option value="">Category…</option>
        {(['needs', 'lifestyle', 'financial'] as const).map((bucket) => (
          <optgroup key={bucket} label={bucket.charAt(0).toUpperCase() + bucket.slice(1)}>
            {categories.filter((c) => c.bucket === bucket).map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </optgroup>
        ))}
      </select>
      <div className="flex gap-1.5 flex-shrink-0">
        <AppleButton size="sm" onClick={handleApprove} loading={saving} disabled={!categoryId}>
          Confirm
        </AppleButton>
        <AppleButton size="sm" variant="ghost" onClick={() => onDismiss(tx.id)}>
          Skip
        </AppleButton>
      </div>
    </div>
  )
}
