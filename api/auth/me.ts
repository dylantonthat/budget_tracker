import type { VercelRequest, VercelResponse } from '@vercel/node'
import { verifyAuth } from '../_auth.js'

export default function handler(req: VercelRequest, res: VercelResponse) {
  if (verifyAuth(req)) {
    return res.status(200).json({ authenticated: true })
  }
  return res.status(401).json({ authenticated: false })
}
