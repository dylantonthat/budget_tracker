import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import type { Plugin, ViteDevServer } from 'vite'
import type { IncomingMessage, ServerResponse } from 'http'
import { readFileSync } from 'fs'

function loadEnvFile(filePath: string) {
  try {
    const envFile = readFileSync(filePath, 'utf-8')
    for (const line of envFile.split('\n')) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const eqIdx = trimmed.indexOf('=')
      if (eqIdx === -1) continue
      const key = trimmed.slice(0, eqIdx).trim()
      const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '')
      if (key && !(key in process.env)) process.env[key] = val
    }
  } catch { /* file not found */ }
}
loadEnvFile(path.resolve(process.cwd(), '.env'))
loadEnvFile(path.resolve(process.cwd(), '.env.local'))

type RouteEntry = {
  file: string
  staticParams?: Record<string, string>
  paramKeys: string[]
  pattern: RegExp
}

function buildRoutes(root: string): RouteEntry[] {
  function r(urlPattern: string, relFile: string, staticParams?: Record<string, string>): RouteEntry {
    const paramKeys: string[] = []
    const regexStr = urlPattern.replace(/:([^/]+)/g, (_, k) => { paramKeys.push(k); return '([^/]+)' })
    return {
      file: path.join(root, relFile),
      staticParams,
      paramKeys,
      pattern: new RegExp(`^${regexStr}$`),
    }
  }
  return [
    r('/api/auth/login',             'api/auth/[action].ts', { action: 'login' }),
    r('/api/auth/logout',            'api/auth/[action].ts', { action: 'logout' }),
    r('/api/auth/me',                'api/auth/[action].ts', { action: 'me' }),
    r('/api/bootstrap',              'api/bootstrap.ts'),
    r('/api/income',                 'api/[entity].ts', { entity: 'income' }),
    r('/api/savings',                'api/[entity].ts', { entity: 'savings' }),
    r('/api/holdings',               'api/[entity].ts', { entity: 'holdings' }),
    r('/api/categories',             'api/[entity].ts', { entity: 'categories' }),
    r('/api/savings-accounts',       'api/[entity].ts', { entity: 'savings-accounts' }),
    r('/api/rollovers',              'api/[entity].ts', { entity: 'rollovers' }),
    r('/api/transactions/aggregate', 'api/transactions/[id].ts', { id: 'aggregate' }),
    r('/api/transactions',           'api/transactions/index.ts'),
    r('/api/transactions/:id',       'api/transactions/[id].ts'),
    r('/api/import',                 'api/import/index.ts'),
    r('/api/plaid/manage',           'api/plaid/manage.ts'),
    r('/api/plaid/sync',             'api/plaid/sync.ts'),
    r('/api/plaid/webhook',          'api/plaid/webhook.ts'),
  ]
}

function parseCookies(header?: string): Record<string, string> {
  const cookies: Record<string, string> = {}
  if (!header) return cookies
  for (const part of header.split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    const k = part.slice(0, idx).trim()
    const v = part.slice(idx + 1).trim()
    try { cookies[k] = decodeURIComponent(v) } catch { cookies[k] = v }
  }
  return cookies
}

function readBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = []
    req.on('data', (c: Buffer) => chunks.push(c))
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf-8').trim()
      try { resolve(raw ? JSON.parse(raw) : {}) } catch { resolve({}) }
    })
    req.on('error', () => resolve({}))
  })
}

function apiPlugin(): Plugin {
  return {
    name: 'api-handler',
    configureServer(server: ViteDevServer) {
      const routes = buildRoutes(server.config.root)

      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
        const rawUrl = req.url ?? ''
        if (!rawUrl.startsWith('/api')) return next()

        const url = new URL(rawUrl, 'http://localhost')
        const pathname = url.pathname

        let matched: RouteEntry | null = null
        let pathParams: Record<string, string> = {}
        for (const route of routes) {
          const m = pathname.match(route.pattern)
          if (m) {
            matched = route
            route.paramKeys.forEach((k, i) => { pathParams[k] = m[i + 1] })
            break
          }
        }
        if (!matched) return next()

        const query: Record<string, string | string[]> = {}
        url.searchParams.forEach((v, k) => {
          const ex = query[k]
          query[k] = ex ? (Array.isArray(ex) ? [...ex, v] : [ex, v]) : v
        })
        Object.assign(query, pathParams, matched.staticParams ?? {})

        const body = await readBody(req)
        const cookies = parseCookies(req.headers.cookie)

        // Augment req with properties API handlers expect
        const augReq = Object.assign(req, { body, query, params: pathParams, cookies })

        // Augment res with Vercel-compatible helpers
        const augRes = res as ServerResponse & {
          status(code: number): typeof augRes
          json(data: unknown): void
        }
        augRes.status = (code: number) => { res.statusCode = code; return augRes }
        augRes.json = (data: unknown) => {
          if (!res.headersSent) res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(data))
        }

        // Use /@fs/ + absolute path to avoid issues with [ ] in filenames on Windows
        const fsUrl = '/@fs/' + matched.file.replace(/\\/g, '/')
        try {
          const mod = await server.ssrLoadModule(fsUrl)
          await mod.default(augReq, augRes)
        } catch (err) {
          console.error(`[api] Error in ${matched.file}:`, err)
          if (!res.headersSent) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: 'Internal server error' }))
          }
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
