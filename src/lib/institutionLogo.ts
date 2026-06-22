const LOGO_MAP: Array<{ keywords: string[]; path: string }> = [
  { keywords: ['wells fargo', 'wellsfargo'], path: '/logos/wellsfargo.png' },
  { keywords: ['chase', 'jpmorgan'], path: '/logos/chase.jpg' },
  { keywords: ['american express', 'amex'], path: '/logos/amex.jpeg' },
  { keywords: ['discover'], path: '/logos/discover.png' },
  { keywords: ['fidelity'], path: '/logos/fidelity.png' },
  { keywords: ['barclays'], path: '/logos/barclays.png' },
  { keywords: ['robinhood'], path: '/logos/robinhood.jpg' },
  { keywords: ['rsu', 'equity', 'vested'], path: '/logos/company.png' },
  { keywords: ['emergency', 'savings'], path: '/logos/savings.png' },
]

export function getInstitutionLogoUrl(institution: string): string | null {
  const lower = institution.toLowerCase()
  for (const { keywords, path } of LOGO_MAP) {
    if (keywords.some((k) => lower.includes(k))) return path
  }
  return null
}

export function getInstitutionInitials(institution: string): string {
  return institution
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}
