import type { BudgetCategory, SavingsSnapshot } from '@/types'
import { balanceForRole } from '@/lib/savingsBalances'

export function computeEFTarget(needsMonthlyTotal: number): number {
  return needsMonthlyTotal * 6
}

export function checkEmergencyFundMilestone(
  snapshot: SavingsSnapshot,
  categories: BudgetCategory[],
  needsMonthlyTotal: number,
  updateCategory: (id: string, patch: Partial<BudgetCategory>) => void,
  markEFCapped: () => void
): void {
  const target = computeEFTarget(needsMonthlyTotal)
  const efBalance = balanceForRole(snapshot, 'emergency_fund')
  if (efBalance >= target && !snapshot.efCapReached) {
    const ef = categories.find((c) => c.name === 'Emergency Fund')
    const brokerage = categories.find((c) => c.name === 'Robinhood')
    if (ef) updateCategory(ef.id, { monthlyTarget: 0 })
    if (brokerage)
      updateCategory(brokerage.id, { monthlyTarget: brokerage.monthlyTarget + 500 })
    markEFCapped()
  }
}

export function getEFProgress(balance: number, needsMonthlyTotal: number): number {
  const target = computeEFTarget(needsMonthlyTotal)
  if (target <= 0) return 0
  return Math.min((balance / target) * 100, 100)
}
