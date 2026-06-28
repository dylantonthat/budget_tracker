import AppleButton from '@/components/ui/AppleButton'
import AppleConfirmDialog from '@/components/ui/AppleConfirmDialog'
import InstitutionLogo from '@/components/ui/InstitutionLogo'
import type { PlaidItem } from '@/types'
import { useCallback, useEffect, useState } from 'react'
import { usePlaidLink } from 'react-plaid-link'
import { notifyDataChanged } from '@/lib/appCache'

type BankSlug = 'wells_fargo' | 'chase' | 'amex' | 'discover' | 'barclays' | 'robinhood'

const SPENDING_BANKS: Array<{ slug: BankSlug; name: string; keywords: string[]; product: 'transactions' | 'investments' | 'savings' | 'savings' }> = [
  { slug: 'wells_fargo', name: 'Wells Fargo', keywords: ['wells fargo', 'platypus'], product: 'transactions' },
  { slug: 'chase',       name: 'Chase',         keywords: ['chase', 'jpmorgan'],       product: 'transactions' },
  { slug: 'amex',        name: 'American Express', keywords: ['amex', 'american express'],product: 'transactions' },
  { slug: 'discover',    name: 'Discover',      keywords: ['discover'],                product: 'transactions' },
  { slug: 'barclays',    name: 'Barclays',      keywords: ['barclays'],                product: 'savings' as const },
  { slug: 'robinhood',   name: 'Robinhood',     keywords: ['robinhood'],               product: 'investments' },
]

function matchesBank(institution: string, keywords: string[]): boolean {
  const lower = institution.toLowerCase()
  return keywords.some((k) => lower.includes(k))
}

