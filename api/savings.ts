import type { VercelRequest, VercelResponse } from '@vercel/node'
import { requireAuth } from './_auth.js'
import { prisma } from './_db.js'

const balanceInclude = {
  balances: {
    include: { account: true },
    orderBy: { account: { sortOrder: 'asc' as const } },
  },
}

function computeEFTarget(needsMonthlyTotal: number): number {
  return needsMonthlyTotal * 6
}

async function getNeedsMonthlyTotal(): Promise<number> {
  const needs = await prisma.budgetCategory.findMany({ where: { bucket: 'needs' } })
  return needs.reduce((sum, c) => sum + c.monthlyTarget, 0)
}

async function getEmergencyFundBalance(snapshotId: string): Promise<number> {
  const row = await prisma.savingsAccountBalance.findFirst({
    where: {
      snapshotId,
      account: { role: 'emergency_fund' },
    },
  })
  return row?.balance ?? 0
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return

  if (req.method === 'GET') {
    const snapshots = await prisma.savingsSnapshot.findMany({
      orderBy: [{ year: 'desc' }, { month: 'desc' }],
      include: balanceInclude,
    })
    return res.status(200).json(snapshots)
  }

  if (req.method === 'PUT') {
    const body = req.body as {
      year: number
      month: number
      efCapReached?: boolean
      balances?: Array<{ accountId: string; balance: number }>
    }

    const { year, month, balances, efCapReached } = body

    const snapshot = await prisma.savingsSnapshot.upsert({
      where: { year_month: { year, month } },
      update: {
        ...(efCapReached !== undefined ? { efCapReached } : {}),
      },
      create: {
        year,
        month,
        efCapReached: efCapReached ?? false,
      },
      include: balanceInclude,
    })

    if (balances?.length) {
      await Promise.all(
        balances.map(({ accountId, balance }) =>
          prisma.savingsAccountBalance.upsert({
            where: {
              snapshotId_accountId: { snapshotId: snapshot.id, accountId },
            },
            update: { balance },
            create: { snapshotId: snapshot.id, accountId, balance },
          })
        )
      )
    }

    const updated = await prisma.savingsSnapshot.findUniqueOrThrow({
      where: { id: snapshot.id },
      include: balanceInclude,
    })

    const needsTotal = await getNeedsMonthlyTotal()
    const efTarget = computeEFTarget(needsTotal)
    const efBalance = await getEmergencyFundBalance(updated.id)

    if (efBalance >= efTarget && !updated.efCapReached) {
      const ef = await prisma.budgetCategory.findFirst({ where: { name: 'Emergency Fund' } })
      const brokerage = await prisma.budgetCategory.findFirst({ where: { name: 'Brokerage' } })

      await Promise.all([
        ef && prisma.budgetCategory.update({ where: { id: ef.id }, data: { monthlyTarget: 0 } }),
        brokerage &&
          prisma.budgetCategory.update({
            where: { id: brokerage.id },
            data: { monthlyTarget: { increment: 500 } },
          }),
        prisma.savingsSnapshot.update({
          where: { id: updated.id },
          data: { efCapReached: true },
        }),
      ])

      const final = await prisma.savingsSnapshot.findUniqueOrThrow({
        where: { id: updated.id },
        include: balanceInclude,
      })

      return res.status(200).json({ ...final, milestoneTriggered: true })
    }

    return res.status(200).json(updated)
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
