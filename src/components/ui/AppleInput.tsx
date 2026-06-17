import { forwardRef } from 'react'
import { hasWidthClass } from '@/lib/moneyInput'

interface AppleInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
  hint?: string
  error?: string
  calculated?: boolean
  variant?: 'light' | 'dark'
  prefix?: string
  suffix?: string
}

const AppleInput = forwardRef<HTMLInputElement, AppleInputProps>(
  ({ label, hint, error, calculated, variant = 'light', prefix, suffix, className = '', ...props }, ref) => {
    const widthClass = hasWidthClass(className) ? '' : 'w-full'
    const inputClass = calculated
      ? `kpi-calculated ${widthClass} text-body-apple`
      : variant === 'dark'
      ? `input-dark-glass ${widthClass} ${error ? 'border-status-red ring-status-red' : ''} ${className}`
      : `input-editable ${widthClass} ${error ? 'border-status-red ring-status-red' : ''} ${className}`

    const labelClass =
      variant === 'dark' ? 'text-caption-strong text-white/70 font-semibold' : 'text-caption-strong text-ink-80 font-semibold'

    const hintClass = variant === 'dark' ? 'text-fine-print text-white/40' : 'text-fine-print text-ink-48'
    const errorClass = 'text-fine-print text-status-red'

    return (
      <div className="flex flex-col gap-1">
        {label && <label className={labelClass}>{label}</label>}
        <div className="relative flex items-center">
          {prefix && (
            <span
              className={`absolute left-3 text-body-apple pointer-events-none select-none ${
                variant === 'dark' ? 'text-white/40' : 'text-ink-48'
              }`}
            >
              {prefix}
            </span>
          )}
          <input
            ref={ref}
            readOnly={calculated}
            className={`${inputClass} ${prefix ? (variant === 'dark' ? 'pl-8' : 'pl-7') : ''} ${suffix ? 'pr-8' : ''}`}
            {...props}
          />
          {suffix && (
            <span
              className={`absolute right-3 text-body-apple pointer-events-none select-none ${
                variant === 'dark' ? 'text-white/40' : 'text-ink-48'
              }`}
            >
              {suffix}
            </span>
          )}
        </div>
        {hint && !error && <p className={hintClass}>{hint}</p>}
        {error && <p className={errorClass}>{error}</p>}
      </div>
    )
  }
)

AppleInput.displayName = 'AppleInput'
export default AppleInput
