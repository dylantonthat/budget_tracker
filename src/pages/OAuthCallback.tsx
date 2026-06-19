import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePlaidLink } from 'react-plaid-link'

export default function OAuthCallback() {
  const navigate = useNavigate()
  const linkToken = localStorage.getItem('plaid_link_token')
  const product = (localStorage.getItem('plaid_link_product') ?? 'transactions') as 'transactions' | 'investments'
  const bank = localStorage.getItem('plaid_link_bank') ?? undefined

  const clearStorage = () => {
    localStorage.removeItem('plaid_link_token')
    localStorage.removeItem('plaid_link_product')
    localStorage.removeItem('plaid_link_bank')
  }

  const { open, ready } = usePlaidLink(
    linkToken
      ? {
          token: linkToken,
          receivedRedirectUri: window.location.href,
          onSuccess: async (publicToken, meta) => {
            clearStorage()
            await fetch('/api/plaid/manage?action=exchange', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                public_token: publicToken,
                institution: meta.institution?.name ?? 'Unknown',
                product,
                bank,
              }),
            })
            navigate('/settings', { replace: true })
          },
          onExit: (err, meta) => {
            if (err) console.error('[Plaid exit]', err, meta)
            clearStorage()
            navigate('/settings', { replace: true })
          },
          onEvent: (eventName, meta) => console.log('[Plaid]', eventName, meta),
        }
      : { token: '', onSuccess: () => {} },
  )

  useEffect(() => {
    if (!linkToken) {
      navigate('/settings', { replace: true })
      return
    }
    if (ready) open()
  }, [ready, open, linkToken, navigate])

  return (
    <div className="min-h-screen ambient-dark flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-8 h-8 border-2 border-apple-blue border-t-transparent rounded-full animate-spin" />
        <p className="text-caption text-ink-48">Returning from bank…</p>
      </div>
    </div>
  )
}
