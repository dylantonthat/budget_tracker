import type { VercelRequest, VercelResponse } from '@vercel/node'
import { requireAuth } from '../_auth.js'
import { prisma } from '../_db.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return

  if (req.method === 'GET') {
    const items = await prisma.plaidItem.findMany({
      select: { id: true, itemId: true, institution: true, product: true, lastSynced: true },
      orderBy: { createdAt: 'asc' },
    })
    return res.status(200).json(items)
  }

  if (req.method === 'DELETE') {
    const { itemId } = req.query as { itemId: string }
    await prisma.plaidItem.delete({ where: { itemId } })
    return res.status(204).end()
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
