export interface ColCity {
  city: string
  index: number  // relative to North NJ baseline = 1.0
}

// Indices normalized so North NJ = 1.0
export const COL_CITIES: ColCity[] = [
  { city: 'North NJ', index: 1.0 },
  { city: 'New York City, NY', index: 1.18 },
  { city: 'Boston, MA', index: 1.12 },
  { city: 'New Zealand', index: 0.88 },
  { city: 'Remote / Low CoL', index: 0.62 },
]

export const DEFAULT_CURRENT_CITY = 'North NJ'
export const DEFAULT_RETIREMENT_CITY = 'North NJ'

export function adjustExpenseForCoL(
  baseExpense: number,
  currentIndex: number,
  targetIndex: number
): number {
  return baseExpense * (targetIndex / currentIndex)
}
