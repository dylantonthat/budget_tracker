import type { VercelRequest, VercelResponse } from '@vercel/node'
import { PlaidApi, PlaidEnvironments, Configuration, Products, CountryCode } from 'plaid'
import { requireAuth } from '../_auth.js'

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

  const { product, institution_id, bank } = req.body as {
    product: 'transactions' | 'investments'
    institution_id?: string
    bank?: 'wells_fargo' | 'chase' | 'amex' | 'discover'
  }

  const products: Products[] =
    product === 'investments'
      ? [Products.Investments]
      : [Products.Transactions]

  const productionInstitutionIds: Record<string, string> = {
    wells_fargo: 'ins_127989',
    chase: 'ins_56',
    amex: 'ins_10',
    discover: 'ins_33',
  }

  const plaidEnv = process.env.PLAID_ENV || 'sandbox'
  const resolvedInstitutionId =
    institution_id ??
    (plaidEnv === 'production' && bank ? productionInstitutionIds[bank] : undefined)

  try {
    const response = await plaidClient.linkTokenCreate({
      user: { client_user_id: 'budget-owner' },
      client_name: 'Budget Tracker',
      products,
      country_codes: [CountryCode.Us],
      language: 'en',
      ...(resolvedInstitutionId ? { institution_id: resolvedInstitutionId } : {}),
    })

    return res.status(200).json({ link_token: response.data.link_token })
  } catch (err) {
    console.error('Plaid create-link-token error:', err)
    return res.status(500).json({ error: 'Failed to create link token' })
  }
}
