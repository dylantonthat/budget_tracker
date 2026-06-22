import type { VercelRequest, VercelResponse } from '@vercel/node'
import { Prisma } from '@prisma/client'
import { requireAuth } from './_auth.js'
import { prisma } from './_db.js'
import { getCompensationDefaults } from './_compensation.js'

const BUCKETS = ['needs', 'lifestyle', 'financial'] as const
const ROLES = ['emergency_fund', 'equity'] as const
const PLAID_KEYS = ['robinhood', 'roth_ira', 'k401', 'wells_fargo', 'chase', 'amex', 'discover'] as const

async function handleCategories(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'GET') {
    const categories = await prisma.budgetCategory.findMany({
      orderBy: [{ bucket: 'asc' }, { sortOrder: 'asc' }],
    })
    return res.status(200).json(categories)
  }

  if (req.method === 'POST') {
    const body = req.body as Record<string, unknown>
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    const bucket = typeof body.bucket === 'string' ? body.bucket : ''
    const monthlyTarget = typeof body.monthlyTarget === 'number' ? body.monthlyTarget : 0

    if (!name) return res.status(400).json({ error: 'Name is required' })
    if (!BUCKETS.includes(bucket as (typeof BUCKETS)[number])) {
      return res.status(400).json({ error: 'Invalid bucket' })
    }

    const maxSort = await prisma.budgetCategory.aggregate({ where: { bucket }, _max: { sortOrder: true } })

    try {
      const category = await prisma.budgetCategory.create({
        data: {
          name,
          bucket,
          monthlyTarget,
          isRollover: Boolean(body.isRollover),
          isBuffer: Boolean(body.isBuffer),
          color: typeof body.color === 'string' ? body.color : '#0066cc',
          sortOrder: (maxSort._max.sortOrder ?? 0) + 1,
          group: typeof body.group === 'string' ? body.group.trim() || null : null,
          billingDay: typeof body.billingDay === 'number' ? body.billingDay : null,
        },
      })
      return res.status(201).json(category)
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        return res.status(409).json({ error: 'A category with this name already exists' })
      }
      throw err
    }
  }

  if (req.method === 'PUT') {
    const { id, ...data } = req.body as { id: string } & Record<string, unknown>
    const category = await prisma.budgetCategory.update({ where: { id }, data })
    return res.status(200).json(category)
  }

  if (req.method === 'DELETE') {
    const { id } = req.query as { id: string }
    try {
      await prisma.budgetCategory.delete({ where: { id } })
      return res.status(204).end()
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
        return res.status(409).json({ error: 'Cannot delete — this category has transactions assigned to it' })
      }
      throw err
    }
  }

  return res.status(405).json({ error: 'Method not allowed' })
}

