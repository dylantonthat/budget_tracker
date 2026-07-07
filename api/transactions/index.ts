import type { VercelRequest, VercelResponse } from '@vercel/node'
import { requireAuth } from '../_auth.js'
import { prisma } from '../_db.js'
import { linkRefundIfMatch } from '../_refundLinker.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return

  if (req.method === 'GET') {
    const { year, month, reviewed, bounds, hidden } = req.query

    if (bounds === 'true') {
      const [earliest, latest] = await Promise.all([
        prisma.transaction.findFirst({ where: { hidden: false }, orderBy: { date: 'asc' }, select: { date: true } }),
        prisma.transaction.findFirst({ where: { hidden: false }, orderBy: { date: 'desc' }, select: { date: true } }),
      ])
      return res.status(200).json({
        min: earliest?.date ?? null,
        max: latest?.date ?? null,
      })
    }

    if (hidden === 'true') {
      const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
      await prisma.transaction.deleteMany({ where: { hidden: true, deletedAt: { lt: cutoff } } })
    }

    const where: Record<string, unknown> = { hidden: hidden === 'true' ? true : false }

    if (reviewed !== undefined) {
      where.reviewed = reviewed === 'true'
    }

    const include = { splits: { include: { category: true } } }

    if (year && month) {
      const y = parseInt(year as string)
      const m = parseInt(month as string)
      const gte = new Date(y, m - 1, 1)
      const lt = new Date(y, m, 1)

      // A refund linked to a purchase counts toward the purchase's month, not its own
      // posting month — so it's excluded from the plain date-range query here and
      // pulled in separately via its linked purchase's date below.
      const [ownMonth, linkedRefunds] = await Promise.all([
        prisma.transaction.findMany({
          where: { ...where, date: { gte, lt }, linkedTransactionId: null },
          include,
        }),
        prisma.transaction.findMany({
          where: { ...where, linkedTransaction: { date: { gte, lt } } },
          include,
        }),
      ])

      const transactions = [...ownMonth, ...linkedRefunds].sort(
        (a, b) => b.date.getTime() - a.date.getTime(),
      )

      return res.status(200).json(transactions)
    }

    const transactions = await prisma.transaction.findMany({
      where,
      include,
      orderBy: { date: 'desc' },
    })

    return res.status(200).json(transactions)
  }

  if (req.method === 'POST') {
    if (req.query.bulk === 'recategorize') {
      const { merchantString, categoryId } = req.body as { merchantString: string; categoryId: string }
      if (!merchantString || !categoryId) {
        return res.status(400).json({ error: 'merchantString and categoryId are required' })
      }
      const transactions = await prisma.transaction.findMany({
        where: { merchant: merchantString, hidden: false },
        select: { id: true, totalAmount: true },
      })
      for (const tx of transactions) {
        await prisma.transactionSplit.deleteMany({ where: { transactionId: tx.id } })
        await prisma.transactionSplit.create({
          data: { transactionId: tx.id, categoryId, amount: tx.totalAmount },
        })
        await prisma.transaction.update({
          where: { id: tx.id },
          data: { reviewed: true, isUserOverridden: true },
        })
      }
      return res.status(200).json({ updated: transactions.length })
    }

    const { splits, ...txData } = req.body as {
      splits: Array<{ categoryId: string; amount: number }>
    } & Record<string, unknown>

    const transaction = await prisma.transaction.create({
      data: {
        ...(txData as Parameters<typeof prisma.transaction.create>[0]['data']),
        splits: {
          create: splits.map((s) => ({
            categoryId: s.categoryId,
            amount: s.amount,
          })),
        },
      },
      include: { splits: { include: { category: true } } },
    })

    if (transaction.totalAmount < 0) {
      await linkRefundIfMatch(transaction)
    }

    return res.status(201).json(transaction)
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
