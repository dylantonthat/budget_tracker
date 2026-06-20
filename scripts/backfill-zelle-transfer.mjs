import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

// P2P service definitions: name → merchant keyword
const PEER_SERVICES = [
  { name: 'Zelle',    keyword: 'zelle'    },
  { name: 'Venmo',    keyword: 'venmo'    },
  { name: 'PayPal',   keyword: 'paypal'   },
  { name: 'Cash App', keyword: 'cash app' },
]

// Ensure each P2P category exists (financial bucket, $0 target, grey)
async function ensureCategory(name) {
  const existing = await prisma.budgetCategory.findUnique({ where: { name } })
  if (existing) return existing

  const maxSort = await prisma.budgetCategory.aggregate({
    where: { bucket: 'financial' },
    _max: { sortOrder: true },
  })
  const created = await prisma.budgetCategory.create({
    data: {
      name,
      bucket: 'financial',
      monthlyTarget: 0,
      color: '#8e8e93',
      sortOrder: (maxSort._max.sortOrder ?? 0) + 1,
    },
  })
  console.log(`  Created category "${name}" (financial bucket)`)
  return created
}

for (const { name, keyword } of PEER_SERVICES) {
  const category = await ensureCategory(name)

  const txs = await prisma.transaction.findMany({
    where: { merchant: { contains: keyword, mode: 'insensitive' } },
    include: { splits: { include: { category: { select: { name: true } } } } },
  })

  const toUpdate = txs.filter((tx) =>
    tx.splits.some((s) => s.category.name !== name)
  )

  console.log(`${name}: ${txs.length} found, ${toUpdate.length} need reclassification`)

  for (const tx of toUpdate) {
    await prisma.$transaction([
      prisma.transactionSplit.deleteMany({ where: { transactionId: tx.id } }),
      prisma.transactionSplit.create({
        data: { transactionId: tx.id, categoryId: category.id, amount: tx.totalAmount },
      }),
      prisma.transaction.update({
        where: { id: tx.id },
        data: { reviewed: true },
      }),
    ])
  }
}

console.log('Done')
await prisma.$disconnect()