export default function ConnectedBanksPanel() {
  const [items, setItems] = useState<PlaidItem[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const loadItems = useCallback(async () => {
    const res = await fetch('/api/plaid/manage')
    if (res.ok) setItems(await res.json())
    setLoading(false)
  }, [])

  useEffect(() => {
    loadItems()
  }, [loadItems])

  const allItems = items
  const matchedItemIds = new Set(
    SPENDING_BANKS.map((bank) =>
      allItems.find((i) => matchesBank(i.institution, bank.keywords))?.itemId
    ).filter(Boolean),
  )
  const otherItems = allItems.filter((i) => !matchedItemIds.has(i.itemId))

  const findItem = (keywords: string[]) =>
    allItems.find((i) => matchesBank(i.institution, keywords))

  const disconnect = async (itemId: string) => {
    await fetch(`/api/plaid/manage?itemId=${encodeURIComponent(itemId)}`, { method: 'DELETE' })
    await loadItems()
  }

  const syncBalances = useCallback(async () => {
    await fetch('/api/plaid/manage?type=balances', { method: 'POST' })
  }, [])

  const syncTransactions = useCallback(async () => {
    await fetch('/api/plaid/manage?type=all&force=true', { method: 'POST' })
  }, [])

  const [resyncingAll, setResyncingAll] = useState(false)
  const [confirmResync, setConfirmResync] = useState(false)
  const [confirmRefresh, setConfirmRefresh] = useState(false)

  const refreshNow = async () => {
    setRefreshing(true)
    const currentItems = await fetch('/api/plaid/manage').then((r) => r.json()) as PlaidItem[]
    const investmentItems = currentItems.filter((i) => i.product === 'investments')
    await Promise.all([
      fetch('/api/plaid/manage?type=all&force=true', { method: 'POST' }),
      ...investmentItems.map((i) =>
        fetch('/api/plaid/manage?type=holdings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ itemId: i.itemId }),
        })
      ),
    ])
    await syncBalances()
    notifyDataChanged()
    await loadItems()
    setRefreshing(false)
  }

  const resyncAllHistory = async () => {
    setResyncingAll(true)
    await fetch('/api/plaid/manage?type=all&force=true&resetCursor=true', { method: 'POST' })
    await loadItems()
    setResyncingAll(false)
  }

  const lastSynced = allItems.reduce<Date | null>((latest, item) => {
    if (!item.lastSynced) return latest
    const d = new Date(item.lastSynced)
    return !latest || d > latest ? d : latest
  }, null)

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between mb-5">
        <p className="text-caption text-ink-48">
          Connect each bank once. Transactions sync automatically when you go to the page.
        </p>
        {allItems.length > 0 && (
          <div className="flex gap-2">
            <AppleButton size="sm" variant="ghost" onClick={() => setConfirmResync(true)} loading={resyncingAll}>
              Resync all history
            </AppleButton>
            <AppleConfirmDialog
              open={confirmResync}
              title="Resync all history?"
              message="This resets the sync cursor and re-fetches your entire transaction history from scratch. Existing transactions won't be duplicated, but it may take a moment to complete."
              confirmLabel="Resync"
              onConfirm={() => { setConfirmResync(false); resyncAllHistory() }}
              onCancel={() => setConfirmResync(false)}
            />
            <AppleButton size="sm" variant="ghost" onClick={() => setConfirmRefresh(true)} loading={refreshing}>
              Refresh now
            </AppleButton>
            <AppleConfirmDialog
              open={confirmRefresh}
              title="Refresh now?"
              message="Pulls the latest transactions, investment holdings, and account balances from all connected banks right now."
              confirmLabel="Refresh"
              destructive={false}
              onConfirm={() => { setConfirmRefresh(false); refreshNow() }}
              onCancel={() => setConfirmRefresh(false)}
            />
          </div>
        )}
      </div>

      {lastSynced && (
        <p className="text-fine-print text-ink-48 mb-4">
          Last synced {lastSynced.toLocaleString()}
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {SPENDING_BANKS.map((bank) => {
          const connected = findItem(bank.keywords)
          return (
            <BankCard
              key={bank.slug}
              bankName={bank.name}
              bankSlug={bank.slug}
              product={bank.product}
              item={connected}
              loading={loading}
              onConnect={async () => { await Promise.all([syncBalances(), syncTransactions(), loadItems()]) }}
              onDisconnect={() => connected && disconnect(connected.itemId)}
            />
          )
        })}
      </div>

      {otherItems.length > 0 && (
        <div className="mt-6 pt-4 border-t border-hairline">
          <p className="text-caption-strong font-semibold text-ink-80 mb-3">Other connected accounts</p>
          <div className="space-y-2">
            {otherItems.map((item) => (
              <div key={item.itemId} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-lg border border-hairline p-3">
                <div className="flex items-center gap-3">
                  <InstitutionLogo institution={item.institution} size="md" />
                  <div>
                    <p className="text-caption text-ink font-semibold">{item.institution}</p>
                    <p className="text-fine-print text-ink-48">
                      {item.lastSynced ? `Synced ${new Date(item.lastSynced).toLocaleDateString()}` : 'Connected'}
                    </p>
                  </div>
                </div>
                <AppleButton size="sm" variant="ghost" onClick={() => disconnect(item.itemId)}>
                  Disconnect
                </AppleButton>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function BankCard({
  bankName,
  bankSlug,
  product,
  item,
  loading,
  onConnect,
  onDisconnect,
}: {
  bankName: string
  bankSlug: BankSlug
  product: 'transactions' | 'investments' | 'savings'
  item?: PlaidItem
  loading: boolean
  onConnect: () => void
  onDisconnect: () => void
}) {
  const [connecting, setConnecting] = useState(false)

  if (loading) {
    return (
      <div className="rounded-lg border border-hairline p-4">
        <div className="animate-pulse flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-ink/8" />
          <div className="space-y-1.5 flex-1">
            <div className="h-3 bg-ink/8 rounded w-24" />
            <div className="h-2 bg-ink/8 rounded w-16" />
          </div>
        </div>
      </div>
    )
  }

  if (item) {
    return (
      <div className="rounded-lg border border-hairline p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <InstitutionLogo institution={bankName} size="lg" />
          <div>
            <p className="text-caption text-ink font-semibold">{bankName}</p>
            <p className="text-fine-print text-ink-48">
              {item.lastSynced
                ? `Synced ${new Date(item.lastSynced).toLocaleDateString()}`
                : 'Connected'}
            </p>
          </div>
        </div>
        <AppleButton size="sm" variant="ghost" onClick={onDisconnect}>
          Disconnect
        </AppleButton>
      </div>
    )
  }

  return (
    <div className="rounded-lg border border-dashed border-hairline p-4 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <InstitutionLogo institution={bankName} size="lg" />
        <p className="text-caption text-ink font-semibold">{bankName}</p>
      </div>
      <PlaidLinkButton
        product={product}
        bank={bankSlug}
        label="Connect"
        onSuccess={async () => {
          setConnecting(false)
          onConnect()
        }}
        onStart={() => setConnecting(true)}
        onExit={() => setConnecting(false)}
        loading={connecting}
      />
    </div>
  )
}

function PlaidLinkButton({
  product,
  bank,
  label,
  onSuccess,
  onStart,
  onExit,
  loading,
}: {
  product: 'transactions' | 'investments' | 'savings'
  bank?: BankSlug
  label: string
  onSuccess: () => void
  onStart?: () => void
  onExit?: () => void
  loading?: boolean
}) {
  const [linkToken, setLinkToken] = useState<string | null>(null)
  const [fetching, setFetching] = useState(false)

  const openLink = async () => {
    onStart?.()
    setFetching(true)
    const res = await fetch('/api/plaid/manage?action=link-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ product, bank }),
    })
    const data = await res.json() as { link_token: string }
    localStorage.setItem('plaid_link_token', data.link_token)
    localStorage.setItem('plaid_link_product', product)
    localStorage.setItem('plaid_link_bank', bank ?? '')
    setLinkToken(data.link_token)
    setFetching(false)
  }

  if (linkToken) {
    return (
      <PlaidLinkOpener
        token={linkToken}
        onSuccess={async (pub, meta) => {
          const res = await fetch('/api/plaid/manage?action=exchange', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              public_token: pub,
              institution: meta.institution?.name ?? 'Unknown',
              product,
            }),
          })
          const { itemId } = await res.json() as { itemId: string }
          if (product === 'investments') {
            await fetch('/api/plaid/manage?type=holdings', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ itemId }),
            })
          }
          setLinkToken(null)
          onSuccess()
        }}
        onExit={() => {
          setLinkToken(null)
          onExit?.()
        }}
      />
    )
  }

  return (
    <AppleButton size="sm" variant="secondary" onClick={openLink} loading={fetching || loading}>
      {label}
    </AppleButton>
  )
}

function PlaidLinkOpener({
  token,
  onSuccess,
  onExit,
}: {
  token: string
  onSuccess: (publicToken: string, metadata: { institution?: { name: string } }) => Promise<void>
  onExit: () => void
}) {
  const [loaded, setLoaded] = useState(false)

  const { open, ready } = usePlaidLink({
    token,
    onSuccess: (pub, meta) => {
      void onSuccess(pub, meta as { institution?: { name: string } })
    },
    onExit: (err, meta) => {
      if (err) console.error('[Plaid exit]', err, meta)
      onExit()
    },
    onLoad: () => setLoaded(true),
    onEvent: (eventName, meta) => console.log('[Plaid]', eventName, meta),
  })

  useEffect(() => {
    if (ready) open()
  }, [ready, open])

  return (
    <AppleButton size="sm" variant="secondary" disabled={!loaded}>
      Opening Plaid…
    </AppleButton>
  )
}
