import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../lib/auth'
import { cn } from '../../lib/cn'
import { ChevronDown, Gear, Logout, User } from '../ui/Icons'

/**
 * The single account control for signed-in readers: who is signed in, the way
 * back to profile settings, and Sign out. Signed-out visitors never see it —
 * the navbar renders its "Sign in" link instead, so there is exactly one
 * authentication entry point at any time.
 */
export function AccountMenu({ className }: { className?: string }) {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const reduce = useReducedMotion()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  /* Close on outside click, Escape, and after a route change. */
  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('touchstart', onPointerDown, { passive: true })
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('touchstart', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  if (!user) return null

  const initial = (user.name || user.email).slice(0, 1).toUpperCase()

  const handleSignOut = async () => {
    if (busy) return
    setBusy(true)
    try {
      await signOut()
    } finally {
      setBusy(false)
      setOpen(false)
      navigate('/', { replace: true })
    }
  }

  return (
    <div ref={root} className={cn('relative', className)}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${user.name || user.email}`}
        className={cn(
          'flex h-9 items-center gap-1.5 rounded-full border bg-gradient-to-br from-purple/60 to-plum-deep pl-1 pr-1 text-[10px] font-bold uppercase text-lav transition hover:border-lav/70',
          open ? 'border-lav/70' : 'border-lav/30',
        )}
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-ink/40">
          {initial}
        </span>
        <ChevronDown size={11} className={cn('mr-1 transition-transform', open && 'rotate-180')} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            aria-label="Account"
            initial={reduce ? false : { opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="absolute right-0 top-full z-[60] mt-2 w-[264px] origin-top-right overflow-hidden rounded-[6px] border border-white/15 bg-[#120E19] p-1.5 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.95)]"
          >
            <div className="border-b border-white/[0.08] px-3 pb-3 pt-2">
              <p className="truncate text-[12px] font-medium text-bone">{user.name || 'Reader'}</p>
              <p className="mt-0.5 truncate text-[10px] text-label">{user.email}</p>
              <p className="mt-2 text-[8px] uppercase tracking-[0.18em] text-lav">
                Signed in{user.provider === 'google' ? ' with Google' : ''}
              </p>
            </div>

            <Link
              role="menuitem"
              to="/profile"
              onClick={() => setOpen(false)}
              className="mt-1 flex items-center gap-2.5 rounded-[4px] px-3 py-2.5 text-[11px] text-secondary transition hover:bg-white/[0.06] hover:text-bone"
            >
              <User size={13} className="text-lav" /> Profile
            </Link>
            <Link
              role="menuitem"
              to="/library"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-[4px] px-3 py-2.5 text-[11px] text-secondary transition hover:bg-white/[0.06] hover:text-bone"
            >
              <Gear size={13} className="text-lav" /> Library &amp; settings
            </Link>

            <div className="my-1 h-px bg-white/[0.08]" />

            <button
              type="button"
              role="menuitem"
              onClick={() => void handleSignOut()}
              disabled={busy}
              className="flex w-full items-center gap-2.5 rounded-[4px] px-3 py-2.5 text-left text-[11px] text-secondary transition hover:bg-white/[0.06] hover:text-bone disabled:opacity-55"
            >
              <Logout size={13} className="text-lav" />
              {busy ? 'Signing out…' : 'Sign out'}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
