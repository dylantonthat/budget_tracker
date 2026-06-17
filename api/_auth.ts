import type { VercelRequest, VercelResponse } from '@vercel/node'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production'
const COOKIE_NAME = 'budget_auth'

export function verifyAuth(req: VercelRequest): boolean {
  const cookie = req.cookies?.[COOKIE_NAME]
  if (!cookie) return false
  try {
    jwt.verify(cookie, JWT_SECRET)
    return true
  } catch {
    return false
  }
}

export function requireAuth(
  req: VercelRequest,
  res: VercelResponse
): boolean {
  if (!verifyAuth(req)) {
    res.status(401).json({ error: 'Unauthorized' })
    return false
  }
  return true
}

export function signToken(): string {
  return jwt.sign({ role: 'owner' }, JWT_SECRET, { expiresIn: '30d' })
}

function cookieSecureFlag(): string {
  return process.env.NODE_ENV === 'production' ? '; Secure' : ''
}

export function setCookieHeader(token: string): string {
  const maxAge = 60 * 60 * 24 * 30 // 30 days
  return `${COOKIE_NAME}=${token}; HttpOnly${cookieSecureFlag()}; SameSite=Strict; Path=/; Max-Age=${maxAge}`
}

export function clearCookieHeader(): string {
  return `${COOKIE_NAME}=; HttpOnly${cookieSecureFlag()}; SameSite=Strict; Path=/; Max-Age=0`
}
