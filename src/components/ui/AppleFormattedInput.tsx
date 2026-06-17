import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import AppleInput from '@/components/ui/AppleInput'
import { hasWidthClass, MONEY_INPUT_CLASS } from '@/lib/moneyInput'
import {
  formatSanitized,
  formatWithCommas,
  formatWithCommasPreservingCursor,
  parseFormattedNumber,
  sanitizeRawInput,
} from '@/lib/numberInput'

interface AppleFormattedInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  label?: string
  hint?: string
  error?: string
  calculated?: boolean
  variant?: 'light' | 'dark'
  prefix?: string
  suffix?: string
  value: number
  onChange: (value: number) => void
  allowDecimals?: boolean
}

const AppleFormattedInput = forwardRef<HTMLInputElement, AppleFormattedInputProps>(
  (
    {
      value,
      onChange,
      allowDecimals = false,
      className = '',
      prefix,
      onBlur,
      onFocus,
      ...props
    },
    ref
  ) => {
    const inputRef = useRef<HTMLInputElement>(null)
    const [display, setDisplay] = useState(() => formatWithCommas(value, { allowDecimals }))
    const isEditingRef = useRef(false)

    const resolvedClassName = [
      prefix === '$' && !hasWidthClass(className) ? MONEY_INPUT_CLASS : '',
      className,
    ]
      .filter(Boolean)
      .join(' ')

    useImperativeHandle(ref, () => inputRef.current as HTMLInputElement)

    useEffect(() => {
      if (isEditingRef.current) return
      setDisplay(formatWithCommas(value, { allowDecimals }))
    }, [value, allowDecimals])

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      isEditingRef.current = true
      const raw = e.target.value
      const cursor = e.target.selectionStart ?? raw.length
      const { text, cursor: newCursor } = formatWithCommasPreservingCursor(raw, cursor, {
        allowDecimals,
      })
      const num = parseFormattedNumber(text, { allowDecimals })
      setDisplay(text)
      onChange(num)

      requestAnimationFrame(() => {
        inputRef.current?.setSelectionRange(newCursor, newCursor)
      })
    }

    const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
      isEditingRef.current = false
      const sanitized = sanitizeRawInput(display, { allowDecimals })
      setDisplay(formatSanitized(sanitized, { allowDecimals }))
      onBlur?.(e)
    }

    const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
      isEditingRef.current = true
      onFocus?.(e)
    }

    return (
      <AppleInput
        ref={inputRef}
        type="text"
        inputMode={allowDecimals ? 'decimal' : 'numeric'}
        value={display}
        onChange={handleChange}
        onBlur={handleBlur}
        onFocus={handleFocus}
        className={resolvedClassName}
        prefix={prefix}
        {...props}
      />
    )
  }
)

AppleFormattedInput.displayName = 'AppleFormattedInput'
export default AppleFormattedInput
