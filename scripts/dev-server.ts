import express from 'express'
import cookieParser from 'cookie-parser'
import type { Request, Response } from 'express'
import type { VercelRequest, VercelResponse } from '@vercel/node'

// Import all API handlers
import authLogin from '../api/auth/login.js'
import authLogout from '../api/auth/logout.js'
import authMe from '../api/auth/me.js'
import bootstrap from '../api/bootstrap.js'
import categories from '../api/categories.js'
import income from '../api/income.js'
import savings from '../api/savings.js'
import savingsAccounts from '../api/savings-accounts.js'
import transactionsIndex from '../api/transactions/index.js'
import transactionsId from '../api/transactions/[id].js'
import rolloversIndex from '../api/rollovers/index.js'
import rolloversCloseMonth from '../api/rollovers/close-month.js'
import plaidCreateLinkToken from '../api/plaid/create-link-token.js'
import plaidExchangeToken from '../api/plaid/exchange-token.js'
import plaidItems from '../api/plaid/items.js'
import plaidSyncAll from '../api/plaid/sync-all.js'
import plaidSyncTransactions from '../api/plaid/sync-transactions.js'
import plaidSyncHoldings from '../api/plaid/sync-holdings.js'

const app = express()
app.use(express.json())
app.use(cookieParser())

// Adapt Express req/res to Vercel handler signature
type Handler = (req: VercelRequest, res: VercelResponse) => void | Promise<void>

function handle(handler: Handler) {
  return (req: Request, res: Response) => {
    return handler(req as unknown as VercelRequest, res as unknown as VercelResponse)
  }
}

// Auth
app.all('/api/auth/login', handle(authLogin))
app.all('/api/auth/logout', handle(authLogout))
app.all('/api/auth/me', handle(authMe))

// Core data
app.all('/api/bootstrap', handle(bootstrap))
app.all('/api/categories', handle(categories))
app.all('/api/income', handle(income))
app.all('/api/savings', handle(savings))
app.all('/api/savings-accounts', handle(savingsAccounts))

// Transactions
app.all('/api/transactions', handle(transactionsIndex))
app.all('/api/transactions/:id', (req, res) => {
  // Inject the id param as vercel query param
  const vReq = Object.assign(req, { query: { ...req.query, id: req.params.id } })
  return transactionsId(vReq as unknown as VercelRequest, res as unknown as VercelResponse)
})

// Rollovers
app.all('/api/rollovers/close-month', handle(rolloversCloseMonth))
app.all('/api/rollovers', handle(rolloversIndex))

// Plaid
app.all('/api/plaid/create-link-token', handle(plaidCreateLinkToken))
app.all('/api/plaid/exchange-token', handle(plaidExchangeToken))
app.all('/api/plaid/items', handle(plaidItems))
app.all('/api/plaid/sync-all', handle(plaidSyncAll))
app.all('/api/plaid/sync-transactions', handle(plaidSyncTransactions))
app.all('/api/plaid/sync-holdings', handle(plaidSyncHoldings))

const PORT = 3001
app.listen(PORT, () => {
  console.log(`API server running at http://localhost:${PORT}`)
})
