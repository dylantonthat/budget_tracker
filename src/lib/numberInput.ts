export interface NumberInputOptions {
  allowDecimals?: boolean
}

export function sanitizeRawInput(raw: string, { allowDecimals = false }: NumberInputOptions = {}): string {
  if (!allowDecimals) {
    return raw.replace(/\D/g, '')
  }

  let result = ''
  let hasDot = false
  for (const ch of raw) {
    if (ch >= '0' && ch <= '9') {
      result += ch
    } else if (ch === '.' && !hasDot) {
      result += '.'
      hasDot = true
    }
  }
  return result
}

export function formatSanitized(sanitized: string, { allowDecimals = false }: NumberInputOptions = {}): string {
  if (!sanitized) return ''

  if (!allowDecimals) {
    const n = parseInt(sanitized, 10)
    if (Number.isNaN(n)) return ''
    return n.toLocaleString('en-US')
  }

  const [intPart, decPart] = sanitized.split('.')
  const formattedInt =
    intPart === ''
      ? '0'
      : parseInt(intPart, 10).toLocaleString('en-US')

  if (sanitized.includes('.')) {
    return decPart !== undefined ? `${formattedInt}.${decPart}` : `${formattedInt}.`
  }
  return formattedInt
}

export function parseFormattedNumber(
  raw: string,
  { allowDecimals = false }: NumberInputOptions = {}
): number {
  const sanitized = sanitizeRawInput(raw, { allowDecimals })
  if (!sanitized || sanitized === '.') return 0

  const n = allowDecimals ? parseFloat(sanitized) : parseInt(sanitized, 10)
  return Number.isNaN(n) ? 0 : n
}

export function formatWithCommas(
  value: number | string,
  { allowDecimals = false }: NumberInputOptions = {}
): string {
  if (value === '' || value === null || value === undefined) return ''

  const num = typeof value === 'number' ? value : parseFormattedNumber(String(value), { allowDecimals })
  if (num === 0 && (value === 0 || value === '0')) {
    return allowDecimals ? '0' : '0'
  }
  if (num === 0 && String(value).trim() === '') return ''

  if (allowDecimals) {
    const str = typeof value === 'string' ? sanitizeRawInput(value, { allowDecimals }) : String(num)
    if (str.includes('.')) {
      return formatSanitized(str, { allowDecimals })
    }
    const [whole, fraction] = num.toString().split('.')
    const formattedWhole = parseInt(whole, 10).toLocaleString('en-US')
    return fraction !== undefined ? `${formattedWhole}.${fraction}` : formattedWhole
  }

  return Math.trunc(num).toLocaleString('en-US')
}

function countDigitsBefore(text: string, cursor: number): number {
  let count = 0
  const end = Math.min(cursor, text.length)
  for (let i = 0; i < end; i++) {
    if (/\d/.test(text[i])) count++
  }
  return count
}

function cursorFromDigitCount(formatted: string, digitCount: number): number {
  if (digitCount <= 0) return 0

  let seen = 0
  for (let i = 0; i < formatted.length; i++) {
    if (/\d/.test(formatted[i])) {
      seen++
      if (seen === digitCount) return i + 1
    }
  }
  return formatted.length
}

export function formatWithCommasPreservingCursor(
  raw: string,
  cursor: number,
  options: NumberInputOptions = {}
): { text: string; cursor: number } {
  const digitsBefore = countDigitsBefore(raw, cursor)
  const sanitized = sanitizeRawInput(raw, options)
  const text = formatSanitized(sanitized, options)
  const newCursor = cursorFromDigitCount(text, digitsBefore)
  return { text, cursor: newCursor }
}
