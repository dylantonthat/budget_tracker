import { motion } from 'framer-motion'
import { NavLink, useNavigate } from 'react-router-dom'
import { navLinks } from '@/lib/navLinks'

export default function GlobalNav() {
  const navigate = useNavigate()

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    navigate('/login')
  }

  return (
    <motion.nav
      initial={{ y: -44 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.4, ease: [0.25, 0.1, 0.25, 1] }}
      className="fixed top-0 left-0 right-0 z-50 h-[44px] flex items-center px-4 sm:px-6 bg-black/70 backdrop-blur-frost backdrop-saturate-[180%] border-b border-white/[0.08]"
    >
      <span className="font-display text-white text-[15px] font-semibold tracking-tight mr-8 select-none">
        Budget
      </span>

      <div className="hidden md:flex items-center gap-2 flex-1">
        {navLinks.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.to === '/'}
            className={({ isActive }) =>
              `text-nav-link transition-colors rounded-md px-2 py-1 ${
                isActive ? 'text-white bg-white/10' : 'text-ink-48 hover:text-white hover:bg-white/5'
              }`
            }
          >
            {link.label}
          </NavLink>
        ))}
      </div>

      <button
        onClick={handleLogout}
        className="ml-auto text-nav-link text-ink-48 hover:text-white transition-colors rounded-md px-2 py-1 hover:bg-white/5"
      >
        Sign out
      </button>
    </motion.nav>
  )
}
