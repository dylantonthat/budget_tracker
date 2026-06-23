import { useState, useEffect, useCallback, useRef } from 'react'
import { invalidateCachePrefix } from '@/lib/appCache'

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

  useEffect(() => {
    fetch('/api/plaid/manage')
      .then((r) => r.ok ? r.json() : null)
      .then((items: Array<{ lastSynced: string | null }> | null) => {
        if (!items) return
        const latest = items.reduce<string | null>((max, item) => {
          if (!item.lastSynced) return max
          return !max || item.lastSynced > max ? item.lastSynced : max
        }, null)
        if (latest) setLastSynced(latest)
      })
      .catch(() => {})
  }, [])

  const sync = useCallback(async (force = false) => {
    setStatus('syncing')
    try {
      const url = force ? '/api/plaid/manage?type=all&force=true' : '/api/plaid/manage?type=all'
      const res = await fetch(url, { method: 'POST' })
      if (!res.ok) {
        setStatus('error')
        return
      }
      const data = (await res.json()) as SyncResult
      if (data.lastSynced) setLastSynced(data.lastSynced)
      setStatus(data.skipped ? 'skipped' : 'done')
      if (!data.skipped) {
        invalidateCachePrefix('annualSummary')
        onCompleteRef.current?.()
      }
    } catch {
      setStatus('error')
    }
  }, [])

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
