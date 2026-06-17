import type { VercelRequest, VercelResponse } from '@vercel/node'
import { requireAuth } from '../_auth.js'
import { syncPlaidItemTransactions } from '../_plaidSync.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const { itemId } = req.body as { itemId: string }

  try {
    const result = await syncPlaidItemTransactions(itemId)
    return res.status(200).json(result)
  } catch (err) {
    if (err instanceof Error && err.message === 'Plaid item not found') {
      return res.status(404).json({ error: err.message })
    }
    console.error('Plaid sync-transactions error:', err)
    return res.status(500).json({ error: 'Sync failed' })
  }
}
