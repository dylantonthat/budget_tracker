import type { VercelRequest, VercelResponse } from '@vercel/node'
import { requireAuth } from '../_auth.js'
import { prisma } from '../_db.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return

  const { id } = req.query as { id: string }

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

      await prisma.categoryRule.upsert({
        where: { merchantString: transaction.merchant },
        create: { merchantString: transaction.merchant, targetCategoryId: newCategoryId },
        update: { targetCategoryId: newCategoryId },
      })

      // Auto-apply to all other unreviewed transactions from the same merchant
      const otherUnreviewed = await prisma.transaction.findMany({
        where: { merchant: transaction.merchant, reviewed: false, id: { not: id } },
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
    await prisma.transaction.delete({ where: { id } })
    return res.status(204).end()
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
