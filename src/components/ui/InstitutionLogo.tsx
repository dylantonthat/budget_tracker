import { useState } from 'react'
import { getIconForInstitution } from '@/lib/simpleIcon'
import { getInstitutionLogoUrl, getInstitutionInitials } from '@/lib/institutionLogo'
import SimpleIcon from './SimpleIcon'

interface Props {
  institution: string
  size?: 'sm' | 'md' | 'lg'
}

const SIZE = {
  sm: { container: 'w-5 h-5 text-[9px]', icon: 'w-3 h-3' },
  md: { container: 'w-8 h-8 text-xs',    icon: 'w-5 h-5' },
  lg: { container: 'w-10 h-10 text-sm',  icon: 'w-6 h-6' },
}

export default function InstitutionLogo({ institution, size = 'md' }: Props) {
  const [imgFailed, setImgFailed] = useState(false)
  const icon = getIconForInstitution(institution)
  const imageUrl = !icon ? getInstitutionLogoUrl(institution) : null
  const initials = getInstitutionInitials(institution)
  const { container, icon: iconSize } = SIZE[size]

  if (icon) {
    return (
      <div
        className={`${container} rounded-full flex items-center justify-center flex-shrink-0`}
        style={{ backgroundColor: `#${icon.hex}18` }}
        aria-label={institution}
      >
        <SimpleIcon icon={icon} className={iconSize} />
      </div>
    )
  }

  if (imageUrl && !imgFailed) {
    return (
      <img
        src={imageUrl}
        alt={institution}
        className={`${container} rounded-full object-contain bg-white border border-hairline flex-shrink-0`}
        onError={() => setImgFailed(true)}
      />
    )
  }

  return (
    <div
      className={`${container} rounded-full bg-apple-blue/10 text-apple-blue font-semibold flex items-center justify-center flex-shrink-0`}
      aria-label={institution}
    >
      {initials}
    </div>
  )
}
