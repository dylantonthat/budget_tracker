import type { BudgetCategory } from '@/types'

export type CategoryListItem =
  | { type: 'category'; category: BudgetCategory }
  | { type: 'group'; name: string; categories: BudgetCategory[] }

export function groupCategories(categories: BudgetCategory[]): CategoryListItem[] {
  const sorted = [...categories].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
  const groups = new Map<string, BudgetCategory[]>()

  for (const cat of sorted) {
    if (cat.group) {
      const list = groups.get(cat.group) ?? []
      list.push(cat)
      groups.set(cat.group, list)
    }
  }

  const emitted = new Set<string>()
  const items: CategoryListItem[] = []

  for (const cat of sorted) {
    if (cat.group) {
      if (emitted.has(cat.group)) continue
      emitted.add(cat.group)
      items.push({ type: 'group', name: cat.group, categories: groups.get(cat.group)! })
    } else {
      items.push({ type: 'category', category: cat })
    }
  }

  return items
}

export function groupSubtotal(categories: BudgetCategory[]): number {
  return categories.reduce((s, c) => s + c.monthlyTarget, 0)
}

export const SUGGESTED_GROUPS = ['Housing', 'Subscriptions'] as const

export function getGroupOptions(categories: BudgetCategory[]): string[] {
  const existing = categories.map((c) => c.group).filter(Boolean) as string[]
  return [...new Set([...SUGGESTED_GROUPS, ...existing])].sort()
}

export const AMOUNT_ONLY_GROUPS = new Set(['Subscriptions'])

export function isAmountOnlyGroup(groupName: string): boolean {
  return AMOUNT_ONLY_GROUPS.has(groupName)
}

export function isAmountOnlyCategory(cat: BudgetCategory): boolean {
  return cat.bucket === 'financial' || AMOUNT_ONLY_GROUPS.has(cat.group ?? '')
}
