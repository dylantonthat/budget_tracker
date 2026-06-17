import { forwardRef } from 'react'

interface AppleButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  glow?: boolean
}

const AppleButton = forwardRef<HTMLButtonElement, AppleButtonProps>(
  ({ variant = 'primary', size = 'md', loading, glow, children, className = '', disabled, ...props }, ref) => {
    const base =
      'inline-flex items-center justify-center font-body font-normal transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-apple-blue focus-visible:ring-offset-1'

    const shape = variant === 'ghost' ? 'rounded-md' : 'rounded-pill'

    const variants = {
      primary:
        'bg-apple-blue text-white hover:bg-apple-blue-focus',
      secondary: 'bg-transparent border border-apple-blue text-apple-blue hover:bg-apple-blue hover:text-white',
      ghost: 'bg-surface-pearl border border-divider text-ink-80 hover:bg-canvas',
      danger: 'bg-status-red text-white hover:opacity-90',
    }

    const sizes = {
      sm: 'text-caption px-[14px] py-[8px]',
      md: 'text-body-apple px-[22px] py-[11px]',
      lg: 'text-[18px] font-light px-[28px] py-[14px]',
    }

    const glowClass = glow ? 'shadow-[0_0_20px_rgba(0,102,204,0.35)]' : ''

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={`${base} ${shape} ${variants[variant]} ${sizes[size]} ${glowClass} ${className}`}
        {...props}
      >
        {loading ? (
          <span className="flex items-center gap-2">
            <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
            {children}
          </span>
        ) : (
          children
        )}
      </button>
    )
  }
)

AppleButton.displayName = 'AppleButton'
export default AppleButton
