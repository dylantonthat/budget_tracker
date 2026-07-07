export type Bucket = 'needs' | 'lifestyle' | 'financial'

export interface IncomeConfig {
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
  employmentStartDate: string | null
  birthDate?: string | null
  rsuGrowthRate: number
  salaryGrowthRate: number
}

export interface IncomeResult {
  actualSalary: number
  netAnnualBase: number
  netMonthlyBase: number
  netDayOneBonus: number
  netAnniversaryBonus: number
  rsuMonthlyCashFlow: number
  recurringOnPaper: number
  fyYear1Total: number
}

export interface BudgetCategory {
  id: string
  name: string
  bucket: Bucket
  monthlyTarget: number
  isRollover: boolean
  isBuffer: boolean
  color: string
  sortOrder?: number
  group?: string | null
  billingDay?: number | null
}

export interface MonthlyRollover {
  categoryId: string
  year: number
  month: number
  rolloverAmount: number
}

export interface TransactionSplit {
  categoryId: string
  amount: number
  category?: BudgetCategory
}

export interface Transaction {
  id: string
  date: string
  merchant: string
  totalAmount: number
  notes: string
  tags: string[]
  splits: TransactionSplit[]
  plaidTxId?: string
  plaidInstitution?: string
  plaidCategoryPrimary?: string
  plaidCategoryDetailed?: string
  pending?: boolean
  reviewed?: boolean
  isUserOverridden?: boolean
  hidden?: boolean
  deletedAt?: string | null
  createdAt: string
  linkedTransactionId?: string | null
}

export interface SavingsAccount {
  id: string
  name: string
  hint?: string | null
  sortOrder: number
  role?: string | null
  plaidKey?: string | null
}

export interface SavingsAccountBalance {
  id: string
  snapshotId: string
  accountId: string
  balance: number
  account?: SavingsAccount
}

export interface SavingsSnapshot {
  id?: string
  year: number
  month: number
  efCapReached: boolean
  balances?: SavingsAccountBalance[]
}

export interface PlaidItem {
  id: string
  itemId: string
  institution: string
  product: 'transactions' | 'investments'
  lastSynced: string | null
}

export interface PlaidReviewTransaction {
  plaidTxId: string
  date: string
  merchant: string
  amount: number
  plaidCategory: string[]
  suggestedCategoryId: string | null
  pending: boolean
}

export interface ProjectionParams {
  currentCash: number
  currentBrokerage: number
  currentRSU: number
  monthlyContribution: number
  annualReturnRate: number
  rsuGrowthRate: number
  months: number
}

export interface ProjectionPoint {
  month: number
  label: string
  conservative: number
  optimistic: number
}

export interface BurnRateStatus {
  velocity: number
  color: 'green' | 'yellow' | 'red'
  percentage: number
}

export interface InvestmentHolding {
  id: string
  plaidItemId: string
  ticker: string | null
  name: string
  quantity: number
  costBasis: number | null
  currentValue: number
  currentPrice: number | null
  syncedAt: string
}

export interface AiInsights {
  sentiment: 'on track' | 'at risk' | 'over budget'
  summary: string
  patterns: string[]
  recommendation: string
  generatedAt: string
  stale?: boolean
}

export interface CategoryRuleMeta {
  retroactiveCount: number
  conflicting: Array<{
    id: string
    merchant: string
    totalAmount: number
    date: string
    currentCategoryName: string
  }>
}

export interface TaxInsights {
  estimatedAnnualTax: number
  estimatedRefund: string
  deductions: Array<{ label: string; description: string; estimatedSaving: string }>
  credits: Array<{ label: string; description: string }>
  generatedAt: string
  stale?: boolean
}
