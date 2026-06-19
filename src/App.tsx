import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useEffect, useState } from 'react'
import GlobalNav from '@/components/ui/GlobalNav'
import MobileTabBar from '@/components/ui/MobileTabBar'
import Dashboard from '@/pages/Dashboard'
import Transactions from '@/pages/Transactions'
import Settings from '@/pages/Settings'
import Login from '@/pages/Login'
import OAuthCallback from '@/pages/OAuthCallback'
import { PageEnter } from '@/components/ui/motion'

function AuthGate({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<'loading' | 'authenticated' | 'unauthenticated'>('loading')

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => (r.ok ? setStatus('authenticated') : setStatus('unauthenticated')))
      .catch(() => setStatus('unauthenticated'))
  }, [])

  if (status === 'loading') {
    return (
      <div className="min-h-screen ambient-dark flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-apple-blue border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (status === 'unauthenticated') {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}

function AnimatedRoutes() {
  const location = useLocation()

  return (
    <PageEnter key={location.pathname}>
      <Routes location={location}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/transactions" element={<Transactions />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/budget" element={<Navigate to="/settings" replace />} />
        <Route path="/onboarding" element={<Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </PageEnter>
  )
}

function AuthenticatedApp() {
  return (
    <div className="min-h-screen bg-canvas-parchment">
      <GlobalNav />
      <main className="pt-[44px] pb-[calc(49px+env(safe-area-inset-bottom))] md:pb-0">
        <AnimatedRoutes />
      </main>
      <MobileTabBar />
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/oauth" element={<OAuthCallback />} />
        <Route
          path="/*"
          element={
            <AuthGate>
              <AuthenticatedApp />
            </AuthGate>
          }
        />
      </Routes>
    </BrowserRouter>
  )
}
