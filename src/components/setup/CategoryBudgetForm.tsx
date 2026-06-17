import { useEffect, useState } from 'react'
import AppleCard from '@/components/ui/AppleCard'
import AppleButton from '@/components/ui/AppleButton'
import AppleFormattedInput from '@/components/ui/AppleFormattedInput'
import AppleInput from '@/components/ui/AppleInput'
import AppleSelect from '@/components/ui/AppleSelect'
import AppleConfirmDialog from '@/components/ui/AppleConfirmDialog'
import { useCategories } from '@/hooks/useCategories'
import { useSaveFeedback } from '@/hooks/useSaveFeedback'
import { getGroupOptions, groupCategories, groupSubtotal } from '@/lib/categoryGroups'
import type { BudgetCategory, Bucket } from '@/types'

const buckets = ['needs', 'lifestyle', 'financial'] as const
const bucketLabels = { needs: 'Needs', lifestyle: 'Lifestyle', financial: 'Financial' }

const COLOR_PRESETS = [
  '#5856d6', '#34c759', '#ff9f0a', '#636366', '#0066cc', '#ff3b30', '#af52de', '#5ac8fa',
]

const SPECIAL_CATEGORIES = ['Emergency Fund', 'Robinhood']

export default function CategoryBudgetForm() {
  const { categories, update, create, remove, loading } = useCategories()
  const [addingBucket, setAddingBucket] = useState<Bucket | null>(null)

  const fmt = (n: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n)

  if (loading) {
    return <p className="text-caption text-ink-48">Loading categories…</p>
  }

  return (
    <div className="space-y-6">
      <p className="text-caption text-ink-48">
        Set your monthly budget targets. Add or remove categories to match your plan.
      </p>
      {buckets.map((bucket) => {
        const cats = categories.filter((c) => c.bucket === bucket)
        const total = cats.reduce((s, c) => s + c.monthlyTarget, 0)
        return (
          <AppleCard key={bucket} compact>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-tagline text-ink font-semibold">{bucketLabels[bucket]}</h3>
              <span className="text-body-strong font-semibold text-ink">{fmt(total)}/mo</span>
            </div>
            <div className="space-y-3">
              {groupCategories(cats).map((item) => {
                if (item.type === 'group') {
                  return (
                    <div key={item.name}>
                      <div className="flex items-center justify-between py-2">
                        <p className="text-caption-strong text-ink-80 font-semibold">{item.name}</p>
                        <span className="text-caption text-ink-48">{fmt(groupSubtotal(item.categories))}/mo</span>
                      </div>
                      <div className="pl-3 border-l border-hairline ml-1 space-y-0">
                        {item.categories.map((cat) => (
                          <CategoryRow key={cat.id} category={cat} onUpdate={update} onRemove={remove} />
                        ))}
                      </div>
                    </div>
                  )
                }
                return <CategoryRow key={item.category.id} category={item.category} onUpdate={update} onRemove={remove} />
              })}
              {addingBucket === bucket ? (
                <AddCategoryRow
                  bucket={bucket}
                  categories={categories}
                  onCancel={() => setAddingBucket(null)}
                  onCreate={async (data) => {
                    const result = await create(data)
                    if (result.ok) setAddingBucket(null)
                    return result
                  }}
                />
              ) : (
                <AppleButton
                  size="sm"
                  variant="ghost"
                  className="mt-2"
                  onClick={() => setAddingBucket(bucket)}
                >
                  + Add category
                </AppleButton>
              )}
            </div>
          </AppleCard>
        )
      })}
    </div>
  )
}

