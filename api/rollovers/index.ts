import type { VercelRequest, VercelResponse } from '@vercel/node'
import { requireAuth } from '../_auth.js'
import { prisma } from '../_db.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return

  const { year, month } = req.query

  if (req.method === 'GET') {
    const where: Record<string, unknown> = {}
    if (year) where.year = parseInt(year as string)
    if (month) where.month = parseInt(month as string)

    const rollovers = await prisma.monthlyRollover.findMany({ where })
    return res.status(200).json(rollovers)
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
