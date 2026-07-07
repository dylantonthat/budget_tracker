import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const REFUND_MATCH_WINDOW_DAYS = 180

function normalizeMerchant(s) {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function merchantMatch(a, b) {
  const na = normalizeMerchant(a)
  const nb = normalizeMerchant(b)
  return na.includes(nb) || nb.includes(na)
}

const refunds = await prisma.transaction.findMany({
  where: { totalAmount: { lt: 0 }, linkedTransactionId: null, hidden: false, deletedAt: null },
  orderBy: { date: 'asc' },
})

let linked = 0

for (const refund of refunds) {
  const refundAmt = Math.abs(refund.totalAmount)
  const windowStart = new Date(refund.date.getTime() - REFUND_MATCH_WINDOW_DAYS * 24 * 60 * 60 * 1000)

  const candidates = await prisma.transaction.findMany({
    where: {
      totalAmount: { gte: refundAmt - 0.01, lte: refundAmt + 0.01 },
      date: { gte: windowStart, lte: refund.date },
      hidden: false,
      deletedAt: null,
      refunds: { none: {} },
    },
    orderBy: { date: 'desc' },
  })

  const match = candidates.find((c) => merchantMatch(c.merchant, refund.merchant))
  if (!match) continue

  await prisma.transaction.update({
    where: { id: refund.id },
    data: { linkedTransactionId: match.id },
  })
  linked++
  console.log(`Linked refund "${refund.merchant}" (${refund.date.toISOString().slice(0, 10)}) -> purchase (${match.date.toISOString().slice(0, 10)})`)
}

console.log(`Done. ${linked} of ${refunds.length} unlinked refunds matched.`)
await prisma.$disconnect()
