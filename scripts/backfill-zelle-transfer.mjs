import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const P2P_KEYWORDS = ['zelle', 'venmo', 'paypal', 'cash app', 'cashapp']

let transfer = await prisma.budgetCategory.findUnique({ where: { name: 'Transfer' } })
if (!transfer) {
  const maxSort = await prisma.budgetCategory.aggregate({
    where: { bucket: 'lifestyle' },
    _max: { sortOrder: true },
  })
  transfer = await prisma.budgetCategory.create({
    data: {
      name: 'Transfer',
      bucket: 'lifestyle',
      monthlyTarget: 0,
      color: '#8e8e93',
      sortOrder: (maxSort._max.sortOrder ?? 0) + 1,
    },
  })
  console.log('Created "Transfer" category (lifestyle bucket)')
}

const txs = await prisma.transaction.findMany({
  where: {
    OR: P2P_KEYWORDS.map((kw) => ({ merchant: { contains: kw, mode: 'insensitive' } })),
  },
  include: { splits: { include: { category: { select: { name: true } } } } },
})

const toUpdate = txs.filter((tx) =>
  tx.hidden || tx.splits.length === 0 || tx.splits.some((s) => s.category.name !== 'Transfer')
)

console.log(`P2P transactions: ${txs.length} found, ${toUpdate.length} need reclassification`)

for (const tx of toUpdate) {
  await prisma.$transaction([
    prisma.transactionSplit.deleteMany({ where: { transactionId: tx.id } }),
    prisma.transactionSplit.create({
      data: { transactionId: tx.id, categoryId: transfer.id, amount: tx.totalAmount },
    }),
    prisma.transaction.update({
      where: { id: tx.id },
      data: { reviewed: true, hidden: false },
    }),
  ])
}

console.log('Done')
await prisma.$disconnect()
