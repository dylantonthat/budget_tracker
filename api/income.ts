import type { VercelRequest, VercelResponse } from '@vercel/node'
import { requireAuth } from './_auth.js'
import { prisma } from './_db.js'
import { getCompensationDefaults } from './_compensation.js'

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
  birthDate?: Date | null
  rsuGrowthRate: number
  salaryGrowthRate?: number
}) {
  return {
    ...config,
    employmentStartDate: config.employmentStartDate
      ? config.employmentStartDate.toISOString().split('T')[0]
      : null,
    birthDate: config.birthDate
      ? config.birthDate.toISOString().split('T')[0]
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

  const year = parseInt((req.query.year as string) || String(new Date().getFullYear()))

  if (req.method === 'GET') {
    const config = await prisma.incomeConfig.findUnique({ where: { year } })
    if (!config) {
      return res.status(200).json(defaultsForYear(year))
    }
    return res.status(200).json(serializeIncomeConfig(config))
  }

  if (req.method === 'PUT') {
    const data = req.body as Record<string, unknown>
    const {
      id: _id,
      year: _year,
      employmentStartDate,
      birthDate,
      ...rest
    } = data

    const payload = {
      ...rest,
      year,
      employmentStartDate: employmentStartDate
        ? new Date(employmentStartDate as string)
        : null,
      birthDate: birthDate
        ? new Date(birthDate as string)
        : null,
    }

    const config = await prisma.incomeConfig.upsert({
      where: { year },
      update: payload,
      create: payload,
    })
    return res.status(200).json(serializeIncomeConfig(config))
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
