import type { VercelRequest, VercelResponse } from '@vercel/node'
import { Products, CountryCode } from 'plaid'
import { requireAuth } from '../_auth.js'
import { prisma } from '../_db.js'
import { plaidClient } from '../_plaidSync.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return

  const action = req.query.action as string | undefined

  // GET /api/plaid/manage — list items
  if (req.method === 'GET') {
    const items = await prisma.plaidItem.findMany({
      select: { id: true, itemId: true, institution: true, product: true, lastSynced: true },
      orderBy: { createdAt: 'asc' },
    })
    return res.status(200).json(items)
  }

  // DELETE /api/plaid/manage?itemId=X — remove item and its transactions
  if (req.method === 'DELETE') {
    const { itemId } = req.query as { itemId: string }
    const item = await prisma.plaidItem.findUnique({ where: { itemId }, select: { institution: true } })
    if (item) {
      await prisma.$transaction([
        prisma.transaction.deleteMany({ where: { plaidInstitution: item.institution } }),
        prisma.plaidItem.delete({ where: { itemId } }),
      ])
    }
    return res.status(204).end()
  }

  if (req.method === 'POST') {
    // POST /api/plaid/manage?action=link-token — create Plaid link token
    if (action === 'link-token') {
      const { product, institution_id, bank } = req.body as {
        product: 'transactions' | 'investments'
        institution_id?: string
        bank?: 'wells_fargo' | 'chase' | 'amex' | 'discover'
      }

      const products: Products[] = product === 'investments' ? [Products.Investments] : [Products.Transactions]

      const productionInstitutionIds: Record<string, string> = {
        wells_fargo: 'ins_127989',
        chase: 'ins_56',
        amex: 'ins_10',
        discover: 'ins_33',
      }

      const resolvedInstitutionId =
        institution_id ??
        (process.env.PLAID_ENV === 'production' && bank ? productionInstitutionIds[bank] : undefined)

      const appUrl = process.env.APP_URL
      const redirectUri = appUrl ? `${appUrl}/oauth` : undefined
      const webhookUrl = appUrl ? `${appUrl}/api/plaid/webhook` : undefined

      try {
        const response = await plaidClient.linkTokenCreate({
          user: {
            client_user_id: 'budget-owner',
            ...(process.env.PLAID_ENV === 'production' && process.env.USER_PHONE_NUMBER ? { phone_number: process.env.USER_PHONE_NUMBER } : {}),
            ...(process.env.PLAID_ENV === 'production' && process.env.USER_EMAIL        ? { email_address: process.env.USER_EMAIL }        : {}),
          },
          client_name: 'Budget Tracker',
          products,
          country_codes: [CountryCode.Us],
          language: 'en',
          ...(resolvedInstitutionId ? { institution_id: resolvedInstitutionId } : {}),
          ...(redirectUri ? { redirect_uri: redirectUri } : {}),
          ...(webhookUrl ? { webhook: webhookUrl } : {}),
        })
        return res.status(200).json({ link_token: response.data.link_token })
      } catch (err: any) {
        const detail = err?.response?.data ?? err?.message ?? String(err)
        console.error('Plaid create-link-token error:', detail)
        return res.status(500).json({ error: 'Failed to create link token', detail })
      }
    }

    // POST /api/plaid/manage?action=exchange — exchange public token
    if (action === 'exchange') {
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

        return res.status(200).json({ ok: true, institution, product })
      } catch (err) {
        console.error('Plaid exchange-token error:', err)
        return res.status(500).json({ error: 'Failed to exchange token' })
      }
    }

    // POST /api/plaid/manage?action=update-webhook — register webhook on all existing items
    if (action === 'update-webhook') {
      const appUrl = process.env.APP_URL
      if (!appUrl) return res.status(400).json({ error: 'APP_URL not configured' })
      const webhook = `${appUrl}/api/plaid/webhook`
      const items = await prisma.plaidItem.findMany({ select: { itemId: true, accessToken: true } })
      const results = await Promise.allSettled(
        items.map((item) => plaidClient.itemWebhookUpdate({ access_token: item.accessToken, webhook }))
      )
      const failed = results.filter((r) => r.status === 'rejected').length
      return res.status(200).json({ updated: items.length - failed, failed })
    }

    return res.status(400).json({ error: 'Unknown action' })
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
