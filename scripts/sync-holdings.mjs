import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHmac } from 'node:crypto'
import { execSync } from 'node:child_process'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

// Load .env.local
const envPath = join(root, '.env.local')
const env = Object.fromEntries(
  readFileSync(envPath, 'utf8')
    .split('\n')
    .filter((l) => l.trim() && !l.startsWith('#'))
    .map((l) => { const idx = l.indexOf('='); return [l.slice(0, idx).trim(), l.slice(idx + 1).trim().replace(/^["']|["']$/g, '')] })
)

const urlArg = process.argv.find((a) => a.startsWith('--url='))?.slice(6)
const APP_URL = urlArg || env.APP_URL || env.VITE_APP_URL
const JWT_SECRET = env.JWT_SECRET || 'dev-secret-change-in-production'

if (!APP_URL) {
  console.error('APP_URL not found in .env.local')
  process.exit(1)
}

function signJwt(payload, secret) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const body = Buffer.from(JSON.stringify({ ...payload, iat: Math.floor(Date.now() / 1000) })).toString('base64url')
  const sig = createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url')
  return `${header}.${body}.${sig}`
}

const token = signJwt({ role: 'owner' }, JWT_SECRET)
const cookie = `budget_auth=${token}`

function curl(path, method = 'GET', body = null) {
  const args = [
    'curl', '-s',
    '-X', method,
    '-H', `"Cookie: ${cookie}"`,
    '-H', '"Content-Type: application/json"',
  ]
  if (body) args.push('-d', `"${body.replace(/"/g, '\\"')}"`)
  args.push(`"${APP_URL}${path}"`)
  const out = execSync(args.join(' '), { encoding: 'utf8' })
  return JSON.parse(out)
}

console.log(`Fetching Plaid items from ${APP_URL}...`)
const items = curl('/api/plaid/manage')

const investmentItems = items.filter((i) => i.product === 'investments')
if (investmentItems.length === 0) {
  console.log('No investment items found.')
  process.exit(0)
}

for (const item of investmentItems) {
  console.log(`Syncing holdings for ${item.institution} (${item.itemId})...`)
  const result = curl(
    '/api/plaid/manage?type=holdings',
    'POST',
    JSON.stringify({ itemId: item.itemId }),
  )
  console.log('Result:', JSON.stringify(result, null, 2))
}
