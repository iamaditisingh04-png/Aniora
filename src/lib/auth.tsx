import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { LibraryEntry } from './types'
import type { Preferences } from './preferences'
import { useLibrary } from './library'
import { usePreferences } from './preferences'
import { ApiError } from './adminApi'

export interface AccountUser {
  id: string
  email: string
  name: string
  role: 'user' | 'admin' | 'owner'
  avatar: number
  bio: string
  provider: string
  createdAt: string
}

interface BootstrapPayload {
  user: AccountUser
  library: LibraryEntry[]
  preferences: Partial<Preferences> | null
  progress: { animeId: number; episodeNumber: number; position: number }[]
}

interface AuthContextValue {
  user: AccountUser | null
  loading: boolean
  syncing: boolean
  lastSyncedAt: number | null
  signIn: (email: string, password: string) => Promise<AccountUser>
  signUp: (email: string, password: string, name: string) => Promise<void>
  signOut: () => Promise<void>
  requestReset: (email: string) => Promise<{ message: string; developmentToken?: string }>
  resetPassword: (token: string, password: string) => Promise<string>
  syncNow: () => Promise<void>
  error: string
}

const AuthContext = createContext<AuthContextValue | null>(null)

async function json<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {}
  if (init.body) headers['Content-Type'] = 'application/json'
  const response = await fetch(path, { credentials: 'same-origin', ...init, headers: { ...headers, ...(init.headers || {}) } })
  const text = await response.text()
  let payload: unknown = null
  try {
    payload = text ? JSON.parse(text) : null
  } catch {
    payload = null
  }
  if (!response.ok) {
    const data = (payload || {}) as { error?: string; missing?: string[] }
    throw new ApiError(data.error || `Request failed (${response.status})`, response.status, data.missing)
  }
  return payload as T
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { entries, profile, importEntries, updateProfile } = useLibrary()
  const { prefs, applyRemote } = usePreferences()
  const [user, setUser] = useState<AccountUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null)
  const [error, setError] = useState('')

  const ready = useRef(false)
  const lastLib = useRef('')
  const lastPrefs = useRef('')
  const lastProfile = useRef('')
  const entriesRef = useRef(entries)
  const prefsRef = useRef(prefs)
  const profileRef = useRef(profile)
  entriesRef.current = entries
  prefsRef.current = prefs
  profileRef.current = profile

  const hydrate = useCallback(
    async (payload: BootstrapPayload) => {
      setUser(payload.user)
      ready.current = false

      const merged = await json<{ entries: LibraryEntry[] }>('/api/me/library', {
        method: 'PUT',
        body: JSON.stringify({ entries: entriesRef.current }),
      })
      importEntries(merged.entries)

      if (payload.preferences && Object.keys(payload.preferences).length) {
        applyRemote(payload.preferences)
      } else {
        await json('/api/me/preferences', {
          method: 'PUT',
          body: JSON.stringify(prefsRef.current),
        })
      }

      updateProfile({
        name: payload.user.name,
        tagline: payload.user.bio || profileRef.current.tagline,
        avatar: payload.user.avatar,
      })

      lastLib.current = JSON.stringify(merged.entries)
      lastPrefs.current = JSON.stringify(payload.preferences ?? prefsRef.current)
      lastProfile.current = JSON.stringify({
        name: payload.user.name,
        tagline: payload.user.bio,
        avatar: payload.user.avatar,
      })
      ready.current = true
      setLastSyncedAt(Date.now())
    },
    [applyRemote, importEntries, updateProfile],
  )

  useEffect(() => {
    let cancelled = false
    /*
     * `/api/me/bootstrap` already answers with the session user, so a single
     * request restores state. Guests get a 401, which simply means "no session"
     * — previously this took two sequential round trips before the navbar knew
     * whether it should show Sign in or the account menu.
     */
    json<BootstrapPayload>('/api/me/bootstrap')
      .then(async (payload) => {
        if (cancelled) return
        await hydrate(payload)
        if (!cancelled) setLoading(false)
      })
      .catch(() => {
        if (cancelled) return
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* --------------------------- background sync ---------------------------- */
  useEffect(() => {
    if (!user || !ready.current) return
    const key = JSON.stringify(entries)
    if (key === lastLib.current) return
    const timer = window.setTimeout(() => {
      setSyncing(true)
      json<{ entries: LibraryEntry[] }>('/api/me/library', {
        method: 'PUT',
        body: JSON.stringify({ entries }),
      })
        .then(() => {
          lastLib.current = key
          setLastSyncedAt(Date.now())
        })
        .catch(() => setError('Your shelf could not sync. It is still saved in this browser.'))
        .finally(() => setSyncing(false))
    }, 900)
    return () => window.clearTimeout(timer)
  }, [entries, user])

  useEffect(() => {
    if (!user || !ready.current) return
    const key = JSON.stringify(prefs)
    if (key === lastPrefs.current) return
    const timer = window.setTimeout(() => {
      setSyncing(true)
      json('/api/me/preferences', { method: 'PUT', body: JSON.stringify(prefs) })
        .then(() => {
          lastPrefs.current = key
          setLastSyncedAt(Date.now())
        })
        .catch(() => setError('Preferences could not sync.'))
        .finally(() => setSyncing(false))
    }, 900)
    return () => window.clearTimeout(timer)
  }, [prefs, user])

  useEffect(() => {
    if (!user || !ready.current) return
    const key = JSON.stringify({ name: profile.name, tagline: profile.tagline, avatar: profile.avatar })
    if (key === lastProfile.current) return
    const timer = window.setTimeout(() => {
      json<{ user: AccountUser }>('/api/me/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name: profile.name, bio: profile.tagline, avatar: profile.avatar }),
      })
        .then((payload) => {
          lastProfile.current = JSON.stringify({
            name: payload.user.name,
            tagline: payload.user.bio,
            avatar: payload.user.avatar,
          })
          setLastSyncedAt(Date.now())
        })
        .catch(() => setError('Profile changes could not sync.'))
    }, 900)
    return () => window.clearTimeout(timer)
  }, [profile, user])

  const signIn = useCallback(
    async (email: string, password: string) => {
      setError('')
      const payload = await json<{ user: AccountUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })
      const bootstrap = await json<BootstrapPayload>('/api/me/bootstrap')
      await hydrate(bootstrap)
      return payload.user
    },
    [hydrate],
  )

  const signUp = useCallback(
    async (email: string, password: string, name: string) => {
      setError('')
      await json<{ user: AccountUser }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, name }),
      })
      const payload = await json<BootstrapPayload>('/api/me/bootstrap')
      await hydrate(payload)
    },
    [hydrate],
  )

  /**
   * Ends the server session and clears account state in the UI. The local
   * library, favorites and preferences stay untouched: signing out never
   * deletes saved data, on the server or in this browser.
   */
  const signOut = useCallback(async () => {
    setError('')
    try {
      await json('/api/auth/logout', { method: 'POST' })
    } catch {
      // The cookie may already be gone, or the network may be down. Either way
      // the UI must not stay stuck in a signed-in state.
      setError('Signed out on this device, but the server could not be reached.')
    }
    ready.current = false
    setUser(null)
    setSyncing(false)
    setLastSyncedAt(null)
    lastLib.current = ''
    lastPrefs.current = ''
    lastProfile.current = ''
  }, [])

  const requestReset = useCallback(
    (email: string) =>
      json<{ message: string; developmentToken?: string }>('/api/auth/password/request', {
        method: 'POST',
        body: JSON.stringify({ email }),
      }),
    [],
  )

  const resetPassword = useCallback(async (token: string, password: string) => {
    const payload = await json<{ message: string }>('/api/auth/password/reset', {
      method: 'POST',
      body: JSON.stringify({ token, password }),
    })
    return payload.message
  }, [])

  const syncNow = useCallback(async () => {
    if (!user) return
    setSyncing(true)
    try {
      const merged = await json<{ entries: LibraryEntry[] }>('/api/me/library', {
        method: 'PUT',
        body: JSON.stringify({ entries: entriesRef.current }),
      })
      importEntries(merged.entries)
      await json('/api/me/preferences', { method: 'PUT', body: JSON.stringify(prefsRef.current) })
      await json('/api/me/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          name: profileRef.current.name,
          bio: profileRef.current.tagline,
          avatar: profileRef.current.avatar,
        }),
      })
      lastLib.current = JSON.stringify(merged.entries)
      lastPrefs.current = JSON.stringify(prefsRef.current)
      setLastSyncedAt(Date.now())
      setError('')
    } catch {
      setError('Sync failed. Your data is still safe in this browser.')
    } finally {
      setSyncing(false)
    }
  }, [user, importEntries])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      syncing,
      lastSyncedAt,
      signIn,
      signUp,
      signOut,
      requestReset,
      resetPassword,
      syncNow,
      error,
    }),
    [
      user,
      loading,
      syncing,
      lastSyncedAt,
      signIn,
      signUp,
      signOut,
      requestReset,
      resetPassword,
      syncNow,
      error,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
