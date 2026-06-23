import { PrismaClient } from '@prisma/client'
import { readFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const prisma = new PrismaClient()

const __dirname = dirname(fileURLToPath(import.meta.url))

function loadCompensation() {
  const path = join(__dirname, '../config/compensation.json')
  return JSON.parse(readFileSync(path, 'utf-8')) as {
    taxJurisdiction: string
    filingStatus: string
    effectiveTaxRate: number
    baseSalary: number
    k401Contribution: number
    bonusDayOne: number
    bonusAnniversary: number
    rsuAnnualValue: number
    rsuCliffMonths: number
    employmentStartDate: string
    includeRSU: boolean
    rsuGrowthRate: number
  }
}

function loadBudget() {
  const path = join(__dirname, '../config/budget.json')
  return JSON.parse(readFileSync(path, 'utf-8')) as {
    removeCategories?: string[]
    renameCategories?: Array<{ from: string; to: string }>
    categories: Array<{
      name: string
      bucket: string
      monthlyTarget: number
      isRollover: boolean
      isBuffer: boolean
      color: string
      sortOrder: number
      group?: string | null
    }>
  }
}

function loadSavings() {
  const path = join(__dirname, '../config/savings.json')
  return JSON.parse(readFileSync(path, 'utf-8')) as {
    accounts: Array<{
      name: string
      hint?: string
      sortOrder: number
      role?: string
      plaidKey?: string
    }>
    balances: Record<string, number>
  }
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

  for (const { from, to } of budget.renameCategories ?? []) {
    const fromCat = await prisma.budgetCategory.findUnique({ where: { name: from } })
    const toCat = await prisma.budgetCategory.findUnique({ where: { name: to } })
    if (!fromCat) continue

    if (toCat) {
      // Merge: reassign splits from the old category to the existing target, then delete old
      await prisma.transactionSplit.updateMany({ where: { categoryId: fromCat.id }, data: { categoryId: toCat.id } })
      await prisma.budgetCategory.delete({ where: { id: fromCat.id } })
      console.log(`Merged category "${from}" into existing "${to}"`)
    } else {
      await prisma.budgetCategory.update({ where: { id: fromCat.id }, data: { name: to } })
      console.log(`Renamed category "${from}" to "${to}"`)
    }
  }

  for (const name of budget.removeCategories ?? []) {
    const existing = await prisma.budgetCategory.findUnique({ where: { name } })
    if (existing) {
      try {
        await prisma.budgetCategory.delete({ where: { name } })
        console.log(`Removed category: ${name}`)
      } catch {
        console.log(`Skipped removing category "${name}" — still referenced by transactions`)
      }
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

  for (const account of savings.accounts) {
    const existing = account.role
      ? await prisma.savingsAccount.findFirst({ where: { role: account.role } })
      : await prisma.savingsAccount.findUnique({ where: { name: account.name } })

    if (existing) {
      await prisma.savingsAccount.update({
        where: { id: existing.id },
        data: {
          name: account.name,
          hint: account.hint ?? null,
          sortOrder: account.sortOrder,
          role: account.role ?? null,
          plaidKey: account.plaidKey ?? null,
        },
      })
    } else {
      await prisma.savingsAccount.create({
        data: {
          name: account.name,
          hint: account.hint ?? null,
          sortOrder: account.sortOrder,
          role: account.role ?? null,
          plaidKey: account.plaidKey ?? null,
        },
      })
    }
  }

  const accountRecords = await prisma.savingsAccount.findMany()
  const accountByName = Object.fromEntries(accountRecords.map((a) => [a.name, a]))

  let snapshot = await prisma.savingsSnapshot.findUnique({
    where: { year_month: { year: currentYear, month: currentMonth } },
  })

  if (!snapshot) {
    snapshot = await prisma.savingsSnapshot.create({
      data: { year: currentYear, month: currentMonth, efCapReached: false },
    })
    console.log('Created savings snapshot for current month')
  }

  for (const [name, balance] of Object.entries(savings.balances)) {
    const account = accountByName[name]
    if (!account) continue
    await prisma.savingsAccountBalance.upsert({
      where: {
        snapshotId_accountId: { snapshotId: snapshot.id, accountId: account.id },
      },
      update: { balance },
      create: { snapshotId: snapshot.id, accountId: account.id, balance },
    })
  }

  console.log('Seed complete.')
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
