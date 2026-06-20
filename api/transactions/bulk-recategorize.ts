import type { VercelRequest, VercelResponse } from '@vercel/node'
import { requireAuth } from '../_auth.js'
import { prisma } from '../_db.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const { merchantString, categoryId } = req.body as { merchantString: string; categoryId: string }

  if (!merchantString || !categoryId) {
    return res.status(400).json({ error: 'merchantString and categoryId are required' })
  }

  const transactions = await prisma.transaction.findMany({
    where: { merchant: merchantString },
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
