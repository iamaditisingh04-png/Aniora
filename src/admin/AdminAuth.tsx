import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { Navigate, NavLink, Outlet, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { adminApi, ApiError } from '../lib/adminApi'
import { cn } from '../lib/cn'
import { Logo } from '../components/layout/Logo'
import { usePrivatePage } from '../lib/usePageMeta'
import { AdminButton } from './ui'

interface AdminSessionValue {
  email: string
  role: 'owner' | 'admin'
  logout: () => Promise<void>
}

const AdminSessionContext = createContext<AdminSessionValue | null>(null)

export function useAdminSession(): AdminSessionValue {
  const value = useContext(AdminSessionContext)
  if (!value) throw new Error('useAdminSession must be used inside AdminLayout')
  return value
}

const NAV: { to: string; label: string; end?: boolean; ownerOnly?: boolean }[] = [
  { to: '/admin', label: 'Overview', end: true },
  { to: '/admin/anime', label: 'Catalogue' },
  { to: '/admin/media-control', label: 'Media control', ownerOnly: true },
  { to: '/admin/media', label: 'Catalogue media' },
  { to: '/admin/hero', label: 'Hero scenes', ownerOnly: true },
  { to: '/admin/community', label: 'Community' },
  { to: '/admin/audit', label: 'Audit log' },
]

export function AdminLayout() {
  usePrivatePage()
  const [state, setState] = useState<'loading' | 'anonymous' | 'ready'>('loading')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<'owner' | 'admin'>('admin')
  const [error, setError] = useState('')
  const location = useLocation()

  useEffect(() => {
    let cancelled = false
    adminApi
      .session()
      .then((session) => {
        if (cancelled) return
        if (session.authenticated) {
          setEmail(session.email || '')
          setRole(session.role === 'owner' ? 'owner' : 'admin')
          setState('ready')
        } else {
          setState('anonymous')
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(err instanceof ApiError && err.status === 401 ? '' : 'The admin server did not respond.')
        setState('anonymous')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const logout = useCallback(async () => {
    await adminApi.logout().catch(() => undefined)
    setState('anonymous')
  }, [])

  const value = useMemo<AdminSessionValue>(() => ({ email, role, logout }), [email, role, logout])
  const visibleNav = NAV.filter((item) => !item.ownerOnly || role === 'owner')

  if (state === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink">
        <span className="h-8 w-8 animate-spin rounded-full border border-white/15 border-t-lav" />
      </div>
    )
  }

  if (state === 'anonymous') {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />
  }

  return (
    <AdminSessionContext.Provider value={value}>
      <div className="min-h-screen bg-[#08070c] text-bone">
        <div className="mx-auto flex max-w-[1500px] flex-col lg:flex-row">
          <aside className="sticky top-0 z-30 flex shrink-0 items-center justify-between gap-4 border-b border-white/[0.07] bg-[#08070c]/95 px-4 py-3 backdrop-blur-xl lg:h-screen lg:w-[228px] lg:flex-col lg:items-stretch lg:border-b-0 lg:border-r lg:px-5 lg:py-6">
            <div className="lg:mb-8">
              <Logo />
              <p className="mt-2 hidden text-[8px] uppercase tracking-[0.3em] text-lav/50 lg:block">
                Admin Studio
              </p>
            </div>

            <nav className="hidden flex-1 flex-col gap-1 lg:flex">
              {visibleNav.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'relative rounded-sm px-3 py-2.5 text-[10px] uppercase tracking-[0.18em] transition',
                      isActive ? 'bg-white/[0.06] text-bone' : 'text-bone/40 hover:bg-white/[0.03] hover:text-bone/75',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <motion.span
                          layoutId="admin-nav-mark"
                          className="absolute left-0 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-full bg-lav"
                        />
                      )}
                      {item.label}
                    </>
                  )}
                </NavLink>
              ))}
            </nav>

            <div className="flex items-center gap-2 lg:hidden">
              <select
                aria-label="Admin section"
                value={location.pathname}
                onChange={(event) => {
                  window.location.href = event.target.value
                }}
                className="rounded-sm border border-white/12 bg-ink px-2 py-2 text-[10px] text-bone/70"
              >
                {visibleNav.map((item) => (
                  <option key={item.to} value={item.to}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="hidden border-t border-white/[0.07] pt-4 lg:block">
              <p className="truncate text-[10px] text-bone/55">{email}</p>
              <p className="mt-0.5 text-[8px] uppercase tracking-[0.2em] text-lav/50">
                {role === 'owner' ? 'Owner' : 'Administrator'}
              </p>
              <div className="mt-3 flex flex-col gap-2">
                <a
                  href="/"
                  className="text-[9px] uppercase tracking-[0.16em] text-bone/35 transition hover:text-bone"
                >
                  ← Public site
                </a>
                <AdminButton variant="outline" size="sm" onClick={() => void logout()}>
                  Sign out
                </AdminButton>
              </div>
            </div>
          </aside>

          <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
            <div className="mb-5 flex items-center justify-between lg:hidden">
              <p className="text-[9px] uppercase tracking-[0.24em] text-lav/60">Admin Studio</p>
              <div className="flex items-center gap-3">
                <a href="/" className="text-[9px] uppercase tracking-[0.16em] text-bone/40">
                  Site
                </a>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="text-[9px] uppercase tracking-[0.16em] text-bone/40"
                >
                  Sign out
                </button>
              </div>
            </div>
            {error && <p className="mb-4 text-[11px] text-ember">{error}</p>}
            <Outlet />
          </main>
        </div>
      </div>
    </AdminSessionContext.Provider>
  )
}
