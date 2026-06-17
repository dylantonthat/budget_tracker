/** Fits up to 9 digits with comma formatting (e.g. 999,999,999) */
export const MONEY_INPUT_CLASS = 'w-[12ch] max-w-[12ch] text-right tabular-nums'

export function hasWidthClass(className = ''): boolean {
  return /\b(w|min-w|max-w)-/.test(className)
}
