// Deletes CSV-imported transactions that overlap with Plaid's coverage window.
// Usage: node scripts/dedup-discover-csv.mjs [institution] [YYYY-MM-DD]
// institution: discover | wf | chase | amex (default: discover)
// Default since date: 3 months ago from today.

import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const PREFIXES = { discover: 'import_discover_', wf: 'import_wf_', chase: 'import_chase_', amex: 'import_amex_' }

const institutionArg = process.argv[2] && !process.argv[2].match(/^\d/) ? process.argv[2] : 'discover'
const sinceArg = process.argv.find((a) => a.match(/^\d{4}-\d{2}-\d{2}$/))

const prefix = PREFIXES[institutionArg]
if (!prefix) {
  console.error(`Unknown institution: ${institutionArg}. Use: ${Object.keys(PREFIXES).join(', ')}`)
  process.exit(1)
}

const since = sinceArg ? new Date(sinceArg) : (() => {
  const d = new Date()
  d.setMonth(d.getMonth() - 3)
  return d
})()

if (isNaN(since.getTime())) {
  console.error(`Invalid date: ${sinceArg}`)
  process.exit(1)
}

console.log(`Deleting CSV-imported ${institutionArg} transactions on or after ${since.toISOString().slice(0, 10)}...`)

const preview = await prisma.transaction.findMany({
  where: {
    plaidTxId: { startsWith: prefix },
    date: { gte: since },
  },
  select: { id: true, date: true, merchant: true, totalAmount: true },
  orderBy: { date: 'asc' },
})

if (preview.length === 0) {
  console.log('No matching transactions found.')
  await prisma.$disconnect()
  process.exit(0)
}

console.log(`\nFound ${preview.length} transactions to delete:`)
for (const tx of preview.slice(0, 10)) {
  console.log(`  ${tx.date.toISOString().slice(0, 10)}  $${tx.totalAmount.toFixed(2).padStart(8)}  ${tx.merchant}`)
}
if (preview.length > 10) console.log(`  ... and ${preview.length - 10} more`)

const result = await prisma.transaction.deleteMany({
  where: {
    plaidTxId: { startsWith: prefix },
    date: { gte: since },
  },
})

console.log(`\nDone — deleted ${result.count} transactions.`)
await prisma.$disconnect()
