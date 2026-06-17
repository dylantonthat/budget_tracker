import type { VercelRequest, VercelResponse } from '@vercel/node'
import { requireAuth } from '../_auth.js'
import { prisma } from '../_db.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })

  const year = parseInt(req.query.year as string)
  const month = parseInt(req.query.month as string)
  if (!year || !month) return res.status(400).json({ error: 'year and month required' })

  const start = new Date(year, month - 1, 1)
  const end = new Date(year, month, 1)

  const splits = await prisma.transactionSplit.findMany({
    where: {
      transaction: { date: { gte: start, lt: end }, reviewed: true },
    },
    select: { categoryId: true, amount: true },
  })

  const totals = new Map<string, number>()
  for (const s of splits) {
    totals.set(s.categoryId, (totals.get(s.categoryId) ?? 0) + s.amount)
  }

  return res.status(200).json(
    [...totals.entries()].map(([categoryId, total]) => ({ categoryId, total }))
  )
}
