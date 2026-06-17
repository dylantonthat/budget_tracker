import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import type { Plugin, ViteDevServer } from 'vite'
import type { IncomingMessage, ServerResponse } from 'http'
import cookieParser from 'cookie-parser'
import express from 'express'
import { readFileSync } from 'fs'

// Load .env into process.env so API handlers can access them
try {
  const envFile = readFileSync(path.resolve(process.cwd(), '.env'), 'utf-8')
  for (const line of envFile.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eqIdx = trimmed.indexOf('=')
    if (eqIdx === -1) continue
    const key = trimmed.slice(0, eqIdx).trim()
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '')
    if (key && !(key in process.env)) process.env[key] = val
  }
} catch { /* no .env file */ }

function apiPlugin(): Plugin {
  let apiApp: ReturnType<typeof express>

  return {
    name: 'api-handler',
    async configureServer(server: ViteDevServer) {
      apiApp = express()
      apiApp.use(express.json())
      apiApp.use(cookieParser())

      // Dynamically load and mount all API handlers
      // Using Vite's ssrLoadModule so TypeScript is handled by Vite itself
      const mountHandler = async (
        method: 'all',
        route: string,
        modulePath: string,
        paramMap?: (req: express.Request) => Record<string, string>,
      ) => {
        apiApp[method](route, async (req: express.Request, res: express.Response) => {
          try {
            const mod = await server.ssrLoadModule(modulePath)
            const handler = mod.default
            if (paramMap) {
              Object.assign(req.query, paramMap(req))
            }
            await handler(req, res)
          } catch (err) {
            console.error(`[api] Error in ${modulePath}:`, err)
            if (!res.headersSent) {
              res.status(500).json({ error: 'Internal server error' })
            }
          }
        })
      }

      await mountHandler('all', '/api/auth/login', '/api/auth/login.ts')
      await mountHandler('all', '/api/auth/logout', '/api/auth/logout.ts')
      await mountHandler('all', '/api/auth/me', '/api/auth/me.ts')
      await mountHandler('all', '/api/bootstrap', '/api/bootstrap.ts')
      await mountHandler('all', '/api/categories', '/api/categories.ts')
      await mountHandler('all', '/api/income', '/api/income.ts')
      await mountHandler('all', '/api/savings', '/api/savings.ts')
      await mountHandler('all', '/api/savings-accounts', '/api/savings-accounts.ts')
      await mountHandler('all', '/api/transactions', '/api/transactions/index.ts')
      await mountHandler('all', '/api/transactions/history', '/api/transactions/history.ts')
      await mountHandler('all', '/api/transactions/monthly-totals', '/api/transactions/monthly-totals.ts')
      await mountHandler('all', '/api/transactions/annual-summary', '/api/transactions/annual-summary.ts')
      await mountHandler('all', '/api/transactions/:id', '/api/transactions/[id].ts', (req) => ({ id: String(req.params.id) }))
      await mountHandler('all', '/api/rollovers/close-month', '/api/rollovers/close-month.ts')
      await mountHandler('all', '/api/rollovers', '/api/rollovers/index.ts')
      await mountHandler('all', '/api/plaid/create-link-token', '/api/plaid/create-link-token.ts')
      await mountHandler('all', '/api/plaid/exchange-token', '/api/plaid/exchange-token.ts')
      await mountHandler('all', '/api/plaid/items', '/api/plaid/items.ts')
      await mountHandler('all', '/api/plaid/sync-all', '/api/plaid/sync-all.ts')
      await mountHandler('all', '/api/plaid/sync-transactions', '/api/plaid/sync-transactions.ts')
      await mountHandler('all', '/api/plaid/sync-holdings', '/api/plaid/sync-holdings.ts')
      await mountHandler('all', '/api/plaid/sync-balances', '/api/plaid/sync-balances.ts')

      // Attach the express app as Vite middleware
      server.middlewares.use((req: IncomingMessage, res: ServerResponse, next: () => void) => {
        if (req.url?.startsWith('/api')) {
          apiApp(req as express.Request, res as express.Response, next)
        } else {
          next()
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), apiPlugin()],
  server: {
    port: 3000,
    strictPort: false,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
