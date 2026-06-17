import mapConfig from '../../config/plaid-category-map.json'

export interface PlaidCategoryMapConfig {
  defaultCategory: string
  primary: Record<string, string>
  detailed: Record<string, string>
}

const config = mapConfig as PlaidCategoryMapConfig

export function resolveBudgetCategoryName(
  primary: string | null | undefined,
  detailed: string | null | undefined,
): string {
  if (detailed && config.detailed[detailed]) {
    return config.detailed[detailed]
  }
  if (primary && config.primary[primary]) {
    return config.primary[primary]
  }
  return config.defaultCategory
}
