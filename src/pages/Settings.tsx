import CategoryBudgetForm from '@/components/setup/CategoryBudgetForm'
import IncomeForm from '@/components/setup/IncomeForm'
import SavingsForm from '@/components/setup/SavingsForm'
import ConnectedBanksPanel from '@/components/transactions/ConnectedBanksPanel'
import ImportPanel from '@/components/transactions/ImportPanel'
import AppleCard from '@/components/ui/AppleCard'
import { FadeInView } from '@/components/ui/motion'
import { useState } from 'react'

type Tab = 'income' | 'balances' | 'budget' | 'banks' | 'import'

// Bank logos shown as a cluster in the Connected Banks tab
const BANK_LOGOS = [
  { src: '/logos/wellsfargo.png', alt: 'Wells Fargo' },
  { src: '/logos/chase.jpg',      alt: 'Chase' },
  { src: '/logos/amex.jpeg',      alt: 'American Express' },
  { src: '/logos/discover.png',   alt: 'Discover' },
  { src: '/logos/fidelity.png',   alt: 'Fidelity' },
  { src: '/logos/robinhood.jpg',  alt: 'Robinhood' },
]

function BanksTabIcon() {
  return (
    <div className="flex -space-x-1.5">
      {BANK_LOGOS.map((logo) => (
        <img
          key={logo.alt}
          src={logo.src}
          alt={logo.alt}
          className="w-4 h-4 rounded-full object-cover border border-canvas ring-0"
        />
      ))}
    </div>
  )
}

const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
  {
    id: 'income',
    label: 'Income & Equity',
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
      </svg>
    ),
  },
  {
    id: 'budget',
    label: 'Budget Categories',
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>
      </svg>
    ),
  },
  {
    id: 'balances',
    label: 'Savings Balances',
    icon: (
      <div className="flex -space-x-1.5">
        {[
          { src: '/logos/fidelity.png',   alt: 'Fidelity' },
          { src: '/logos/robinhood.jpg',  alt: 'Robinhood' },
          { src: '/logos/wellsfargo.png', alt: 'Wells Fargo' },
        ].map((logo) => (
          <img key={logo.alt} src={logo.src} alt={logo.alt} className="w-4 h-4 rounded-full object-cover border border-canvas" />
        ))}
      </div>
    ),
  },
  {
    id: 'banks',
    label: 'Connected Banks',
    icon: <BanksTabIcon />,
  },
  {
    id: 'import',
    label: 'Import History',
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
      </svg>
    ),
  },
]

export default function Settings() {
  const [activeTab, setActiveTab] = useState<Tab>('income')
  const year = new Date().getFullYear()

  return (
    <div className="max-w-content mx-auto px-4 sm:px-6 py-8 md:py-section">
      <FadeInView>
        <div className="mb-6 md:mb-10">
          <h1 className="font-display text-tagline sm:text-display-md text-ink font-semibold tracking-tight">
            Settings
          </h1>
          <p className="text-body-apple text-ink-48 mt-1">
            Update your compensation, balances, budget targets, and bank connections
          </p>
        </div>
      </FadeInView>

      <div className="w-full overflow-x-auto scrollbar-hide mb-8">
        <div className="flex gap-1 min-w-max bg-divider rounded-lg p-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            title={tab.label}
            className={`flex items-center gap-2 px-3 sm:px-4 py-1.5 rounded-md text-fine-print sm:text-caption transition-all whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-canvas text-ink shadow-hairline font-semibold'
                : 'text-ink-48 hover:text-ink'
            }`}
          >
            {tab.icon}
            <span className="hidden sm:inline">{tab.label}</span>
          </button>
        ))}
        </div>
      </div>

      <FadeInView key={activeTab}>
        {activeTab === 'income' && (
          <AppleCard>
            <h2 className="text-tagline text-ink font-semibold mb-6">Income & Equity</h2>
            <IncomeForm year={year} submitLabel="Save Income" />
          </AppleCard>
        )}

        {activeTab === 'balances' && (
          <AppleCard>
            <h2 className="text-tagline text-ink font-semibold mb-6">Savings Balances</h2>
            <SavingsForm submitLabel="Save Balances" />
          </AppleCard>
        )}

        {activeTab === 'budget' && (
          <div>
            <h2 className="text-tagline text-ink font-semibold mb-6">Budget Categories</h2>
            <CategoryBudgetForm />
          </div>
        )}

        {activeTab === 'banks' && (
          <AppleCard>
            <h2 className="text-tagline text-ink font-semibold mb-2">Connected Banks</h2>
            <ConnectedBanksPanel />
          </AppleCard>
        )}

        {activeTab === 'import' && (
          <AppleCard>
            <h2 className="text-tagline text-ink font-semibold mb-2">Import History</h2>
            <ImportPanel />
          </AppleCard>
        )}
      </FadeInView>
    </div>
  )
}
