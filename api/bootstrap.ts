import type { VercelRequest, VercelResponse } from '@vercel/node'
import { requireAuth } from './_auth.js'
import { prisma } from './_db.js'
import { getCompensationDefaults } from './_compensation.js'

const balanceInclude = {
  balances: {
    include: { account: true },
    orderBy: { account: { sortOrder: 'asc' as const } },
  },
}

function serializeIncomeConfig(config: {
  id: string
  year: number
  taxJurisdiction: string
  filingStatus: string
  baseSalary: number
  k401Contribution: number
  effectiveTaxRate: number
  bonusDayOne: number
  bonusAnniversary: number
  includeRSU: boolean
  rsuAnnualValue: number
  rsuCliffMonths: number
  employmentStartDate: Date | null
  rsuGrowthRate: number
}) {
  return {
    ...config,
    employmentStartDate: config.employmentStartDate
      ? config.employmentStartDate.toISOString().split('T')[0]
      : null,
  }
}

function defaultsForYear(year: number) {
  const defaults = getCompensationDefaults()
  return {
    id: '',
    year,
    ...defaults,
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const now = new Date()
  const year = parseInt((req.query.year as string) || String(now.getFullYear()))
  const month = parseInt((req.query.month as string) || String(now.getMonth() + 1))

  const [incomeRow, categories, rollovers, savings, savingsAccounts, transactions] = await Promise.all([
    prisma.incomeConfig.findUnique({ where: { year } }),
    prisma.budgetCategory.findMany({
      orderBy: [{ bucket: 'asc' }, { sortOrder: 'asc' }],
    }),
    prisma.monthlyRollover.findMany(),
    prisma.savingsSnapshot.findMany({
      orderBy: [{ year: 'desc' }, { month: 'desc' }],
      include: balanceInclude,
    }),
    prisma.savingsAccount.findMany({ orderBy: { sortOrder: 'asc' } }),
    prisma.transaction.findMany({
      where: {
        reviewed: true,
        hidden: false,
        date: {
          gte: new Date(year, month - 1, 1),
          lt: new Date(year, month, 1),
        },
      },
      include: {
        splits: { include: { category: true } },
      },
      orderBy: { date: 'desc' },
    }),
  ])

  const income = incomeRow ? serializeIncomeConfig(incomeRow) : defaultsForYear(year)

  return res.status(200).json({
    income,
    categories,
    rollovers,
    savings,
    savingsAccounts,
    transactions,
  })
}
