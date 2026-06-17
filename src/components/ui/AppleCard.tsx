interface AppleCardProps {
  children: React.ReactNode
  className?: string
  dark?: boolean
  parchment?: boolean
  glass?: boolean
  padding?: 'sm' | 'md' | 'lg'
  compact?: boolean
}

export default function AppleCard({
  children,
  className = '',
  dark = false,
  parchment = false,
  glass = false,
  padding = 'lg',
  compact = false,
}: AppleCardProps) {
  const paddings = { sm: 'p-xs sm:p-sm', md: 'p-sm sm:p-md', lg: 'p-md sm:p-lg' }
  const radius = compact ? 'rounded-md' : 'rounded-xl'

  if (glass) {
    const glassClass = dark ? 'glass-dark text-white' : 'glass-light text-ink'
    return (
      <div className={`${radius} ${glassClass} ${paddings[padding]} ${className}`}>
        {children}
      </div>
    )
  }

  const bg = dark
    ? 'bg-surface-tile-1 text-white border border-white/10'
    : parchment
    ? 'bg-canvas-parchment text-ink'
    : 'bg-canvas text-ink'

  return (
    <div className={`${radius} ${bg} ${paddings[padding]} ${className}`}>
      {children}
    </div>
  )
}
