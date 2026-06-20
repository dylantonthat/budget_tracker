import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

let transferCategory = await prisma.budgetCategory.findUnique({ where: { name: 'Transfer' } })
if (!transferCategory) {
  const maxSort = await prisma.budgetCategory.aggregate({ where: { bucket: 'lifestyle' }, _max: { sortOrder: true } })
  transferCategory = await prisma.budgetCategory.create({
    data: {
      name: 'Transfer',
      bucket: 'lifestyle',
      monthlyTarget: 0,
      color: '#8e8e93',
      sortOrder: (maxSort._max.sortOrder ?? 0) + 1,
    },
  })
  console.log('Created "Transfer" category under Lifestyle')
}

const zelleTxs = await prisma.transaction.findMany({
  where: {
    reviewed: false,
    merchant: { contains: 'zelle', mode: 'insensitive' },
  },
  include: { splits: true },
})

console.log(`Found ${zelleTxs.length} unreviewed Zelle transactions`)

let updated = 0
for (const tx of zelleTxs) {
  await prisma.$transaction([
    prisma.transactionSplit.deleteMany({ where: { transactionId: tx.id } }),
    prisma.transactionSplit.create({
      data: { transactionId: tx.id, categoryId: transferCategory.id, amount: tx.totalAmount },
    }),
    prisma.transaction.update({
      where: { id: tx.id },
      data: { reviewed: true },
    }),
  ])
  updated++
}

console.log(`Done — ${updated} transactions assigned to Transfer`)
await prisma.$disconnect()
