import type { ProjectionParams, ProjectionPoint } from '@/types'

export function projectNetWorth(params: ProjectionParams): ProjectionPoint[] {
  const {
    currentCash,
    currentBrokerage,
    currentRSU,
    monthlyContribution,
    annualReturnRate,
    rsuGrowthRate,
    months,
  } = params

  const monthlyRate = annualReturnRate / 12
  const now = new Date()

  return Array.from({ length: months }, (_, i) => {
    // Conservative: (cash + brokerage) compounded + monthly contributions
    const principal = currentCash + currentBrokerage
    const conservative =
      monthlyRate > 0
        ? principal * Math.pow(1 + monthlyRate, i) +
          monthlyContribution * ((Math.pow(1 + monthlyRate, i) - 1) / monthlyRate)
        : principal + monthlyContribution * i

    // Optimistic: conservative + RSU growing at flat annual rate
    const rsuGrowth = currentRSU * Math.pow(1 + rsuGrowthRate, i / 12)
    const optimistic = conservative + rsuGrowth

    const labelDate = new Date(now.getFullYear(), now.getMonth() + i, 1)
    const label = labelDate.toLocaleString('default', {
      month: 'short',
      year: '2-digit',
    })

    return { month: i, label, conservative, optimistic }
  })
}

export function getBurnRateStatus(
  actualSpend: number,
  totalBudget: number,
  dayOfMonth: number,
  daysInMonth: number
) {
  // Clamp to 0 — net refunds mean you're clearly under budget
  const spend = Math.max(actualSpend, 0)
  if (totalBudget === 0) return { velocity: 0, color: 'green' as const, percentage: 0 }

  const expectedByNow = (dayOfMonth / daysInMonth) * totalBudget
  const velocity = expectedByNow > 0 ? spend / expectedByNow : 0
  const percentage = Math.min((spend / totalBudget) * 100, 100)

  const color =
    velocity > 1.0 ? 'red' : velocity > 0.85 ? 'yellow' : ('green' as const)

  return { velocity, color, percentage }
}
