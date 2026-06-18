export interface FireInputs {
  currentNetWorth: number
  monthlyExpenses: number       // fallback if no history
  monthlyContribution: number
  annualReturnRate: number      // decimal e.g. 0.07
  withdrawalRate: number        // decimal e.g. 0.04
  currentRSU: number
  rsuGrowthRate: number         // decimal e.g. 0.05
  spendHistory?: number[]       // monthly totals oldest→newest (needs+lifestyle only)
  birthDate?: string | Date | null
  annualSalaryGrowthRate?: number  // decimal e.g. 0.03
}

export interface FirePoint {
  month: number
  label: string
  netWorth: number
  fireNumber: number
}

export interface FireResult {
  fireNumber: number
  monthsToFire: number | null
  fireDate: Date | null
  progressPct: number
  projectionPoints: FirePoint[]
  avgMonthlySpend: number
  spendSlope: number            // $/month trend (positive = spending rising)
  dataMonths: number            // how many months of history used
  currentAge?: number
  ageAtFire?: number
}

// Linear regression: returns slope ($/month) and intercept
export function spendingTrend(history: number[]): { slope: number; avg: number } {
  if (history.length === 0) return { slope: 0, avg: 0 }
  if (history.length === 1) return { slope: 0, avg: history[0] }

  const n = history.length
  const avg = history.reduce((s, v) => s + v, 0) / n

  // Least squares regression
  const xMean = (n - 1) / 2
  let num = 0
  let den = 0
  for (let i = 0; i < n; i++) {
    num += (i - xMean) * (history[i] - avg)
    den += (i - xMean) ** 2
  }
  const slope = den > 0 ? num / den : 0

  return { slope, avg }
}

// Project expense at future month i (0 = now), capped so it never goes negative
export function projectedExpense(avg: number, slope: number, monthIndex: number): number {
  return Math.max(avg + slope * monthIndex, avg * 0.5)
}

export function calcFire(inputs: FireInputs): FireResult {
  const {
    currentNetWorth,
    monthlyExpenses,
    monthlyContribution,
    annualReturnRate,
    withdrawalRate,
    currentRSU,
    rsuGrowthRate,
    spendHistory,
    birthDate,
    annualSalaryGrowthRate = 0,
  } = inputs

  // Compute current age from birthDate if provided
  let currentAge: number | undefined
  if (birthDate) {
    const bd = typeof birthDate === 'string' ? new Date(birthDate) : birthDate
    const now = new Date()
    currentAge = now.getFullYear() - bd.getFullYear()
    const hadBirthdayThisYear =
      now.getMonth() > bd.getMonth() ||
      (now.getMonth() === bd.getMonth() && now.getDate() >= bd.getDate())
    if (!hadBirthdayThisYear) currentAge--
  }

  const monthlyGrowthFactor = Math.pow(1 + annualSalaryGrowthRate, 1 / 12)

  // Determine expense baseline
  const history = spendHistory && spendHistory.length > 0 ? spendHistory : null
  const { slope, avg } = history
    ? spendingTrend(history)
    : { slope: 0, avg: monthlyExpenses }

  const baseExpense = history ? avg : monthlyExpenses
  const dataMonths = history ? history.length : 0

  // FIRE number based on current avg expense (annual × 1/withdrawalRate)
  const annualExpenses = baseExpense * 12
  const fireNumber = withdrawalRate > 0 ? annualExpenses / withdrawalRate : 0
  const progressPct = fireNumber > 0 ? Math.min((currentNetWorth / fireNumber) * 100, 100) : 0

  const monthlyRate = annualReturnRate / 12
  const MAX_MONTHS = 600
  const now = new Date()

  const points: FirePoint[] = []
  let monthsToFire: number | null = null
  let fireDate: Date | null = null

  // Accumulate net worth month by month to apply salary growth on contribution
  let netWorthAccum = currentNetWorth
  for (let i = 0; i <= MAX_MONTHS; i++) {
    const expenseAtI = projectedExpense(baseExpense, slope, i)
    const annualExpenseAtI = expenseAtI * 12
    const fireNumberAtI = withdrawalRate > 0 ? annualExpenseAtI / withdrawalRate : 0

    const rn = Math.pow(1 + monthlyRate, i)
    const gn = Math.pow(monthlyGrowthFactor, i)
    const contribFV =
      monthlyRate > 0
        ? Math.abs(monthlyRate - (monthlyGrowthFactor - 1)) < 1e-10
          ? monthlyContribution * i * Math.pow(1 + monthlyRate, i - 1)
          : monthlyContribution * (rn - gn) / (monthlyRate - (monthlyGrowthFactor - 1))
        : monthlyContribution * i

    const netWorth =
      currentNetWorth * (monthlyRate > 0 ? rn : 1) +
      contribFV +
      currentRSU * Math.pow(1 + rsuGrowthRate, i / 12)

    const labelDate = new Date(now.getFullYear(), now.getMonth() + i, 1)
    const label = labelDate.toLocaleString('default', { month: 'short', year: '2-digit' })

    points.push({ month: i, label, netWorth, fireNumber })

    if (monthsToFire === null && netWorth >= fireNumberAtI && fireNumber > 0) {
      monthsToFire = i
      fireDate = labelDate
    }
  }

  const ageAtFire =
    currentAge !== undefined && monthsToFire !== null
      ? Math.floor(currentAge + monthsToFire / 12)
      : undefined

  const stride = MAX_MONTHS > 120 ? 3 : 1
  const thinned = points.filter((_, i) => i % stride === 0 || i === points.length - 1)

  return {
    fireNumber,
    monthsToFire,
    fireDate,
    progressPct,
    projectionPoints: thinned,
    avgMonthlySpend: baseExpense,
    spendSlope: slope,
    dataMonths,
    currentAge,
    ageAtFire,
  }
}

export function formatTimeToFire(months: number): string {
  const years = Math.floor(months / 12)
  const mo = months % 12
  if (years === 0) return `${mo} mo`
  if (mo === 0) return `${years} yr`
  return `${years} yr ${mo} mo`
}
