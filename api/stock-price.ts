import type { VercelRequest, VercelResponse } from '@vercel/node'
import { requireAuth } from './_auth.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })

  const { ticker, date } = req.query as { ticker?: string; date?: string }
  if (!ticker || !date) return res.status(400).json({ error: 'ticker and date required' })

  const [y, m, d] = date.split('-').map(Number)
  const dayStart = new Date(Date.UTC(y, m - 1, d))
  // Look up to 7 days forward to skip weekends/holidays
  const dayEnd = new Date(Date.UTC(y, m - 1, d + 7))
  const period1 = Math.floor(dayStart.getTime() / 1000)
  const period2 = Math.floor(dayEnd.getTime() / 1000)

  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?period1=${period1}&period2=${period2}&interval=1d`
    const response = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    })
    if (!response.ok) return res.status(502).json({ error: 'Yahoo Finance request failed' })

    const data = (await response.json()) as {
      chart?: { result?: Array<{ indicators?: { quote?: Array<{ close?: number[] }> } }> }
    }
    const closes = data?.chart?.result?.[0]?.indicators?.quote?.[0]?.close ?? []
    const price = closes.find((c) => c != null) ?? null

    return res.status(200).json({ price, ticker, date })
  } catch (err) {
    console.error('stock-price error:', err)
    return res.status(500).json({ error: 'Failed to fetch stock price' })
  }
}
