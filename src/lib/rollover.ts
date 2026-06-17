import type { BudgetCategory, MonthlyRollover, Transaction } from '@/types'

export function getSpentInMonth(
  transactions: Transaction[],
  categoryId: string,
  year: number,
  month: number
): number {
  return transactions
    .filter((tx) => {
      const d = new Date(tx.date)
      return d.getFullYear() === year && d.getMonth() + 1 === month
    })
    .flatMap((tx) => tx.splits)
    .filter((s) => s.categoryId === categoryId)
    .reduce((sum, s) => sum + s.amount, 0)
}

export function getEffectiveBalance(
  category: BudgetCategory,
  rollovers: MonthlyRollover[],
  year: number,
  month: number
): number {
  // Look up previous month's rollover (handles year boundary)
  let prevYear = year
  let prevMonth = month - 1
  if (prevMonth === 0) {
    prevMonth = 12
    prevYear = year - 1
  }

  const prev = rollovers.find(
    (r) =>
      r.categoryId === category.id &&
      r.year === prevYear &&
      r.month === prevMonth
  )

  return category.monthlyTarget + (prev?.rolloverAmount ?? 0)
}

export function computeRollovers(
  categories: BudgetCategory[],
  transactions: Transaction[],
  existingRollovers: MonthlyRollover[],
  year: number,
  month: number
): MonthlyRollover[] {
  return categories
    .filter((c) => c.isRollover)
    .map((cat) => {
      const effective = getEffectiveBalance(cat, existingRollovers, year, month)
      const spent = getSpentInMonth(transactions, cat.id, year, month)
      return {
        categoryId: cat.id,
        year,
        month,
        rolloverAmount: effective - spent,
      }
    })
}
