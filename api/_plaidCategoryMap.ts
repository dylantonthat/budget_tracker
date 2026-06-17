import { readFileSync } from 'fs'
import { join } from 'path'

interface PlaidCategoryMapConfig {
  defaultCategory: string
  primary: Record<string, string>
  detailed: Record<string, string>
}

let cached: PlaidCategoryMapConfig | null = null

function loadConfig(): PlaidCategoryMapConfig {
  if (cached) return cached
  const raw = readFileSync(join(process.cwd(), 'config', 'plaid-category-map.json'), 'utf-8')
  cached = JSON.parse(raw) as PlaidCategoryMapConfig
  return cached
}

export function resolveBudgetCategoryName(
  primary: string | null | undefined,
  detailed: string | null | undefined,
): string {
  const config = loadConfig()
  if (detailed && config.detailed[detailed]) {
    return config.detailed[detailed]
  }
  if (primary && config.primary[primary]) {
    return config.primary[primary]
  }
  return config.defaultCategory
}
