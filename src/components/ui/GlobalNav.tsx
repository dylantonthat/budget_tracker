import { motion } from 'framer-motion'
import { NavLink, useNavigate } from 'react-router-dom'
import { navLinks } from '@/lib/navLinks'
import { useDarkMode } from '@/hooks/useDarkMode'

const ease = [0.25, 0.1, 0.25, 1] as const

function SunIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="4" fill="currentColor" />
      <path
        d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}

function MoonIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"
        fill="currentColor"
      />
    </svg>
  )
}

function DarkModeToggle({ isDark, onToggle }: { isDark: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="relative w-[28px] h-[28px] flex items-center justify-center text-white/50 hover:text-white/90 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/50 rounded-full"
    >
      <motion.span
        key={isDark ? 'moon' : 'sun'}
        initial={{ opacity: 0, scale: 0.6, rotate: -30 }}
        animate={{ opacity: 1, scale: 1, rotate: 0 }}
        exit={{ opacity: 0, scale: 0.6, rotate: 30 }}
        transition={{ duration: 0.2, ease: [0.25, 0.1, 0.25, 1] }}
        className="flex items-center justify-center"
      >
        {isDark ? <MoonIcon /> : <SunIcon />}
      </motion.span>
    </button>
  )
}

export default function GlobalNav() {
  const navigate = useNavigate()
  const { isDark, toggle } = useDarkMode()

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    navigate('/login')
  }

  return (
    <motion.nav
      initial={{ opacity: 0, y: -44 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease }}
      className="fixed top-0 left-0 right-0 z-50 h-[44px] flex items-center px-5 bg-black/80 backdrop-blur-frost backdrop-saturate-[180%] border-b border-white/[0.06]"
    >
      {/* Wordmark — left anchor */}
      <div className="w-[160px] shrink-0">
        <span className="font-display text-white text-[13px] font-semibold tracking-[-0.12px] select-none">
          Budget Tracker
        </span>
      </div>

      {/* Nav links — centered */}
      <div className="hidden md:flex items-center gap-0 flex-1 justify-center">
        {navLinks.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.to === '/'}
          >
            {({ isActive }) => (
              <span className="relative flex flex-col items-center px-3 py-1.5 cursor-pointer">
                <span
                  className={`text-nav-link transition-colors duration-150 ${
                    isActive ? 'text-white' : 'text-white/50 hover:text-white/80'
                  }`}
                >
                  {link.label}
                </span>
                {isActive && (
                  <motion.span
                    layoutId="nav-dot"
                    className="absolute bottom-0.5 w-1 h-1 rounded-full bg-white/50"
                    transition={{ duration: 0.22, ease }}
                  />
                )}
              </span>
            )}
          </NavLink>
        ))}
      </div>

      {/* Toggle + Sign out — right anchor */}
      <div className="w-[160px] shrink-0 flex items-center justify-end gap-3">
        <DarkModeToggle isDark={isDark} onToggle={toggle} />
        <button
          onClick={handleLogout}
          className="text-nav-link text-white/35 hover:text-white/70 transition-colors duration-150 px-2 py-1"
        >
          Sign out
        </button>
      </div>
    </motion.nav>
  )
}
