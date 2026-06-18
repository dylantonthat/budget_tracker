import type { VercelRequest, VercelResponse } from '@vercel/node'
import { requireAuth } from '../_auth.js'
import { prisma } from '../_db.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })

  const type = req.query.type as string

  // type=history — monthly spend totals over a lookback window
  if (type === 'history') {
    const lookbackMonths = Math.min(parseInt(req.query.lookbackMonths as string) || 12, 24)
    const now = new Date()
    const cutoff = new Date(now.getFullYear(), now.getMonth() - lookbackMonths, 1)

    const categories = await prisma.budgetCategory.findMany({
      where: { bucket: { in: ['needs', 'lifestyle'] } },
      select: { id: true },
    })
    const categoryIds = [...new Set(categories.map((c) => c.id))]

    const transactions = await prisma.transaction.findMany({
      where: {
        date: { gte: cutoff },
        reviewed: true,
        splits: { some: { categoryId: { in: categoryIds } } },
      },
      select: {
        date: true,
        splits: {
          where: { categoryId: { in: categoryIds } },
          select: { amount: true },
        },
      },
    })

    const buckets = new Map<string, { year: number; month: number; total: number }>()
    for (const tx of transactions) {
      const d = new Date(tx.date)
      const year = d.getFullYear()
      const month = d.getMonth() + 1
      const key = `${year}-${month}`
      if (!buckets.has(key)) buckets.set(key, { year, month, total: 0 })
      const splitTotal = tx.splits.reduce((s, sp) => s + sp.amount, 0)
      buckets.get(key)!.total += splitTotal
    }

    const currentKey = `${now.getFullYear()}-${now.getMonth() + 1}`
    const result = [...buckets.values()]
      .filter((b) => `${b.year}-${b.month}` !== currentKey)
      .sort((a, b) => a.year !== b.year ? a.year - b.year : a.month - b.month)

    return res.status(200).json(result)
  }

  // type=annual — spending by bucket and month for a full year
  if (type === 'annual') {
    const year = parseInt(req.query.year as string)
    if (!year) return res.status(400).json({ error: 'year required' })

    const start = new Date(year, 0, 1)
    const end = new Date(year + 1, 0, 1)

    const categories = await prisma.budgetCategory.findMany({ select: { id: true, bucket: true } })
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

  // type=monthly — totals by category for a specific month
  if (type === 'monthly') {
    const year = parseInt(req.query.year as string)
    const month = parseInt(req.query.month as string)
    if (!year || !month) return res.status(400).json({ error: 'year and month required' })

    const start = new Date(year, month - 1, 1)
    const end = new Date(year, month, 1)

    const splits = await prisma.transactionSplit.findMany({
      where: { transaction: { date: { gte: start, lt: end }, reviewed: true } },
      select: { categoryId: true, amount: true },
    })

    const totals = new Map<string, number>()
    for (const s of splits) {
      totals.set(s.categoryId, (totals.get(s.categoryId) ?? 0) + s.amount)
    }

    return res.status(200).json([...totals.entries()].map(([categoryId, total]) => ({ categoryId, total })))
  }

  return res.status(400).json({ error: 'Unknown aggregate type' })
}
