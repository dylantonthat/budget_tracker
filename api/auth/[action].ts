import type { VercelRequest, VercelResponse } from '@vercel/node'
import bcrypt from 'bcryptjs'
import { signToken, setCookieHeader, clearCookieHeader, verifyAuth } from '../_auth.js'

type Ratelimiter = { limit: (key: string) => Promise<{ success: boolean; reset: number }> }
let ratelimit: Ratelimiter | null = null
let ratelimitReady = false

async function getRatelimit(): Promise<Ratelimiter | null> {
  if (ratelimitReady) return ratelimit
  ratelimitReady = true
  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    const { Ratelimit } = await import('@upstash/ratelimit')
    const { Redis } = await import('@upstash/redis')
    ratelimit = new Ratelimit({
      redis: Redis.fromEnv(),
      limiter: Ratelimit.slidingWindow(5, '15 m'),
      prefix: 'login',
    })
  }
  return ratelimit
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const action = req.query.action as string

  if (action === 'login') {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

    const ip =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ??
      req.socket.remoteAddress ??
      'unknown'

    const rl = await getRatelimit()
    if (rl) {
      try {
        const { success, reset } = await rl.limit(ip)
        if (!success) {
          const retryAfter = Math.ceil((reset - Date.now()) / 1000)
          res.setHeader('Retry-After', retryAfter)
          return res.status(429).json({ error: 'Too many attempts. Try again later.' })
        }
      } catch {
        // Rate limiter unreachable (e.g. Upstash DB deleted/unreachable) — fail open
        // rather than blocking login entirely.
      }
    }

    const { username, password } = req.body as { username: string; password: string }
    const expectedUsername = process.env.AUTH_USERNAME
    const expectedHash = process.env.AUTH_PASSWORD_HASH

    if (!expectedUsername || !expectedHash) {
      return res.status(500).json({ error: 'Auth not configured' })
    }

    const usernameMatch = username === expectedUsername
    const passwordMatch = await bcrypt.compare(password, expectedHash)

    if (!usernameMatch || !passwordMatch) {
      await new Promise((r) => setTimeout(r, 300))
      return res.status(401).json({ error: 'Invalid credentials' })
    }

    const token = signToken()
    res.setHeader('Set-Cookie', setCookieHeader(token))
    return res.status(200).json({ ok: true })
  }

  if (action === 'logout') {
    res.setHeader('Set-Cookie', clearCookieHeader())
    return res.status(200).json({ ok: true })
  }

  if (action === 'me') {
    if (verifyAuth(req)) {
      return res.status(200).json({ authenticated: true })
    }
    return res.status(401).json({ authenticated: false })
  }

  return res.status(404).json({ error: 'Not found' })
}
