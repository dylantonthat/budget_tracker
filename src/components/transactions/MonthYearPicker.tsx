import { useState, useRef, useEffect } from 'react'
import type { TransactionBounds } from '@/hooks/useTransactionBounds'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

interface Props {
  year: number
  month: number
  bounds: TransactionBounds | null
  onChange: (year: number, month: number) => void
  label: string
  labelClassName?: string
}

export default function MonthYearPicker({ year, month, bounds, onChange, label, labelClassName }: Props) {
  const [open, setOpen] = useState(false)
  const [pickerYear, setPickerYear] = useState(year)
  const ref = useRef<HTMLDivElement>(null)

  // Sync picker year when external year changes
  useEffect(() => {
    setPickerYear(year)
  }, [year])

  // Close on outside click
  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  const minYear = bounds?.minYear ?? year
  const maxYear = bounds?.maxYear ?? year

  const canGoPrevYear = pickerYear > minYear
  const canGoNextYear = pickerYear < maxYear

  function isMonthSelectable(m: number) {
    if (!bounds) return true
    const { minYear, minMonth, maxYear, maxMonth } = bounds
    if (pickerYear < minYear || pickerYear > maxYear) return false
    if (pickerYear === minYear && m < minMonth) return false
    if (pickerYear === maxYear && m > maxMonth) return false
    return true
  }

  function select(m: number) {
    if (!isMonthSelectable(m)) return
    onChange(pickerYear, m)
    setOpen(false)
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className={`font-semibold text-ink text-center px-2 py-1 rounded-md hover:bg-surface-pearl transition-colors ${labelClassName ?? 'text-caption-strong min-w-[140px]'}`}
        aria-haspopup="true"
        aria-expanded={open}
      >
        {label}
        <span className="ml-1 text-ink-48 text-[10px]">▾</span>
      </button>

      {open && (
        <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 z-50 bg-zinc-900 border border-white/10 rounded-xl shadow-xl p-3 w-[220px]">
          {/* Year row */}
          <div className="flex items-center justify-between mb-3">
            <button
              onClick={() => canGoPrevYear && setPickerYear((y) => y - 1)}
              disabled={!canGoPrevYear}
              className="w-7 h-7 flex items-center justify-center rounded-md text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                <path d="M10 12L6 8l4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
            <span className="text-caption-strong font-semibold text-white">{pickerYear}</span>
            <button
              onClick={() => canGoNextYear && setPickerYear((y) => y + 1)}
              disabled={!canGoNextYear}
              className="w-7 h-7 flex items-center justify-center rounded-md text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                <path d="M6 12l4-4-4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
          </div>

          {/* Month grid */}
          <div className="grid grid-cols-4 gap-1">
            {MONTHS.map((name, i) => {
              const m = i + 1
              const selectable = isMonthSelectable(m)
              const active = m === month && pickerYear === year

              return (
                <button
                  key={m}
                  onClick={() => select(m)}
                  disabled={!selectable}
                  className={[
                    'py-1.5 rounded-lg text-[12px] font-medium transition-colors',
                    active
                      ? 'bg-apple-blue text-white'
                      : selectable
                      ? 'text-white hover:bg-white/10'
                      : 'text-white/30 cursor-not-allowed',
                  ].join(' ')}
                >
                  {name}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
