import { motion } from 'framer-motion'
import { NavLink, useNavigate } from 'react-router-dom'
import { navLinks } from '@/lib/navLinks'

const ease = [0.25, 0.1, 0.25, 1] as const

export default function GlobalNav() {
  const navigate = useNavigate()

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

      {/* Sign out — right anchor */}
      <div className="w-[160px] shrink-0 flex justify-end">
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
