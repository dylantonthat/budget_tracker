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
      await prisma.categoryRule.upsert({
        where: { merchantString: transaction.merchant },
        create: {
          merchantString: transaction.merchant,
          targetCategoryId: splits[0].categoryId,
        },
        update: {
          targetCategoryId: splits[0].categoryId,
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
