import type { VercelRequest, VercelResponse } from '@vercel/node'
import { PlaidApi, PlaidEnvironments, Configuration } from 'plaid'
import { requireAuth } from '../_auth.js'
import { prisma } from '../_db.js'
import { syncPlaidItemTransactions } from '../_plaidSync.js'

const plaidConfig = new Configuration({
  basePath: PlaidEnvironments[process.env.PLAID_ENV as keyof typeof PlaidEnvironments || 'sandbox'],
  baseOptions: {
    headers: {
      'PLAID-CLIENT-ID': process.env.PLAID_CLIENT_ID,
      'PLAID-SECRET': process.env.PLAID_SECRET,
    },
  },
})

const plaidClient = new PlaidApi(plaidConfig)

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const { public_token, institution, product } = req.body as {
    public_token: string
    institution: string
    product: 'transactions' | 'investments'
  }

  try {
    const response = await plaidClient.itemPublicTokenExchange({ public_token })
    const { access_token, item_id } = response.data

    await prisma.plaidItem.upsert({
      where: { itemId: item_id },
      update: { accessToken: access_token, institution, product },
      create: { itemId: item_id, accessToken: access_token, institution, product },
    })

    let imported = 0
    if (product === 'transactions') {
      const result = await syncPlaidItemTransactions(item_id)
      imported = result.imported
    }

    return res.status(200).json({ ok: true, institution, product, imported })
  } catch (err) {
    console.error('Plaid exchange-token error:', err)
    return res.status(500).json({ error: 'Failed to exchange token' })
  }
}
