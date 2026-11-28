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
import { useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { TOUR_STEPS } from './tourSteps'
import { WelcomeScreen } from './WelcomeScreen'
import { TourOverlay } from './TourOverlay'

export type OnboardingStatus = 'completed' | 'skipped' | null

interface OnboardingValue {
  status: OnboardingStatus
  /** True while the welcome or the tour is on screen. */
  active: boolean
  /** Index of the visible step, or null when the tour is closed. */
  stepIndex: number | null
  startTour: (options?: { replay?: boolean }) => void
  dismissWelcome: () => void
}

const STORAGE_KEY = 'aniora.onboarding.v1'
const PRIVATE_PREFIXES = ['/admin', '/login', '/register', '/reset']

const OnboardingContext = createContext<OnboardingValue | null>(null)

export function useOnboarding(): OnboardingValue {
  const value = useContext(OnboardingContext)
  if (!value) throw new Error('useOnboarding must be used inside OnboardingProvider')
  return value
}

function readLocal(): OnboardingStatus {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { status?: string }
    return parsed.status === 'completed' || parsed.status === 'skipped' ? parsed.status : null
  } catch {
    return null
  }
}

function writeLocal(status: Exclude<OnboardingStatus, null>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ status, at: Date.now() }))
  } catch {
    /* storage may be unavailable — the tour still works for this session */
  }
}

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth()
  const location = useLocation()
  const [status, setStatus] = useState<OnboardingStatus>(() => readLocal())
  const [remoteReady, setRemoteReady] = useState(false)
  const [welcome, setWelcome] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [tour, setTour] = useState<{ index: number; replay: boolean } | null>(null)
  const seenThisSession = useRef(false)

  /* --------------------------- account hydration --------------------------- */

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      setStatus(readLocal())
      setRemoteReady(true)
      return
    }
    let cancelled = false
    setRemoteReady(false)
    fetch('/api/me/onboarding', { credentials: 'same-origin' })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: { status?: string } | null) => {
        if (cancelled) return
        const remote: OnboardingStatus =
          payload?.status === 'completed' || payload?.status === 'skipped' ? payload.status : null
        const local = readLocal()
        if (!remote && local) {
          // A guest who already finished the tour keeps that decision after
          // creating an account — carry it over instead of asking again.
          setStatus(local)
          void fetch('/api/me/onboarding', {
            method: 'PUT',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: local }),
          }).catch(() => undefined)
        } else {
          setStatus(remote)
        }
        setRemoteReady(true)
      })
      .catch(() => {
        if (cancelled) return
        setStatus(readLocal())
        setRemoteReady(true)
      })
    return () => {
      cancelled = true
    }
  }, [user, authLoading])

  /* ----------------------------- welcome gate ----------------------------- */

  const onPrivateRoute = PRIVATE_PREFIXES.some((prefix) => location.pathname.startsWith(prefix))

  useEffect(() => {
    if (!remoteReady || authLoading || status !== null || dismissed || tour || seenThisSession.current) {
      return
    }
    if (onPrivateRoute) return
    seenThisSession.current = true
    const timer = window.setTimeout(() => setWelcome(true), 1100)
    return () => window.clearTimeout(timer)
  }, [remoteReady, authLoading, status, dismissed, tour, onPrivateRoute])

  /* ------------------------------ persistence ----------------------------- */

  const persist = useCallback(
    async (next: Exclude<OnboardingStatus, null>) => {
      writeLocal(next)
      setStatus(next)
      if (!user) return
      try {
        await fetch('/api/me/onboarding', {
          method: 'PUT',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: next }),
        })
      } catch {
        /* localStorage still holds the decision; a later visit retries */
      }
    },
    [user],
  )

  const dismissWelcome = useCallback(() => {
    setWelcome(false)
    setDismissed(true)
    void persist('skipped')
  }, [persist])

  const startTour = useCallback((options?: { replay?: boolean }) => {
    setWelcome(false)
    setDismissed(true)
    setTour({ index: 0, replay: Boolean(options?.replay) })
  }, [])

  const finishTour = useCallback(() => {
    const replay = tour?.replay
    setTour(null)
    // Replaying an already-onboarded account never downgrades its state.
    if (replay && status !== null) return
    void persist('completed')
  }, [tour?.replay, status, persist])

  const skipTour = useCallback(() => {
    const replay = tour?.replay
    setTour(null)
    if (replay && status !== null) return
    void persist('skipped')
  }, [tour?.replay, status, persist])

  const goTo = useCallback((index: number) => {
    setTour((current) => (current ? { ...current, index } : current))
  }, [])

  const value = useMemo<OnboardingValue>(
    () => ({
      status,
      active: welcome || Boolean(tour),
      stepIndex: tour ? tour.index : null,
      startTour,
      dismissWelcome,
    }),
    [status, welcome, tour, startTour, dismissWelcome],
  )

  return (
    <OnboardingContext.Provider value={value}>
      {children}
      {welcome && (
        <WelcomeScreen
          signedIn={Boolean(user)}
          steps={TOUR_STEPS.length}
          onStart={() => startTour()}
          onSkip={dismissWelcome}
        />
      )}
      {tour && (
        <TourOverlay
          index={tour.index}
          replay={tour.replay}
          onIndexChange={goTo}
          onFinish={finishTour}
          onSkip={skipTour}
        />
      )}
    </OnboardingContext.Provider>
  )
}
