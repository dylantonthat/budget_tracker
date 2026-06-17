import type { VercelRequest, VercelResponse } from '@vercel/node'
import bcrypt from 'bcryptjs'
import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'
import { signToken, setCookieHeader } from '../_auth.js'

const ratelimit = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(5, '15 m'),
  prefix: 'login',
})

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const ip =
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ??
    req.socket.remoteAddress ??
    'unknown'

  const { success, reset } = await ratelimit.limit(ip)
  if (!success) {
    const retryAfter = Math.ceil((reset - Date.now()) / 1000)
    res.setHeader('Retry-After', retryAfter)
    return res.status(429).json({ error: 'Too many attempts. Try again later.' })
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
