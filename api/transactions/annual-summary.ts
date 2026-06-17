import type { VercelRequest, VercelResponse } from '@vercel/node'
import { requireAuth } from '../_auth.js'
import { prisma } from '../_db.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })

  const year = parseInt(req.query.year as string)
  if (!year) return res.status(400).json({ error: 'year required' })

  const start = new Date(year, 0, 1)
  const end = new Date(year + 1, 0, 1)

  const categories = await prisma.budgetCategory.findMany({
    select: { id: true, bucket: true },
  })
  const bucketById = new Map(categories.map((c) => [c.id, c.bucket]))

  const splits = await prisma.transactionSplit.findMany({
    where: { transaction: { date: { gte: start, lt: end }, reviewed: true } },
    select: { categoryId: true, amount: true, transaction: { select: { date: true } } },
  })

  type Row = { bucket: string; month: number; total: number }
  const map = new Map<string, Row>()

  for (const s of splits) {
    const bucket = bucketById.get(s.categoryId)
    if (!bucket) continue
    const month = new Date(s.transaction.date).getMonth() + 1
    const key = `${bucket}-${month}`
    if (!map.has(key)) map.set(key, { bucket, month, total: 0 })
    map.get(key)!.total += s.amount
  }

  return res.status(200).json([...map.values()].sort((a, b) => a.month - b.month || a.bucket.localeCompare(b.bucket)))
}
