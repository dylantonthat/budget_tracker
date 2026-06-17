import raw from '../../config/compensation.json'
import type { IncomeConfig } from '@/types'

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

export function compensationToDefaults(
  data: CompensationFile
): Omit<IncomeConfig, 'id' | 'year'> {
  return {
    taxJurisdiction: data.taxJurisdiction,
    filingStatus: data.filingStatus,
    effectiveTaxRate: data.effectiveTaxRate,
    baseSalary: data.baseSalary,
    k401Contribution: data.k401Contribution,
    bonusDayOne: data.bonusDayOne,
    bonusAnniversary: data.bonusAnniversary,
    rsuAnnualValue: data.rsuAnnualValue,
    rsuCliffMonths: data.rsuCliffMonths,
    employmentStartDate: data.employmentStartDate,
    includeRSU: data.includeRSU,
    rsuGrowthRate: data.rsuGrowthRate,
    salaryGrowthRate: 0.03,
    birthDate: null,
  }
}

export const COMPENSATION_DEFAULTS = compensationToDefaults(raw as CompensationFile)
