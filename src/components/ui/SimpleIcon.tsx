import type { SimpleIconData } from '@/lib/simpleIcon'

interface Props {
  icon: SimpleIconData
  className?: string
  /** Override the brand hex color */
  color?: string
}

export default function SimpleIcon({ icon, className = 'w-4 h-4', color }: Props) {
  return (
    <svg
      role="img"
      viewBox="0 0 24 24"
      fill={color ?? `#${icon.hex}`}
      xmlns="http://www.w3.org/2000/svg"
      aria-label={icon.title}
      className={className}
    >
      <path d={icon.path} />
    </svg>
  )
}
