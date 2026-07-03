import * as SimpleIcons from 'simple-icons'
import { slugToVariableName } from 'simple-icons/sdk'

export interface SimpleIconData {
  title: string
  hex: string
  path: string
}

function iconBySlug(slug: string): SimpleIconData | null {
  if (!slug) return null
  const key = slugToVariableName(slug)
  const icon = (SimpleIcons as Record<string, SimpleIconData | undefined>)[key]
  return icon ?? null
}

// Institution name → simple-icons slug
const INSTITUTION_SLUG_MAP: Array<{ keywords: string[]; slug: string }> = [
  { keywords: ['wells fargo', 'wellsfargo'], slug: 'wellsfargo' },
  { keywords: ['chase', 'jpmorgan'], slug: 'chase' },
  { keywords: ['american express', 'amex'], slug: 'americanexpress' },
  { keywords: ['discover'], slug: 'discover' },
  { keywords: ['barclays'], slug: 'barclays' },
  { keywords: ['robinhood'], slug: 'robinhood' },
  { keywords: ['fidelity'], slug: 'fidelity' },
  { keywords: ['coinbase'], slug: 'coinbase' },
]

// Stock ticker → simple-icons slug
const TICKER_SLUG_MAP: Record<string, string> = {
  AAPL: 'apple',
  TSLA: 'tesla',
  NVDA: 'nvidia',
  META: 'meta',
  GOOGL: 'google',
  GOOG: 'google',
  PLTR: 'palantir',
  NFLX: 'netflix',
  SPOT: 'spotify',
  UBER: 'uber',
  ABNB: 'airbnb',
  SHOP: 'shopify',
  PYPL: 'paypal',
  V: 'visa',
  MA: 'mastercard',
  AMD: 'amd',
  INTC: 'intel',
  SNOW: 'snowflake',
  COIN: 'coinbase',
  ETH: 'ethereum',
  BTC: 'bitcoin',
  DOGE: 'dogecoin',
}

export function getIconForInstitution(institution: string): SimpleIconData | null {
  const lower = institution.toLowerCase()
  for (const { keywords, slug } of INSTITUTION_SLUG_MAP) {
    if (keywords.some((k) => lower.includes(k))) return iconBySlug(slug)
  }
  return null
}

// Try to derive a simple-icons slug from a company name.
// Strategy: (1) full cleaned name with no spaces, (2) first word only.
function iconByCompanyName(name: string): SimpleIconData | null {
  const stripped = name
    .replace(/\s*(Inc\.?|Corp\.?|Ltd\.?|plc\.?|LLC\.?|Corporation|Company|Holdings?|Group|Technologies?|Systems?|Platforms?|International|Global|Services?).*$/i, '')
    .trim()
  const full = stripped.toLowerCase().replace(/[^a-z0-9]/g, '')
  const first = stripped.split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9]/g, '')
  return iconBySlug(full) ?? iconBySlug(first)
}

export function getIconForTicker(ticker: string | null | undefined, companyName?: string): SimpleIconData | null {
  if (!ticker) return companyName ? iconByCompanyName(companyName) : null
  const slug = TICKER_SLUG_MAP[ticker.toUpperCase()]
  if (slug) return iconBySlug(slug)
  if (companyName) return iconByCompanyName(companyName)
  return null
}
