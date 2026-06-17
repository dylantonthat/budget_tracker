import { useState } from 'react'
import { getInstitutionLogoUrl, getInstitutionInitials } from '@/lib/institutionLogo'

interface Props {
  institution: string
  size?: 'sm' | 'md' | 'lg'
}

const SIZE = {
  sm: 'w-5 h-5 text-[9px]',
  md: 'w-8 h-8 text-xs',
  lg: 'w-10 h-10 text-sm',
}

export default function InstitutionLogo({ institution, size = 'md' }: Props) {
  const [imgFailed, setImgFailed] = useState(false)
  const url = getInstitutionLogoUrl(institution)
  const initials = getInstitutionInitials(institution)
  const dim = SIZE[size]

  if (url && !imgFailed) {
    return (
      <img
        src={url}
        alt={institution}
        className={`${dim} rounded-full object-contain bg-white border border-hairline flex-shrink-0`}
        onError={() => setImgFailed(true)}
      />
    )
  }

  return (
    <div
      className={`${dim} rounded-full bg-apple-blue/10 text-apple-blue font-semibold flex items-center justify-center flex-shrink-0`}
      aria-label={institution}
    >
      {initials}
    </div>
  )
}
