import { prisma } from './_db.js'

const REFUND_MATCH_WINDOW_DAYS = 180

function normalizeMerchant(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function merchantMatch(a: string, b: string) {
  const na = normalizeMerchant(a)
  const nb = normalizeMerchant(b)
  return na.includes(nb) || nb.includes(na)
}

/** If `refund` (a negative-amount transaction) matches an unlinked earlier purchase by amount + merchant, persist the link. */
export async function linkRefundIfMatch(refund: { id: string; merchant: string; totalAmount: number; date: Date }) {
  if (refund.totalAmount >= 0) return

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
  if (!match) return

  await prisma.transaction.update({
    where: { id: refund.id },
    data: { linkedTransactionId: match.id },
  })
}
