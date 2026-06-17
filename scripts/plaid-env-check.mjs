import { readFileSync, appendFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const LOG = join(root, 'debug-3d216d.log')
const ENDPOINT = 'http://127.0.0.1:7662/ingest/214444da-b762-4826-a3a6-a664c576f04f'
const SESSION = '3d216d'

function log(hypothesisId, message, data) {
  const entry = JSON.stringify({
    sessionId: SESSION,
    runId: 'plaid-check',
    hypothesisId,
    location: 'plaid-env-check.mjs',
    message,
    data,
    timestamp: Date.now(),
  })
  try {
    appendFileSync(LOG, entry + '\n')
  } catch {}
  fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Debug-Session-Id': SESSION },
    body: entry,
  }).catch(() => {})
}

function loadEnv() {
  for (const file of ['.env.local', '.env']) {
    const path = join(root, file)
    try {
      const text = readFileSync(path, 'utf8')
      for (const line of text.split('\n')) {
        const m = line.match(/^([A-Z_]+)="?([^"]*)"?/)
        if (m) process.env[m[1]] = m[2]
      }
      return file
    } catch {}
  }
  return null
}

const envFile = loadEnv()
const clientId = process.env.PLAID_CLIENT_ID || ''
const secret = process.env.PLAID_SECRET || ''
const plaidEnv = process.env.PLAID_ENV || 'sandbox'

log('P1', 'env file loaded', { envFile, hasClientId: Boolean(clientId), hasSecret: Boolean(secret), plaidEnv })

if (!clientId || !secret) {
  console.log(
    JSON.stringify(
      {
        ok: false,
        error: 'PLAID_CLIENT_ID or PLAID_SECRET missing',
        envFile,
        next: 'Follow PLAID_SETUP.md steps 1-4, then re-run npm run plaid:check',
      },
      null,
      2
    )
  )
  process.exit(1)
}

let linkTokenOk = false
let linkError = null
try {
  const { Configuration, PlaidApi, PlaidEnvironments, Products, CountryCode } = await import('plaid')
  const envKey = plaidEnv === 'production' ? 'production' : 'sandbox'
  const basePath = PlaidEnvironments[envKey]
  const plaid = new PlaidApi(
    new Configuration({
      basePath,
      baseOptions: {
        headers: {
          'PLAID-CLIENT-ID': clientId,
          'PLAID-SECRET': secret,
        },
      },
    })
  )
  const res = await plaid.linkTokenCreate({
    user: { client_user_id: 'budget-owner' },
    client_name: 'Budget Tracker',
    products: [Products.Transactions],
    country_codes: [CountryCode.Us],
    language: 'en',
  })
  linkTokenOk = Boolean(res.data.link_token)
  log('P2', 'link token create', { linkTokenOk, plaidEnv: envKey })
} catch (err) {
  linkError = err.response?.data?.error_message || err.message
  log('P2', 'link token failed', { linkError })
}

const result = {
  ok: linkTokenOk,
  envFile,
  plaidEnv,
  linkTokenOk,
  linkError,
  next: linkTokenOk ? 'Run npm run dev and test Connected Banks on Transactions page' : 'Check keys and PLAID_SETUP.md',
}

console.log(JSON.stringify(result, null, 2))
process.exit(linkTokenOk ? 0 : 1)
