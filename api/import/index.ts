import type { VercelRequest, VercelResponse } from '@vercel/node'
import { requireAuth } from '../_auth.js'
import { prisma } from '../_db.js'
import { findCategoryByKeyword } from '../_plaidSync.js'

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '10mb',
    },
  },
}

// ── CSV line parser (handles quoted fields) ─────────────────────────────────

function parseCSVLine(line: string): string[] {
  const fields: string[] = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      inQuotes = !inQuotes
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  fields.push(current.trim())
  return fields
}

// ── Parsed row ───────────────────────────────────────────────────────────────

interface ParsedRow {
  date: Date
  amount: number  // Plaid convention: positive = expense, negative = income/credit
  merchant: string
  importId: string
}

// Peer-to-peer payment apps — imported with their own category rather than dropped
function isPeerTransfer(lower: string): boolean {
  return (
    lower.includes('zelle') ||
    lower.includes('venmo') ||
    lower.includes('paypal') ||
    lower.includes('cash app') ||
    lower.includes('cashapp')
  )
}

function isTransfer(merchant: string): boolean {
  const lower = merchant.toLowerCase()
  // Let P2P transfers through so they land in their own category
  if (isPeerTransfer(lower)) return false
  return (
    lower.includes('online transfer') ||
    lower.startsWith('transfer to ') ||
    lower.startsWith('transfer from ') ||
    lower.includes('wire transfer') ||
    // Food delivery subscription fees — baked into budget via monthlyTarget
    (lower.includes('subscription') && (lower.includes('doordash') || lower.includes('dashpass') || lower.includes('grubhub') || lower.includes('uber'))) ||
    lower.includes('epayment') ||
    lower.includes('e-payment') ||
    lower.includes('internet payment') ||
    lower.includes('payment') ||
    lower.includes('recurring') ||
    lower.includes('money transfer') ||
    lower.includes('fid bkg svc')
  )
}

// ── Per-institution parsers ──────────────────────────────────────────────────

// Wells Fargo CSV: "DATE","DESCRIPTION","AMOUNT","CHECK #","STATUS"
// Negative = expense
function parseWellsFargoCSV(content: string): ParsedRow[] {
  const rows: ParsedRow[] = []
  for (const line of content.trim().split(/\r?\n/)) {
    if (!line.trim()) continue
    const cols = parseCSVLine(line)
    if (cols.length < 3) continue
    if (cols[0].toLowerCase() === 'date') continue

    const date = new Date(cols[0])
    if (isNaN(date.getTime())) continue

    const merchant = cols[1]
    if (!merchant) continue

    const merchantLower = merchant.toLowerCase()
    if (merchantLower.includes('epayment') || merchantLower.includes('e-payment')) continue

    const csvAmount = parseFloat(cols[2])
    if (isNaN(csvAmount)) continue

    const importId = `import_wf_${date.toISOString().slice(0, 10)}_${cols[2]}_${merchant.slice(0, 40)}`
    rows.push({ date, amount: -csvAmount, merchant, importId })
  }
  return rows
}

// Chase CSV: Transaction Date,Post Date,Description,Category,Type,Amount,Memo
// Negative = expense
function parseChaseCSV(content: string): ParsedRow[] {
  const rows: ParsedRow[] = []
  let dateCol = 0, descCol = 2, amountCol = 5

  for (const line of content.trim().split(/\r?\n/)) {
    if (!line.trim()) continue
    const cols = parseCSVLine(line)

    if (cols[0].toLowerCase().includes('date')) {
      const lower = cols.map((c) => c.toLowerCase())
      dateCol = lower.findIndex((c) => c.includes('transaction date') || c === 'date')
      descCol = lower.findIndex((c) => c === 'description')
      amountCol = lower.findIndex((c) => c === 'amount')
      continue
    }

    if (cols.length < 4) continue

    const date = new Date(cols[dateCol])
    if (isNaN(date.getTime())) continue

    const csvAmount = parseFloat(cols[amountCol])
    if (isNaN(csvAmount)) continue

    const merchant = cols[descCol]
    if (!merchant) continue

    const importId = `import_chase_${date.toISOString().slice(0, 10)}_${cols[amountCol]}_${merchant.slice(0, 40)}`
    rows.push({ date, amount: -csvAmount, merchant, importId })
  }
  return rows
}

// Amex CSV: Date,Description,Amount  (positive = expense)
function parseAmexCSV(content: string): ParsedRow[] {
  const rows: ParsedRow[] = []
  for (const line of content.trim().split(/\r?\n/)) {
    if (!line.trim()) continue
    const cols = parseCSVLine(line)
    if (cols.length < 3) continue
    if (cols[0].toLowerCase() === 'date') continue

    const date = new Date(cols[0])
    if (isNaN(date.getTime())) continue

    const csvAmount = parseFloat(cols[2])
    if (isNaN(csvAmount)) continue

    const merchant = cols[1]
    if (!merchant) continue

    const importId = `import_amex_${date.toISOString().slice(0, 10)}_${cols[2]}_${merchant.slice(0, 40)}`
    rows.push({ date, amount: csvAmount, merchant, importId })
  }
  return rows
}

