import type { VercelRequest, VercelResponse } from '@vercel/node'
import { syncPlaidItemTransactions } from '../_plaidSync.js'

// No requireAuth — this endpoint is called by Plaid's servers, not the user's browser.
// Signature verification is omitted for this single-user personal app; the webhook
// only triggers a read-only transaction sync and carries no destructive capability.

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const { webhook_type, webhook_code, item_id } = req.body as {
    webhook_type: string
    webhook_code: string
    item_id: string
  }

  // Acknowledge immediately so Plaid doesn't retry
  res.status(200).json({ received: true })

  if (webhook_type === 'TRANSACTIONS') {
    const syncCodes = ['SYNC_UPDATES_AVAILABLE', 'INITIAL_UPDATE', 'HISTORICAL_UPDATE']
    if (syncCodes.includes(webhook_code) && item_id) {
      try {
        await syncPlaidItemTransactions(item_id)
      } catch (err) {
        console.error('[webhook] transaction sync failed for item', item_id, err)
      }
    }
  }

  // INVESTMENTS_TRANSACTIONS webhooks are acknowledged above but not auto-synced;
  // holdings sync requires the user to click "Refresh now" due to Plaid's 1-2 min
  // delay after the webhook fires before data is available.
}
