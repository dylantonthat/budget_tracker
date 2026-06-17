import type { VercelRequest, VercelResponse } from '@vercel/node'
import { Prisma } from '@prisma/client'
import { requireAuth } from './_auth.js'
import { prisma } from './_db.js'

const ROLES = ['emergency_fund', 'equity'] as const
const PLAID_KEYS = ['robinhood', 'roth_ira', 'k401', 'wells_fargo', 'chase', 'amex', 'discover'] as const

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return

  if (req.method === 'GET') {
    const accounts = await prisma.savingsAccount.findMany({
      orderBy: { sortOrder: 'asc' },
    })
    return res.status(200).json(accounts)
  }

  if (req.method === 'POST') {
    const body = req.body as Record<string, unknown>
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    if (!name) return res.status(400).json({ error: 'Name is required' })

    const role = typeof body.role === 'string' && ROLES.includes(body.role as (typeof ROLES)[number])
      ? body.role
      : null
    const plaidKey = typeof body.plaidKey === 'string' && PLAID_KEYS.includes(body.plaidKey as (typeof PLAID_KEYS)[number])
      ? body.plaidKey
      : null

    if (role) {
      const existing = await prisma.savingsAccount.findFirst({ where: { role } })
      if (existing) {
        return res.status(409).json({ error: `An account with role "${role}" already exists` })
      }
    }

    if (plaidKey) {
      const existing = await prisma.savingsAccount.findFirst({ where: { plaidKey } })
      if (existing) {
        return res.status(409).json({ error: `An account with Plaid key "${plaidKey}" already exists` })
      }
    }

    const maxSort = await prisma.savingsAccount.aggregate({ _max: { sortOrder: true } })

    try {
      const account = await prisma.savingsAccount.create({
        data: {
          name,
          hint: typeof body.hint === 'string' ? body.hint.trim() || null : null,
          sortOrder: (maxSort._max.sortOrder ?? 0) + 1,
          role,
          plaidKey,
        },
      })
      return res.status(201).json(account)
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        return res.status(409).json({ error: 'An account with this name already exists' })
      }
      throw err
    }
  }

  if (req.method === 'PUT') {
    const { id, ...raw } = req.body as { id: string } & Record<string, unknown>
    const data: Record<string, unknown> = {}

    if (typeof raw.name === 'string') data.name = raw.name.trim()
    if (typeof raw.hint === 'string') data.hint = raw.hint.trim() || null
    if (typeof raw.sortOrder === 'number') data.sortOrder = raw.sortOrder

    if (raw.role === null || raw.role === '') {
      data.role = null
    } else if (typeof raw.role === 'string' && ROLES.includes(raw.role as (typeof ROLES)[number])) {
      const existing = await prisma.savingsAccount.findFirst({
        where: { role: raw.role, NOT: { id } },
      })
      if (existing) {
        return res.status(409).json({ error: `An account with role "${raw.role}" already exists` })
      }
      data.role = raw.role
    }

    if (raw.plaidKey === null || raw.plaidKey === '') {
      data.plaidKey = null
    } else if (typeof raw.plaidKey === 'string' && PLAID_KEYS.includes(raw.plaidKey as (typeof PLAID_KEYS)[number])) {
      const existing = await prisma.savingsAccount.findFirst({
        where: { plaidKey: raw.plaidKey, NOT: { id } },
      })
      if (existing) {
        return res.status(409).json({ error: `An account with Plaid key "${raw.plaidKey}" already exists` })
      }
      data.plaidKey = raw.plaidKey
    }

    try {
      const account = await prisma.savingsAccount.update({ where: { id }, data })
      return res.status(200).json(account)
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        return res.status(409).json({ error: 'An account with this name already exists' })
      }
      throw err
    }
  }

  if (req.method === 'DELETE') {
    const { id } = req.query as { id: string }
    await prisma.savingsAccount.delete({ where: { id } })
    return res.status(204).end()
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
