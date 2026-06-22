import type { VercelRequest, VercelResponse } from '@vercel/node'
import { requireAuth } from '../_auth.js'
import { prisma } from '../_db.js'

async function handleAggregate(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })

  const type = req.query.type as string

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
      where: { date: { gte: cutoff }, reviewed: true, hidden: false, splits: { some: { categoryId: { in: categoryIds } } } },
      select: { date: true, splits: { where: { categoryId: { in: categoryIds } }, select: { amount: true } } },
    })
    const buckets = new Map<string, { year: number; month: number; total: number }>()
    for (const tx of transactions) {
      const d = new Date(tx.date)
      const year = d.getFullYear()
      const month = d.getMonth() + 1
      const key = `${year}-${month}`
      if (!buckets.has(key)) buckets.set(key, { year, month, total: 0 })
      buckets.get(key)!.total += tx.splits.reduce((s, sp) => s + sp.amount, 0)
    }
    const currentKey = `${now.getFullYear()}-${now.getMonth() + 1}`
    return res.status(200).json(
      [...buckets.values()]
        .filter((b) => `${b.year}-${b.month}` !== currentKey)
        .sort((a, b) => a.year !== b.year ? a.year - b.year : a.month - b.month)
    )
  }

  if (type === 'annual') {
    const year = parseInt(req.query.year as string)
    if (!year) return res.status(400).json({ error: 'year required' })
    const start = new Date(year, 0, 1)
    const end = new Date(year + 1, 0, 1)
    const categories = await prisma.budgetCategory.findMany({ select: { id: true, bucket: true } })
    const bucketById = new Map(categories.map((c) => [c.id, c.bucket]))
    const splits = await prisma.transactionSplit.findMany({
      where: { transaction: { date: { gte: start, lt: end }, reviewed: true, hidden: false } },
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

  if (type === 'monthly') {
    const year = parseInt(req.query.year as string)
    const month = parseInt(req.query.month as string)
    if (!year || !month) return res.status(400).json({ error: 'year and month required' })
    const splits = await prisma.transactionSplit.findMany({
      where: { transaction: { date: { gte: new Date(year, month - 1, 1), lt: new Date(year, month, 1) }, reviewed: true, hidden: false } },
      select: { categoryId: true, amount: true },
    })
    const totals = new Map<string, number>()
    for (const s of splits) totals.set(s.categoryId, (totals.get(s.categoryId) ?? 0) + s.amount)
    return res.status(200).json([...totals.entries()].map(([categoryId, total]) => ({ categoryId, total })))
  }

  return res.status(400).json({ error: 'Unknown aggregate type' })
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return

  const { id } = req.query as { id: string }

  if (id === 'aggregate') return handleAggregate(req, res)

  if (req.method === 'PUT') {
    const { splits, ...txData } = req.body as {
      splits?: Array<{ categoryId: string; amount: number }>
    } & Record<string, unknown>

    // Detect if the user changed the category vs. the current split
    let isUserOverridden: boolean | undefined
    if (splits && splits.length > 0) {
      const existing = await prisma.transactionSplit.findFirst({
        where: { transactionId: id },
        select: { categoryId: true },
      })
      if (existing && existing.categoryId !== splits[0].categoryId) {
        isUserOverridden = true
      }
    }

    await prisma.transactionSplit.deleteMany({ where: { transactionId: id } })

    const transaction = await prisma.transaction.update({
      where: { id },
      data: {
        ...(txData as Parameters<typeof prisma.transaction.update>[0]['data']),
        ...(isUserOverridden !== undefined && { isUserOverridden }),
        ...(splits && {
          splits: {
            create: splits.map((s) => ({ categoryId: s.categoryId, amount: s.amount })),
          },
        }),
      },
      include: { splits: { include: { category: true } } },
    })

    // Upsert a CategoryRule so future syncs respect this override
    if (isUserOverridden && splits && splits.length > 0) {
      const newCategoryId = splits[0].categoryId
      const keyword = transaction.merchant.replace(/\s*#\d+.*$/, '').replace(/\*.*$/, '').replace(/\s+\d+.*$/, '').trim().toLowerCase()

      await prisma.categoryRule.upsert({
        where: { merchantString: keyword },
        create: { merchantString: keyword, targetCategoryId: newCategoryId },
        update: { targetCategoryId: newCategoryId },
      })

      // Auto-apply to all other unreviewed transactions from the same merchant
      const otherUnreviewed = await prisma.transaction.findMany({
        where: { merchant: transaction.merchant, reviewed: false, hidden: false, id: { not: id } },
        select: { id: true, totalAmount: true },
      })
      for (const tx of otherUnreviewed) {
        await prisma.transactionSplit.deleteMany({ where: { transactionId: tx.id } })
        await prisma.transactionSplit.create({
          data: { transactionId: tx.id, categoryId: newCategoryId, amount: tx.totalAmount },
        })
        await prisma.transaction.update({
          where: { id: tx.id },
          data: { reviewed: true, isUserOverridden: true },
        })
      }

      // Find already-reviewed transactions from same merchant with a different category
      const conflicting = await prisma.transaction.findMany({
        where: {
          merchant: transaction.merchant,
          reviewed: true,
          hidden: false,
          id: { not: id },
          splits: { none: { categoryId: newCategoryId } },
        },
        include: {
          splits: { include: { category: true }, orderBy: { amount: 'desc' }, take: 1 },
        },
        orderBy: { date: 'desc' },
      })

      return res.status(200).json({
        ...transaction,
        _meta: {
          retroactiveCount: otherUnreviewed.length,
          conflicting: conflicting.map((tx) => ({
            id: tx.id,
            merchant: tx.merchant,
            totalAmount: tx.totalAmount,
            date: tx.date,
            currentCategoryName: tx.splits[0]?.category?.name ?? 'Unknown',
          })),
        },
      })
    }

    return res.status(200).json(transaction)
  }

  if (req.method === 'DELETE') {
    await prisma.transaction.update({ where: { id }, data: { hidden: true, deletedAt: new Date() } })
    return res.status(204).end()
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
