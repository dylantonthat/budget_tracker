import type { VercelRequest, VercelResponse } from '@vercel/node'
import { requireAuth } from './_auth.js'
import { prisma } from './_db.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })

  const [holdings, settings] = await Promise.all([
    prisma.investmentHolding.findMany({ orderBy: { currentValue: 'desc' } }),
    prisma.appSettings.findUnique({ where: { id: 'default' }, select: { portfolioTotalGain: true, portfolioCostBasis: true } }),
  ])

  return res.status(200).json({
    holdings,
    portfolioTotalGain: settings?.portfolioTotalGain ?? null,
    portfolioCostBasis: settings?.portfolioCostBasis ?? null,
  })
}
