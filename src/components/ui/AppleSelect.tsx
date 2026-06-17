import { forwardRef } from 'react'

interface AppleSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  hint?: string
  error?: string
}

const AppleSelect = forwardRef<HTMLSelectElement, AppleSelectProps>(
  ({ label, hint, error, className = '', children, ...props }, ref) => {
    const selectClass = `input-editable w-full appearance-none bg-canvas text-body-apple text-ink pr-8 ${
      error ? 'border-status-red ring-status-red' : ''
    } ${className}`

    return (
      <div className="flex flex-col gap-1">
        {label && <label className="text-caption-strong text-ink-80 font-semibold">{label}</label>}
        <div className="relative flex items-center">
          <select ref={ref} className={selectClass} {...props}>
            {children}
          </select>
          <span className="absolute right-3 text-ink-48 pointer-events-none select-none" aria-hidden="true">
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M3 4.5L6 7.5L9 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </div>
        {hint && !error && <p className="text-fine-print text-ink-48">{hint}</p>}
        {error && <p className="text-fine-print text-status-red">{error}</p>}
      </div>
    )
  }
)

AppleSelect.displayName = 'AppleSelect'
export default AppleSelect
