import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { cn } from '../../lib/cn'
import { useLibrary } from '../../lib/library'
import { useAuth } from '../../lib/auth'
import { useLockBodyScroll } from '../../lib/useLockBodyScroll'
import { Bookmark, Close, Gear, Menu, Search, Sparkle } from '../ui/Icons'
import { Logo } from './Logo'

const LINKS = [
  { to: '/', label: 'Home' },
  { to: '/discover', label: 'Discover' },
  { to: '/community', label: 'Community' },
  { to: '/mood', label: 'MoodMatch' },
  { to: '/library', label: 'Library' },
  { to: '/stats', label: 'Stats' },
  { to: '/profile', label: 'Profile' },
]

export function Navbar({ onSearch }: { onSearch: () => void }) {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const { entries, profile } = useLibrary()
  const { user } = useAuth()
  const reduce = useReducedMotion()

  useLockBodyScroll(menuOpen)
  useEffect(() => setMenuOpen(false), [location.pathname])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 28)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        onSearch()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onSearch])

  return (
    <>
      <motion.header
        className="fixed inset-x-0 top-0 z-50"
        initial={reduce ? false : { y: -30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.9, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
      >
        <div
          className={cn(
            'transition-all duration-500',
            scrolled ? 'border-b border-white/[0.08] bg-ink/70 backdrop-blur-xl' : 'border-b border-transparent',
          )}
        >
          <div
            className={cn(
              'shell flex items-center justify-between transition-all duration-500',
              scrolled ? 'h-[64px]' : 'h-[84px]',
            )}
          >
            <Logo />

            <nav className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.035] p-1 backdrop-blur-md lg:flex">
              {LINKS.map((link) => {
                const active =
                  link.to === '/' ? location.pathname === '/' : location.pathname.startsWith(link.to)
                return (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    className={cn(
                      'relative rounded-full px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] transition-colors duration-300',
                      active ? 'text-bone' : 'text-bone/45 hover:text-bone/85',
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="nav-pill"
                        className="absolute inset-0 rounded-full border border-white/10 bg-white/[0.08]"
                        transition={{ type: 'spring', stiffness: 340, damping: 32 }}
                      />
                    )}
                    <span className="relative">{link.label}</span>
                  </NavLink>
                )
              })}
            </nav>

            <div className="flex items-center gap-1.5 sm:gap-2.5">
              <button
                type="button"
                onClick={onSearch}
                className="group flex h-9 items-center gap-2 rounded-full border border-white/[0.09] bg-white/[0.03] pl-3 pr-2 text-bone/60 transition hover:border-lav/40 hover:text-bone sm:pr-3"
                aria-label="Search anime"
              >
                <Search size={15} />
                <span className="hidden text-[10px] uppercase tracking-[0.18em] sm:inline">Search</span>
                <kbd className="ml-1 hidden rounded border border-white/10 px-1.5 py-0.5 font-sans text-[9px] tracking-wide text-bone/35 sm:inline">
                  ⌘K
                </kbd>
              </button>

              <Link
                to="/settings"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.09] text-bone/55 transition hover:border-lav/40 hover:text-bone"
                aria-label="Personalization settings"
              >
                <Gear size={15} />
              </Link>

              {!user && (
                <Link
                  to="/login"
                  className="hidden h-9 items-center rounded-full border border-lav/35 bg-lav/[0.08] px-4 text-[9px] font-semibold uppercase tracking-[0.16em] text-lav transition hover:border-lav/60 hover:text-bone sm:flex"
                >
                  Sign in
                </Link>
              )}

              <Link
                to="/library"
                className="relative flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.09] text-bone/65 transition hover:border-lav/40 hover:text-bone"
                aria-label={`Watchlist, ${entries.length} titles`}
              >
                <Bookmark size={15} />
                {entries.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-lav px-1 text-[8px] font-bold text-ink">
                    {entries.length}
                  </span>
                )}
              </Link>

              <Link
                to="/profile"
                className="hidden h-9 w-9 items-center justify-center rounded-full border border-lav/30 bg-gradient-to-br from-purple/60 to-plum-deep text-[10px] font-bold uppercase text-lav transition hover:border-lav/70 sm:flex"
                aria-label="Profile"
              >
                {profile.name.slice(0, 1)}
              </Link>

              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.09] text-bone/70 transition hover:text-bone lg:hidden"
                aria-label="Open menu"
                aria-expanded={menuOpen}
              >
                <Menu size={17} />
              </button>
            </div>
          </div>
        </div>
      </motion.header>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            className="fixed inset-0 z-[70] flex flex-col bg-ink/97 backdrop-blur-2xl lg:hidden"
            initial={{ opacity: 0, clipPath: 'inset(0 0 100% 0)' }}
            animate={{ opacity: 1, clipPath: 'inset(0 0 0% 0)' }}
            exit={{ opacity: 0, clipPath: 'inset(0 0 100% 0)' }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="shell flex h-[84px] items-center justify-between">
              <Logo />
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/12 text-bone/80"
                aria-label="Close menu"
              >
                <Close size={18} />
              </button>
            </div>

            <div className="shell flex flex-1 flex-col justify-center pb-16">
              <nav className="flex flex-col">
                {LINKS.map((link, index) => (
                  <motion.div
                    key={link.to}
                    initial={{ opacity: 0, y: 22 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.12 + index * 0.06, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <Link
                      to={link.to}
                      className="flex items-baseline justify-between border-b border-white/[0.07] py-5"
                    >
                      <span className="font-display text-3xl font-semibold tracking-tight text-bone">
                        {link.label}
                      </span>
                      <span className="font-mono text-[10px] tracking-[0.3em] text-bone/30">
                        0{index + 1}
                      </span>
                    </Link>
                  </motion.div>
                ))}
              </nav>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.45 }}
                className="mt-10 flex flex-col gap-4"
              >
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    onSearch()
                  }}
                  className="flex h-12 items-center justify-center gap-2 rounded-full bg-bone text-[11px] font-semibold uppercase tracking-[0.2em] text-ink"
                >
                  <Search size={15} /> Search the universe
                </button>
                <div className="flex items-center justify-between gap-3">
                  <p className="flex items-center gap-2 text-[10px] uppercase tracking-[0.24em] text-bone/30">
                    <Sparkle size={12} /> {entries.length} titles in your library
                  </p>
                  <Link
                    to="/settings"
                    className="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.18em] text-lav-dim"
                  >
                    <Gear size={12} /> Settings
                  </Link>
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
