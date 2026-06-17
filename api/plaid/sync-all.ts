import type { VercelRequest, VercelResponse } from '@vercel/node'
import { requireAuth } from '../_auth.js'
import { prisma } from '../_db.js'
import { shouldThrottleSync, syncAllTransactionItems } from '../_plaidSync.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const force = req.query.force === 'true'

  try {
    const itemCount = await prisma.plaidItem.count({ where: { product: 'transactions' } })
    if (itemCount === 0) {
      return res.status(200).json({ synced: 0, imported: 0, skipped: true })
    }

    if (!force && (await shouldThrottleSync())) {
      const items = await prisma.plaidItem.findMany({
        where: { product: 'transactions' },
        select: { lastSynced: true },
      })
      const latest = items.reduce<Date | null>((max, item) => {
        if (!item.lastSynced) return max
        return !max || item.lastSynced > max ? item.lastSynced : max
      }, null)

      return res.status(200).json({
        synced: 0,
        imported: 0,
        skipped: true,
        lastSynced: latest?.toISOString() ?? null,
      })
    }

    const result = await syncAllTransactionItems()
    return res.status(200).json({ ...result, skipped: false, lastSynced: new Date().toISOString() })
  } catch (err) {
    console.error('Plaid sync-all error:', err)
    return res.status(500).json({ error: 'Sync failed' })
  }
}
