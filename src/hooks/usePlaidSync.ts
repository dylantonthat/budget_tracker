import { useState, useEffect, useCallback, useRef } from 'react'
import { invalidateCachePrefix, notifyDataChanged } from '@/lib/appCache'

export type SyncStatus = 'idle' | 'syncing' | 'skipped' | 'done' | 'error'

interface SyncResult {
  synced: number
  imported: number
  skipped: boolean
  lastSynced: string | null
}

function formatRelativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const minutes = Math.floor(diff / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return new Date(iso).toLocaleDateString()
}

export function usePlaidSync(onComplete?: () => void) {
  const [status, setStatus] = useState<SyncStatus>('idle')
  const [lastSynced, setLastSynced] = useState<string | null>(null)
  const onCompleteRef = useRef(onComplete)
  onCompleteRef.current = onComplete

  const sync = useCallback(async (force = false) => {
    setStatus('syncing')
    try {
      const url = force ? '/api/plaid/manage?type=all&force=true' : '/api/plaid/manage?type=all'
      const items = await fetch('/api/plaid/manage').then((r) => r.json()) as Array<{ itemId: string; product: string }>
      const investmentItems = items.filter((i) => i.product === 'investments')
      const txRes = await fetch(url, { method: 'POST' })
      await fetch('/api/plaid/manage?type=balances', { method: 'POST' })
      for (const item of investmentItems) {
        await fetch('/api/plaid/manage?type=holdings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ itemId: item.itemId }),
        })
      }
      if (!txRes.ok) {
        setStatus('error')
        return
      }
      const data = (await txRes.json()) as SyncResult
      if (data.lastSynced) setLastSynced(data.lastSynced)
      setStatus(data.skipped ? 'skipped' : 'done')
      notifyDataChanged()
      if (!data.skipped) {
        invalidateCachePrefix('annualSummary')
        onCompleteRef.current?.()
      }
    } catch {
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    sync()
  }, [sync])

  const statusLabel =
    status === 'syncing'
      ? 'Updating…'
      : status === 'error'
      ? 'Update failed'
      : lastSynced
      ? `Updated ${formatRelativeTime(lastSynced)}`
      : null

  return { status, lastSynced, statusLabel, refresh: () => sync(true) }
}
