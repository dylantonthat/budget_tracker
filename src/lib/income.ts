import type { IncomeConfig, IncomeResult } from '@/types'

function monthsSinceStart(startDate: string | null): number {
  if (!startDate) return 0
  const start = new Date(startDate)
  const now = new Date()
  return (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth())
}

export function calcIncome(config: IncomeConfig): IncomeResult {
  const taxRate = config.effectiveTaxRate
  const actualSalary = config.baseSalary - config.k401Contribution
  const netAnnualBase = actualSalary * (1 - taxRate)
  const netMonthlyBase = netAnnualBase / 12

  const netDayOneBonus = config.bonusDayOne * (1 - taxRate)
  const netAnniversaryBonus = config.bonusAnniversary * (1 - taxRate)

  const pastCliff = monthsSinceStart(config.employmentStartDate) >= config.rsuCliffMonths
  const rsuMonthlyCashFlow =
    pastCliff && config.includeRSU ? config.rsuAnnualValue / 12 : 0

  const recurringOnPaper = config.baseSalary + config.rsuAnnualValue
  const fyYear1Total =
    config.baseSalary +
    config.rsuAnnualValue +
    config.bonusDayOne +
    config.bonusAnniversary

  return {
    actualSalary,
    netAnnualBase,
    netMonthlyBase,
    netDayOneBonus,
    netAnniversaryBonus,
    rsuMonthlyCashFlow,
    recurringOnPaper,
    fyYear1Total,
  }
}

export function calcSafeToSpend(
  netMonthlyBase: number,
  needsTotal: number,
  financialTotal: number,
  lifestyleSpentToDate: number
): number {
  return netMonthlyBase - needsTotal - financialTotal - lifestyleSpentToDate
}

export { COMPENSATION_DEFAULTS } from '@/lib/compensationDefaults'