// Discover CSV: Trans. Date,Post Date,Description,Amount,Category  (positive = expense)
function parseDiscoverCSV(content: string): ParsedRow[] {
  const rows: ParsedRow[] = []
  let dateCol = 0, descCol = 2, amountCol = 3

  for (const line of content.trim().split(/\r?\n/)) {
    if (!line.trim()) continue
    const cols = parseCSVLine(line)

    if (cols[0].toLowerCase().includes('date') || cols[0].toLowerCase().includes('trans')) {
      const lower = cols.map((c) => c.toLowerCase().trim())
      dateCol = 0
      descCol = lower.findIndex((c) => c === 'description')
      amountCol = lower.findIndex((c) => c === 'amount')
      continue
    }

    if (cols.length < 4) continue

    const date = new Date(cols[dateCol])
    if (isNaN(date.getTime())) continue

    const csvAmount = parseFloat(cols[amountCol])
    if (isNaN(csvAmount)) continue

    const merchant = cols[descCol]
    if (!merchant) continue

    const importId = `import_discover_${date.toISOString().slice(0, 10)}_${cols[amountCol]}_${merchant.slice(0, 40)}`
    rows.push({ date, amount: csvAmount, merchant, importId })
  }
  return rows
}

// OFX/QFX: parse SGML STMTTRN blocks (closing tags optional in SGML OFX)
// Negative TRNAMT = expense
function parseOFX(content: string): ParsedRow[] {
  const rows: ParsedRow[] = []
  const parts = content.split(/<STMTTRN>/i)

  for (let i = 1; i < parts.length; i++) {
    const block = parts[i]

    const get = (tag: string) => {
      const m = new RegExp(`<${tag}>([^<\n\r]+)`, 'i').exec(block)
      return m ? m[1].trim() : null
    }

    const dtposted = get('DTPOSTED')
    const trnamt = get('TRNAMT')
    if (!dtposted || !trnamt) continue

    const ds = dtposted.slice(0, 8)
    const date = new Date(`${ds.slice(0, 4)}-${ds.slice(4, 6)}-${ds.slice(6, 8)}`)
    if (isNaN(date.getTime())) continue

    const csvAmount = parseFloat(trnamt)
    if (isNaN(csvAmount)) continue

    const name = get('NAME') ?? get('MEMO') ?? 'Unknown'
    const fitid = get('FITID')
    const merchant = name.trim()

    const importId = fitid
      ? `import_ofx_${fitid}`
      : `import_ofx_${ds}_${trnamt}_${merchant.slice(0, 40)}`

    rows.push({ date, amount: -csvAmount, merchant, importId })
  }
  return rows
}

// ── Main handler ─────────────────────────────────────────────────────────────

type Format = 'wells-fargo' | 'chase' | 'amex' | 'discover' | 'ofx'

function parse(content: string, format: Format): ParsedRow[] {
  switch (format) {
    case 'wells-fargo': return parseWellsFargoCSV(content)
    case 'chase':       return parseChaseCSV(content)
    case 'amex':        return parseAmexCSV(content)
    case 'discover':    return parseDiscoverCSV(content)
    case 'ofx':         return parseOFX(content)
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req, res)) return

  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const { content, format, institution } = req.body as {
    content: string
    format: Format
    institution: string
  }

  if (!content || !format || !institution) {
    return res.status(400).json({ error: 'content, format, and institution are required' })
  }

  let rows = parse(content, format)

  // Filter transfers across all formats — credit card payments and P2P transfers are double-counted
  rows = rows.filter((r) => !isTransfer(r.merchant))

  if (rows.length === 0) {
    return res.status(200).json({ parsed: 0, toImport: 0, skipped: 0, imported: 0, dateRange: null })
  }

  // Dedup: check which importIds already exist
  const importIds = rows.map((r) => r.importId)
  const existing = await prisma.transaction.findMany({
    where: { plaidTxId: { in: importIds } },
    select: { plaidTxId: true },
  })
  const existingIds = new Set(existing.map((e) => e.plaidTxId))

  const seenIds = new Set<string>()
  const toImport = rows.filter((r) => {
    if (existingIds.has(r.importId) || seenIds.has(r.importId)) return false
    seenIds.add(r.importId)
    return true
  })
  const skipped = rows.length - toImport.length

  const dates = toImport.map((r) => r.date.getTime())
  const dateRange = dates.length > 0
    ? {
        from: new Date(Math.min(...dates)).toISOString().slice(0, 10),
        to:   new Date(Math.max(...dates)).toISOString().slice(0, 10),
      }
    : null

  // Preview mode: return what would be imported without writing
  if (req.query.preview === 'true') {
    return res.status(200).json({
      parsed: rows.length,
      toImport: toImport.length,
      skipped,
      dateRange,
      sample: toImport.slice(0, 3).map((r) => ({
        date: r.date.toISOString().slice(0, 10),
        merchant: r.merchant,
        amount: r.amount,
      })),
    })
  }

  // Import
  const categories = await prisma.budgetCategory.findMany({ select: { id: true, name: true } })
  const categoryMap = new Map(categories.map((c) => [c.name, c.id]))
  const rules = await prisma.categoryRule.findMany({ select: { merchantString: true, targetCategoryId: true } })
  const ruleMap = new Map(rules.map((r) => [r.merchantString, r.targetCategoryId]))
  const bufferCategoryId = categoryMap.get('Buffer')

  let imported = 0
  for (const row of toImport) {
    const lower = row.merchant.toLowerCase()
    const peerCategoryId = isPeerTransfer(lower) ? categoryMap.get('Transfer') : undefined
    const categoryId = ruleMap.get(row.merchant) ?? peerCategoryId ?? findCategoryByKeyword(row.merchant, categoryMap) ?? bufferCategoryId
    if (!categoryId) continue
    const isKnownCategory = categoryId !== bufferCategoryId

    await prisma.transaction.create({
      data: {
        plaidTxId: row.importId,
        plaidInstitution: institution,
        date: row.date,
        merchant: row.merchant,
        totalAmount: row.amount,
        notes: '',
        tags: [],
        pending: false,
        reviewed: isKnownCategory,
        splits: { create: [{ categoryId, amount: row.amount }] },
      },
    })
    imported++
  }

  return res.status(200).json({ parsed: rows.length, imported, skipped })
}