function CategoryRow({
  category,
  onUpdate,
  onRemove,
}: {
  category: BudgetCategory
  onUpdate: (id: string, patch: Partial<BudgetCategory>) => Promise<void>
  onRemove: (id: string) => Promise<{ ok: true } | { ok: false; error: string }>
}) {
  const [value, setValue] = useState(category.monthlyTarget)
  const [error, setError] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [removing, setRemoving] = useState(false)
  const { saved, triggerSaved } = useSaveFeedback()

  useEffect(() => {
    setValue(category.monthlyTarget)
  }, [category.monthlyTarget])

  const warning = SPECIAL_CATEGORIES.includes(category.name)
    ? `"${category.name}" is used by automatic savings milestones. `
    : ''

  const handleConfirmRemove = async () => {
    setRemoving(true)
    setError(null)
    const result = await onRemove(category.id)
    setRemoving(false)
    if (result.ok) {
      setConfirmOpen(false)
    } else {
      setError(result.error)
    }
  }

  return (
    <div className="py-2 border-b border-hairline last:border-0">
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 sm:gap-4">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: category.color }} />
          <div className="min-w-0 flex-1">
            <p className="text-body-apple text-ink">{category.name}</p>
            <div className="flex gap-2 mt-0.5 flex-wrap">
              {category.isRollover && (
                <span className="text-fine-print text-apple-blue bg-input-editable px-1.5 py-0.5 rounded-sm">Rollover</span>
              )}
              {category.isBuffer && (
                <span className="text-fine-print text-kpi-green-text bg-kpi-green px-1.5 py-0.5 rounded-sm">Buffer</span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <div className="flex items-center gap-1">
            <AppleFormattedInput
              prefix="$"
              className="text-caption"
              value={value}
              onChange={setValue}
              onBlur={async () => {
                if (value !== category.monthlyTarget) {
                  await onUpdate(category.id, { monthlyTarget: value })
                  triggerSaved()
                }
              }}
            />
            <span className="text-caption text-ink-48">/mo</span>
            {saved && (
              <span className="text-fine-print text-kpi-green-text bg-kpi-green px-1.5 py-0.5 rounded-sm">
                Saved
              </span>
            )}
          </div>
          <AppleButton size="sm" variant="ghost" onClick={() => setConfirmOpen(true)} className="text-status-red hover:text-status-red">
            Remove
          </AppleButton>
        </div>
      </div>
      {error && <p className="text-fine-print text-status-red mt-1">{error}</p>}
      <AppleConfirmDialog
        open={confirmOpen}
        title={`Remove "${category.name}"?`}
        message={`${warning}This cannot be undone.`}
        confirmLabel="Delete"
        loading={removing}
        onConfirm={handleConfirmRemove}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  )
}

const NEW_GROUP_VALUE = '__new__'

function AddCategoryRow({
  bucket,
  categories,
  onCancel,
  onCreate,
}: {
  bucket: Bucket
  categories: BudgetCategory[]
  onCancel: () => void
  onCreate: (data: Omit<BudgetCategory, 'id'>) => Promise<{ ok: true } | { ok: false; error: string }>
}) {
  const [name, setName] = useState('')
  const [monthlyTarget, setMonthlyTarget] = useState(0)
  const [groupSelection, setGroupSelection] = useState('')
  const [customGroup, setCustomGroup] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const groupOptions = getGroupOptions(categories)
  const color = COLOR_PRESETS[categories.length % COLOR_PRESETS.length]

  const handleSave = async () => {
    if (!name.trim()) {
      setError('Name is required')
      return
    }
    if (groupSelection === NEW_GROUP_VALUE && !customGroup.trim()) {
      setError('Enter a group name or choose None')
      return
    }
    setSaving(true)
    setError(null)
    const group =
      groupSelection === NEW_GROUP_VALUE
        ? customGroup.trim() || null
        : groupSelection.trim() || null
    const result = await onCreate({
      name: name.trim(),
      bucket,
      monthlyTarget,
      isRollover: false,
      isBuffer: false,
      color,
      group,
    })
    setSaving(false)
    if (!result.ok) setError(result.error)
  }

  return (
    <div className="mt-3 p-3 bg-canvas-parchment rounded-md space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-end gap-3">
        <div className="flex-1 min-w-0">
          <AppleInput label="Name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </div>
        <div className="flex-shrink-0">
          <AppleFormattedInput
            prefix="$"
            value={monthlyTarget}
            onChange={setMonthlyTarget}
          />
        </div>
        <div className="flex-1 min-w-0">
          <AppleSelect
            label="Group (optional)"
            value={groupSelection}
            onChange={(e) => setGroupSelection(e.target.value)}
          >
            <option value="">None</option>
            {groupOptions.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
            <option value={NEW_GROUP_VALUE}>New group…</option>
          </AppleSelect>
        </div>
        <div className="flex gap-2 flex-shrink-0">
          <AppleButton size="sm" onClick={handleSave} loading={saving}>
            Add
          </AppleButton>
          <AppleButton size="sm" variant="ghost" onClick={onCancel}>
            Cancel
          </AppleButton>
        </div>
      </div>
      {groupSelection === NEW_GROUP_VALUE && (
        <AppleInput
          label="New group name"
          value={customGroup}
          onChange={(e) => setCustomGroup(e.target.value)}
          hint="e.g. Housing, Subscriptions"
        />
      )}
      {error && <p className="text-fine-print text-status-red">{error}</p>}
    </div>
  )
}
