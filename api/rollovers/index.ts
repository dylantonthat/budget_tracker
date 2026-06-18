import type { VercelRequest, VercelResponse } from '@vercel/node'
import { requireAuth } from '../_auth.js'
import { prisma } from '../_db.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return

  if (req.method === 'GET') {
    const { year, month } = req.query
    const where: Record<string, unknown> = {}
    if (year) where.year = parseInt(year as string)
    if (month) where.month = parseInt(month as string)

    const rollovers = await prisma.monthlyRollover.findMany({ where })
    return res.status(200).json(rollovers)
  }

  if (req.method === 'POST') {
    const { year, month } = req.body as { year: number; month: number }

    const [categories, transactions, existingRollovers] = await Promise.all([
      prisma.budgetCategory.findMany({ where: { isRollover: true } }),
      prisma.transaction.findMany({
        where: {
          date: { gte: new Date(year, month - 1, 1), lt: new Date(year, month, 1) },
          reviewed: true,
        },
        include: { splits: true },
      }),
      prisma.monthlyRollover.findMany({ where: { year, month: month - 1 } }),
    ])

    const results = await Promise.all(
      categories.map(async (cat) => {
        const prev = existingRollovers.find((r) => r.categoryId === cat.id)
        const effectiveBalance = cat.monthlyTarget + (prev?.rolloverAmount ?? 0)

        const spent = transactions
          .flatMap((tx) => tx.splits)
          .filter((s) => s.categoryId === cat.id)
          .reduce((sum, s) => sum + s.amount, 0)

        const rolloverAmount = effectiveBalance - spent

        return prisma.monthlyRollover.upsert({
          where: { categoryId_year_month: { categoryId: cat.id, year, month } },
          update: { rolloverAmount },
          create: { categoryId: cat.id, year, month, rolloverAmount },
        })
      })
    )

    return res.status(200).json({ closed: results.length, rollovers: results })
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
