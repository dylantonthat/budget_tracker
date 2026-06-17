import type { VercelRequest, VercelResponse } from '@vercel/node'
import { requireAuth } from '../_auth.js'
import { prisma } from '../_db.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })

  const lookbackMonths = Math.min(parseInt(req.query.lookbackMonths as string) || 12, 24)

  const now = new Date()
  const cutoff = new Date(now.getFullYear(), now.getMonth() - lookbackMonths, 1)

  // Get all needs/lifestyle categories
  const categories = await prisma.budgetCategory.findMany({
    where: { bucket: { in: ['needs', 'lifestyle'] } },
    select: { id: true },
  })
  const categoryIds = new Set(categories.map((c) => c.id))

  // Fetch all reviewed transactions with splits in the lookback window
  const transactions = await prisma.transaction.findMany({
    where: {
      date: { gte: cutoff },
      reviewed: true,
      splits: { some: { categoryId: { in: [...categoryIds] } } },
    },
    select: {
      date: true,
      splits: {
        where: { categoryId: { in: [...categoryIds] } },
        select: { amount: true },
      },
    },
  })

  // Aggregate by year/month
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

  // Return sorted oldest → newest, only complete months (exclude current partial month)
  const currentKey = `${now.getFullYear()}-${now.getMonth() + 1}`
  const result = [...buckets.values()]
    .filter((b) => `${b.year}-${b.month}` !== currentKey)
    .sort((a, b) => a.year !== b.year ? a.year - b.year : a.month - b.month)

  return res.status(200).json(result)
}