async function handleSavingsAccounts(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'GET') {
    const accounts = await prisma.savingsAccount.findMany({ orderBy: { sortOrder: 'asc' } })
    return res.status(200).json(accounts)
  }

  if (req.method === 'POST') {
    const body = req.body as Record<string, unknown>
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    if (!name) return res.status(400).json({ error: 'Name is required' })

    const role = typeof body.role === 'string' && ROLES.includes(body.role as (typeof ROLES)[number]) ? body.role : null
    const plaidKey = typeof body.plaidKey === 'string' && PLAID_KEYS.includes(body.plaidKey as (typeof PLAID_KEYS)[number]) ? body.plaidKey : null

    if (role) {
      const existing = await prisma.savingsAccount.findFirst({ where: { role } })
      if (existing) return res.status(409).json({ error: `An account with role "${role}" already exists` })
    }

    if (plaidKey) {
      const existing = await prisma.savingsAccount.findFirst({ where: { plaidKey } })
      if (existing) return res.status(409).json({ error: `An account with Plaid key "${plaidKey}" already exists` })
    }

    const maxSort = await prisma.savingsAccount.aggregate({ _max: { sortOrder: true } })

    try {
      const account = await prisma.savingsAccount.create({
        data: {
          name,
          hint: typeof body.hint === 'string' ? body.hint.trim() || null : null,
          sortOrder: (maxSort._max.sortOrder ?? 0) + 1,
          role,
          plaidKey,
        },
      })
      return res.status(201).json(account)
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        return res.status(409).json({ error: 'An account with this name already exists' })
      }
      throw err
    }
  }

  if (req.method === 'PUT') {
    const { id, ...raw } = req.body as { id: string } & Record<string, unknown>
    const data: Record<string, unknown> = {}

    if (typeof raw.name === 'string') data.name = raw.name.trim()
    if (typeof raw.hint === 'string') data.hint = raw.hint.trim() || null
    if (typeof raw.sortOrder === 'number') data.sortOrder = raw.sortOrder

    if (raw.role === null || raw.role === '') {
      data.role = null
    } else if (typeof raw.role === 'string' && ROLES.includes(raw.role as (typeof ROLES)[number])) {
      const existing = await prisma.savingsAccount.findFirst({ where: { role: raw.role, NOT: { id } } })
      if (existing) return res.status(409).json({ error: `An account with role "${raw.role}" already exists` })
      data.role = raw.role
    }

    if (raw.plaidKey === null || raw.plaidKey === '') {
      data.plaidKey = null
    } else if (typeof raw.plaidKey === 'string' && PLAID_KEYS.includes(raw.plaidKey as (typeof PLAID_KEYS)[number])) {
      const existing = await prisma.savingsAccount.findFirst({ where: { plaidKey: raw.plaidKey, NOT: { id } } })
      if (existing) return res.status(409).json({ error: `An account with Plaid key "${raw.plaidKey}" already exists` })
      data.plaidKey = raw.plaidKey
    }

    try {
      const account = await prisma.savingsAccount.update({ where: { id }, data })
      return res.status(200).json(account)
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        return res.status(409).json({ error: 'An account with this name already exists' })
      }
      throw err
    }
  }

  if (req.method === 'DELETE') {
    const { id } = req.query as { id: string }
    await prisma.savingsAccount.delete({ where: { id } })
    return res.status(204).end()
  }

  return res.status(405).json({ error: 'Method not allowed' })
}

async function handleHoldings(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })
  const [holdings, settings] = await Promise.all([
    prisma.investmentHolding.findMany({ orderBy: { currentValue: 'desc' } }),
    prisma.appSettings.findUnique({ where: { id: 'default' }, select: { portfolioTotalGain: true, portfolioCostBasis: true } }),
  ])
  return res.status(200).json({
    holdings,
    portfolioTotalGain: settings?.portfolioTotalGain ?? null,
    portfolioCostBasis: settings?.portfolioCostBasis ?? null,
  })
}

