import type { VercelRequest, VercelResponse } from '@vercel/node'
import { requireAuth } from './_auth.js'
import { prisma } from './_db.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })

  const holdings = await prisma.investmentHolding.findMany({
    orderBy: { currentValue: 'desc' },
  })

  return res.status(200).json({ holdings })
}
