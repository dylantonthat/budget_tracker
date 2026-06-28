import { forwardRef, useEffect, useImperativeHandle, useState } from 'react'
import AppleFormattedInput from '@/components/ui/AppleFormattedInput'
import AppleButton from '@/components/ui/AppleButton'
import AppleInput from '@/components/ui/AppleInput'
import { useSavings } from '@/hooks/useSavings'
import { useSavingsAccounts } from '@/hooks/useSavingsAccounts'
import { useSaveFeedback } from '@/hooks/useSaveFeedback'
import { balanceForAccount } from '@/lib/savingsBalances'
import InstitutionLogo from '@/components/ui/InstitutionLogo'
import type { SavingsAccount } from '@/types'

export interface SavingsFormHandle {
  save: () => Promise<boolean>
}

interface SavingsFormProps {
  showSubmit?: boolean
  submitLabel?: string
  onSaved?: () => void
}

// Plaid key set but not actually synced — treat as manual editable inputs
const MANUAL_PLAID_KEYS = new Set(['roth_ira', 'k401'])

const SavingsForm = forwardRef<SavingsFormHandle, SavingsFormProps>(
  ({ showSubmit = true, submitLabel = 'Save Balances', onSaved }, ref) => {
    const now = new Date()
    const year = now.getFullYear()
    const month = now.getMonth() + 1
    const { current, loading, upsert, refetch } = useSavings()
    const { accounts, create, loading: accountsLoading } = useSavingsAccounts()

    const [balances, setBalances] = useState<Record<string, number>>({})
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [adding, setAdding] = useState(false)
    const { saved, triggerSaved } = useSaveFeedback()
    const [newName, setNewName] = useState('')
    const [newHint, setNewHint] = useState('')
    const [addError, setAddError] = useState<string | null>(null)

    useEffect(() => {
      const next: Record<string, number> = {}
      for (const account of accounts) {
        next[account.id] = balanceForAccount(current, account.id)
      }
      setBalances(next)
    }, [accounts, current])

    const saveSnapshot = async () => {
      setIsSubmitting(true)
      await upsert({
        year,
        month,
        balances: accounts
          .filter((a) => !a.plaidKey || MANUAL_PLAID_KEYS.has(a.plaidKey))
          .map((a) => ({
            accountId: a.id,
            balance: balances[a.id] ?? 0,
          })),
        efCapReached: current?.efCapReached ?? false,
      })
      await refetch()
      setIsSubmitting(false)
      triggerSaved()
      onSaved?.()
    }

    useImperativeHandle(ref, () => ({
      save: async () => {
        await saveSnapshot()
        return true
      },
    }))

    const handleAddAccount = async () => {
      if (!newName.trim()) {
        setAddError('Name is required')
        return
      }
      setAddError(null)
      const result = await create({
        name: newName.trim(),
        hint: newHint.trim() || undefined,
      })
      if (result.ok) {
        setBalances((prev) => ({ ...prev, [result.account.id]: 0 }))
        setNewName('')
        setNewHint('')
        setAdding(false)
      } else {
        setAddError(result.error)
      }
    }

    if (loading || accountsLoading) {
      return <p className="text-caption text-ink-48">Loading accounts…</p>
    }

    return (
      <form
        onSubmit={(e) => {
          e.preventDefault()
          saveSnapshot()
        }}
      >
        <p className="text-caption text-ink-48 mb-5">
          Enter current balances for your savings accounts.
        </p>

        <div className="space-y-1 mb-6">
          {accounts.map((account) => (
            <AccountRow
              key={account.id}
              account={account}
              balance={balances[account.id] ?? 0}
              onBalanceChange={(value) =>
                setBalances((prev) => ({ ...prev, [account.id]: value }))
              }
              readOnly={!!account.plaidKey && !MANUAL_PLAID_KEYS.has(account.plaidKey ?? '')}
            />
          ))}
        </div>

        {adding ? (
          <div className="p-4 bg-canvas-parchment rounded-md space-y-3 mb-6">
            <p className="text-caption-strong text-ink font-semibold">New account</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <AppleInput label="Account name" value={newName} onChange={(e) => setNewName(e.target.value)} autoFocus />
              <AppleInput
                label="Hint (optional)"
                value={newHint}
                onChange={(e) => setNewHint(e.target.value)}
                hint="e.g. Cash / checking"
              />
            </div>
            {addError && <p className="text-fine-print text-status-red">{addError}</p>}
            <div className="flex gap-2">
              <AppleButton size="sm" type="button" onClick={handleAddAccount}>
                Add account
              </AppleButton>
              <AppleButton size="sm" variant="ghost" type="button" onClick={() => setAdding(false)}>
                Cancel
              </AppleButton>
            </div>
          </div>
        ) : (
          <AppleButton size="sm" variant="ghost" type="button" className="mb-6" onClick={() => setAdding(true)}>
            + Add account
          </AppleButton>
        )}

        {showSubmit && (
          <div className="flex items-center gap-3">
            <AppleButton type="submit" loading={isSubmitting || loading}>
              {submitLabel}
            </AppleButton>
            {saved && (
              <span className="text-caption text-kpi-green-text bg-kpi-green px-2 py-1 rounded-sm">
                Saved
              </span>
            )}
          </div>
        )}
      </form>
    )
  }
)

const MAX_BALANCE = 10_000_000

const fmtBalance = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n)

function AccountRow({
  account,
  balance,
  onBalanceChange,
  readOnly = false,
}: {
  account: SavingsAccount
  balance: number
  onBalanceChange: (value: number) => void
  readOnly?: boolean
}) {
  if (readOnly) {
    return (
      <div className="py-1.5 border-b border-hairline last:border-0">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <InstitutionLogo institution={account.name} size="md" />
            <div className="min-w-0">
              <p className="text-body-apple text-ink">{account.name}</p>
              {account.hint && <p className="text-fine-print text-ink-48 mt-0.5">{account.hint}</p>}
              <p className="text-fine-print text-ink-48 mt-0.5">Synced via Plaid</p>
            </div>
          </div>
          <p className="text-body-strong font-semibold text-ink flex-shrink-0">{fmtBalance(balance)}</p>
        </div>
      </div>
    )
  }

  const warn = balance < 0 ? 'Balance cannot be negative' : balance > MAX_BALANCE ? 'Balance seems unusually large — double-check' : null

  return (
    <div className="py-1.5 border-b border-hairline last:border-0">
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <InstitutionLogo institution={account.name} size="md" />
          <div className="min-w-0">
            <p className="text-body-apple text-ink">{account.name}</p>
            {account.hint && <p className="text-fine-print text-ink-48 mt-0.5">{account.hint}</p>}
          </div>
        </div>
        <div className="flex-shrink-0">
          <AppleFormattedInput
            prefix="$"
            className="text-caption"
            value={balance}
            onChange={(value) => onBalanceChange(Math.max(0, value))}
          />
        </div>
      </div>
      {warn && <p className="text-fine-print text-status-yellow mt-0.5">{warn}</p>}
    </div>
  )
}

SavingsForm.displayName = 'SavingsForm'
export default SavingsForm
