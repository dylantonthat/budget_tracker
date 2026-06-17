import type { VercelRequest, VercelResponse } from '@vercel/node'
import { Prisma } from '@prisma/client'
import { requireAuth } from './_auth.js'
import { prisma } from './_db.js'

const BUCKETS = ['needs', 'lifestyle', 'financial'] as const

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return

  if (req.method === 'GET') {
    const categories = await prisma.budgetCategory.findMany({
      orderBy: [{ bucket: 'asc' }, { sortOrder: 'asc' }],
    })
    return res.status(200).json(categories)
  }

  if (req.method === 'POST') {
    const body = req.body as Record<string, unknown>
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    const bucket = typeof body.bucket === 'string' ? body.bucket : ''
    const monthlyTarget = typeof body.monthlyTarget === 'number' ? body.monthlyTarget : 0

    if (!name) return res.status(400).json({ error: 'Name is required' })
    if (!BUCKETS.includes(bucket as (typeof BUCKETS)[number])) {
      return res.status(400).json({ error: 'Invalid bucket' })
    }

    const maxSort = await prisma.budgetCategory.aggregate({
      where: { bucket },
      _max: { sortOrder: true },
    })

    try {
      const category = await prisma.budgetCategory.create({
        data: {
          name,
          bucket,
          monthlyTarget,
          isRollover: Boolean(body.isRollover),
          isBuffer: Boolean(body.isBuffer),
          color: typeof body.color === 'string' ? body.color : '#0066cc',
          sortOrder: (maxSort._max.sortOrder ?? 0) + 1,
          group: typeof body.group === 'string' ? body.group.trim() || null : null,
        },
      })
      return res.status(201).json(category)
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        return res.status(409).json({ error: 'A category with this name already exists' })
      }
      throw err
    }
  }

  if (req.method === 'PUT') {
    const { id, ...data } = req.body as { id: string } & Record<string, unknown>
    const category = await prisma.budgetCategory.update({ where: { id }, data })
    return res.status(200).json(category)
  }

  if (req.method === 'DELETE') {
    const { id } = req.query as { id: string }
    try {
      await prisma.budgetCategory.delete({ where: { id } })
      return res.status(204).end()
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
        return res.status(409).json({
          error: 'Cannot delete — this category has transactions assigned to it',
        })
      }
      throw err
    }
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