async function handleRollovers(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'GET') {
    const { year, month } = req.query
    const where: Record<string, unknown> = {}
    if (year) where.year = parseInt(year as string)
    if (month) where.month = parseInt(month as string)
    return res.status(200).json(await prisma.monthlyRollover.findMany({ where }))
  }

  if (req.method === 'POST') {
    const { year, month } = req.body as { year: number; month: number }
    const [categories, transactions, existingRollovers] = await Promise.all([
      prisma.budgetCategory.findMany({ where: { isRollover: true } }),
      prisma.transaction.findMany({
        where: { date: { gte: new Date(year, month - 1, 1), lt: new Date(year, month, 1) }, reviewed: true, hidden: false },
        include: { splits: true },
      }),
      prisma.monthlyRollover.findMany({ where: { year, month: month - 1 } }),
    ])
    const results = await Promise.all(
      categories.map(async (cat) => {
        const prev = existingRollovers.find((r) => r.categoryId === cat.id)
        const effectiveBalance = cat.monthlyTarget + (prev?.rolloverAmount ?? 0)
        const spent = transactions.flatMap((tx) => tx.splits).filter((s) => s.categoryId === cat.id).reduce((sum, s) => sum + s.amount, 0)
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

function serializeIncomeConfig(config: {
  id: string; year: number; taxJurisdiction: string; filingStatus: string; baseSalary: number
  k401Contribution: number; effectiveTaxRate: number; bonusDayOne: number; bonusAnniversary: number
  includeRSU: boolean; rsuAnnualValue: number; rsuCliffMonths: number
  employmentStartDate: Date | null; birthDate?: Date | null; rsuGrowthRate: number; salaryGrowthRate?: number
}) {
  return {
    ...config,
    employmentStartDate: config.employmentStartDate ? config.employmentStartDate.toISOString().split('T')[0] : null,
    birthDate: config.birthDate ? config.birthDate.toISOString().split('T')[0] : null,
  }
}

async function handleIncome(req: VercelRequest, res: VercelResponse) {
  const year = parseInt((req.query.year as string) || String(new Date().getFullYear()))

  if (req.method === 'GET') {
    const config = await prisma.incomeConfig.findUnique({ where: { year } })
    if (!config) return res.status(200).json({ id: '', year, ...getCompensationDefaults() })
    return res.status(200).json(serializeIncomeConfig(config))
  }

  if (req.method === 'PUT') {
    const { id: _id, year: _year, employmentStartDate, birthDate, ...rest } = req.body as Record<string, unknown>
    const payload = {
      ...rest, year,
      employmentStartDate: employmentStartDate ? new Date(employmentStartDate as string) : null,
      birthDate: birthDate ? new Date(birthDate as string) : null,
    }
    const config = await prisma.incomeConfig.upsert({ where: { year }, update: payload, create: payload })
    return res.status(200).json(serializeIncomeConfig(config))
  }

  return res.status(405).json({ error: 'Method not allowed' })
}

const balanceInclude = {
  balances: { include: { account: true }, orderBy: { account: { sortOrder: 'asc' as const } } },
}

async function handleSavings(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'GET') {
    return res.status(200).json(await prisma.savingsSnapshot.findMany({ orderBy: [{ year: 'desc' }, { month: 'desc' }], include: balanceInclude }))
  }

  if (req.method === 'PUT') {
    const { year, month, balances, efCapReached } = req.body as {
      year: number; month: number; efCapReached?: boolean; balances?: Array<{ accountId: string; balance: number }>
    }
    const snapshot = await prisma.savingsSnapshot.upsert({
      where: { year_month: { year, month } },
      update: { ...(efCapReached !== undefined ? { efCapReached } : {}) },
      create: { year, month, efCapReached: efCapReached ?? false },
      include: balanceInclude,
    })
    if (balances?.length) {
      await Promise.all(
        balances.map(({ accountId, balance }) =>
          prisma.savingsAccountBalance.upsert({
            where: { snapshotId_accountId: { snapshotId: snapshot.id, accountId } },
            update: { balance },
            create: { snapshotId: snapshot.id, accountId, balance },
          })
        )
      )
    }
    const updated = await prisma.savingsSnapshot.findUniqueOrThrow({ where: { id: snapshot.id }, include: balanceInclude })
    const needs = await prisma.budgetCategory.findMany({ where: { bucket: 'needs' } })
    const efTarget = needs.reduce((sum, c) => sum + c.monthlyTarget, 0) * 6
    const efRow = await prisma.savingsAccountBalance.findFirst({ where: { snapshotId: updated.id, account: { role: 'emergency_fund' } } })
    const efBalance = efRow?.balance ?? 0
    if (efBalance >= efTarget && !updated.efCapReached) {
      const ef = await prisma.budgetCategory.findFirst({ where: { name: 'Emergency Fund' } })
      const brokerage = await prisma.budgetCategory.findFirst({ where: { name: 'Brokerage' } })
      await Promise.all([
        ef && prisma.budgetCategory.update({ where: { id: ef.id }, data: { monthlyTarget: 0 } }),
        brokerage && prisma.budgetCategory.update({ where: { id: brokerage.id }, data: { monthlyTarget: { increment: 500 } } }),
        prisma.savingsSnapshot.update({ where: { id: updated.id }, data: { efCapReached: true } }),
      ])
      const final = await prisma.savingsSnapshot.findUniqueOrThrow({ where: { id: updated.id }, include: balanceInclude })
      return res.status(200).json({ ...final, milestoneTriggered: true })
    }
    return res.status(200).json(updated)
  }

  return res.status(405).json({ error: 'Method not allowed' })
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return

  const entity = req.query.entity as string

  if (entity === 'categories') return handleCategories(req, res)
  if (entity === 'savings-accounts') return handleSavingsAccounts(req, res)
  if (entity === 'holdings') return handleHoldings(req, res)
  if (entity === 'rollovers') return handleRollovers(req, res)
  if (entity === 'income') return handleIncome(req, res)
  if (entity === 'savings') return handleSavings(req, res)

  return res.status(404).json({ error: 'Not found' })
}
