import { readFileSync } from 'fs'
import { join } from 'path'

export interface CompensationFile {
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

export function getCompensationDefaults(): Omit<CompensationFile, never> & {
  employmentStartDate: string | null
} {
  const path = join(process.cwd(), 'config', 'compensation.json')
  const raw = JSON.parse(readFileSync(path, 'utf-8')) as CompensationFile
  return {
    taxJurisdiction: raw.taxJurisdiction,
    filingStatus: raw.filingStatus,
    effectiveTaxRate: raw.effectiveTaxRate,
    baseSalary: raw.baseSalary,
    k401Contribution: raw.k401Contribution,
    bonusDayOne: raw.bonusDayOne,
    bonusAnniversary: raw.bonusAnniversary,
    rsuAnnualValue: raw.rsuAnnualValue,
    rsuCliffMonths: raw.rsuCliffMonths,
    employmentStartDate: raw.employmentStartDate,
    includeRSU: raw.includeRSU,
    rsuGrowthRate: raw.rsuGrowthRate,
  }
}
