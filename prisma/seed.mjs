import { PrismaClient } from '@prisma/client'
import { readFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const prisma = new PrismaClient()
const __dirname = dirname(fileURLToPath(import.meta.url))

function loadCompensation() {
  const path = join(__dirname, '../config/compensation.json')
  return JSON.parse(readFileSync(path, 'utf-8'))
}

function loadBudget() {
  const path = join(__dirname, '../config/budget.json')
  return JSON.parse(readFileSync(path, 'utf-8'))
}

function loadSavings() {
  const path = join(__dirname, '../config/savings.json')
  return JSON.parse(readFileSync(path, 'utf-8'))
}

async function main() {
  console.log('Seeding compensation and budget categories...')

  const compensation = loadCompensation()
  const budget = loadBudget()
  const savings = loadSavings()
  const currentYear = new Date().getFullYear()
  const currentMonth = new Date().getMonth() + 1

  const incomeData = {
    taxJurisdiction: compensation.taxJurisdiction,
    filingStatus: compensation.filingStatus,
    effectiveTaxRate: compensation.effectiveTaxRate,
    baseSalary: compensation.baseSalary,
    k401Contribution: compensation.k401Contribution,
    bonusDayOne: compensation.bonusDayOne,
    bonusAnniversary: compensation.bonusAnniversary,
    includeRSU: compensation.includeRSU,
    rsuAnnualValue: compensation.rsuAnnualValue,
    rsuCliffMonths: compensation.rsuCliffMonths,
    employmentStartDate: new Date(compensation.employmentStartDate),
    rsuGrowthRate: compensation.rsuGrowthRate,
  }

  await prisma.incomeConfig.upsert({
    where: { year: currentYear },
    update: incomeData,
    create: { year: currentYear, ...incomeData },
  })

  for (const name of budget.removeCategories ?? []) {
    const existing = await prisma.budgetCategory.findUnique({ where: { name } })
    if (existing) {
      await prisma.budgetCategory.delete({ where: { name } })
      console.log(`Removed category: ${name}`)
    }
  }

  for (const cat of budget.categories) {
    await prisma.budgetCategory.upsert({
      where: { name: cat.name },
      update: {
        bucket: cat.bucket,
        monthlyTarget: cat.monthlyTarget,
        isRollover: cat.isRollover,
        isBuffer: cat.isBuffer,
        color: cat.color,
        sortOrder: cat.sortOrder,
        group: cat.group ?? null,
      },
      create: { ...cat, group: cat.group ?? null },
    })
  }

  const existingSnapshot = await prisma.savingsSnapshot.findUnique({
    where: { year_month: { year: currentYear, month: currentMonth } },
  })
  if (!existingSnapshot) {
    await prisma.savingsSnapshot.create({
      data: {
        year: currentYear,
        month: currentMonth,
        ...savings,
        efCapReached: false,
      },
    })
    console.log('Created savings snapshot for current month')
  }

  const cats = await prisma.budgetCategory.findMany()
  const needs = cats.filter((c) => c.bucket === 'needs').reduce((s, c) => s + c.monthlyTarget, 0)
  const financial = cats.filter((c) => c.bucket === 'financial').reduce((s, c) => s + c.monthlyTarget, 0)
  const lifestyle = cats.filter((c) => c.bucket === 'lifestyle').reduce((s, c) => s + c.monthlyTarget, 0)
  const names = cats.map((c) => c.name).sort()

  console.log('Seed complete.')
  console.log({ count: cats.length, needs, lifestyle, financial, fixed: needs + financial, names })
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
