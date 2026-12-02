import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ApiError } from '../lib/adminApi'
import { useAuth } from '../lib/auth'
import { usePageTitle } from '../lib/usePageTitle'
import { Logo } from '../components/layout/Logo'

/**
 * Whether Google sign-in is configured changes at most once per deployment, so
 * the answer is requested once per page load rather than on every visit to
 * /login, /register or /reset.
 */
let providersRequest: Promise<{ google?: boolean }> | null = null

function loadProviders(): Promise<{ google?: boolean }> {
  if (!providersRequest) {
    providersRequest = fetch('/api/auth/providers')
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: { google?: boolean } | null) => ({ google: Boolean(payload?.google) }))
      .catch(() => ({ google: false }))
  }
  return providersRequest
}

type Mode = 'login' | 'register' | 'reset'

const COPY: Record<Mode, { eyebrow: string; title: string; line: string }> = {
  login: {
    eyebrow: 'Return to your universe',
    title: 'Welcome back.',
    line: 'Sign in to carry your shelf, progress and preferences across devices.',
  },
  register: {
    eyebrow: 'Begin a universe',
    title: 'Make it yours.',
    line: 'One account keeps every episode count, favourite and mood reading safe.',
  },
  reset: {
    eyebrow: 'Recover access',
    title: 'Reset the key.',
    line: 'We issue a one-time reset token. No account details are revealed.',
  },
}

export default function Auth({ mode }: { mode: Mode }) {
  const copy = COPY[mode]
  usePageTitle(
    mode === 'login' ? 'Sign in' : mode === 'register' ? 'Create account' : 'Reset password',
    { noindex: true },
  )
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const reduce = useReducedMotion()
  const { user, signIn, signUp, requestReset, resetPassword, loading } = useAuth()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [token, setToken] = useState(params.get('token') || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(params.get('error') || '')
  const [notice, setNotice] = useState('')
  const [resetStage, setResetStage] = useState<'request' | 'confirm'>(params.get('token') ? 'confirm' : 'request')
  const [googleAvailable, setGoogleAvailable] = useState(false)

  useEffect(() => {
    let cancelled = false
    void loadProviders().then((payload) => {
      if (!cancelled) setGoogleAvailable(Boolean(payload.google))
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!loading && user) navigate('/', { replace: true })
  }, [loading, user, navigate])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (mode === 'login') {
        await signIn(email.trim(), password)
        navigate('/', { replace: true })
      } else if (mode === 'register') {
        if (password !== confirm) throw new ApiError('The passwords do not match.', 400)
        await signUp(email.trim(), password, name.trim())
        navigate('/', { replace: true })
      } else if (resetStage === 'request') {
        const result = await requestReset(email.trim())
        setNotice(result.message)
        if (result.developmentToken) {
          setToken(result.developmentToken)
          setResetStage('confirm')
          setNotice('Development token issued below. Choose a new password.')
        }
      } else {
        if (password !== confirm) throw new ApiError('The passwords do not match.', 400)
        const message = await resetPassword(token.trim(), password)
        setNotice(message)
        setTimeout(() => navigate('/login', { replace: true }), 1200)
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-ink px-5 py-24">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(900px_520px_at_72%_0%,rgba(139,95,181,0.24),transparent_65%),radial-gradient(700px_400px_at_10%_90%,rgba(59,38,84,0.3),transparent_70%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-1/4 flex justify-center">
        <span className="select-none font-display text-[24vw] font-extrabold uppercase leading-none tracking-[-0.06em] text-white/[0.02]">
          Aniora
        </span>
      </div>

      <motion.div
        initial={reduce ? false : { opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full max-w-md rounded-[8px] border border-white/[0.09] bg-white/[0.02] p-7 backdrop-blur-sm sm:p-9"
      >
        <Link to="/" aria-label="ANIORA home">
          <Logo />
        </Link>
        <p className="mt-7 text-[9px] uppercase tracking-[0.3em] text-lav">{copy.eyebrow}</p>
        <h1 className="mt-2 font-display text-[clamp(1.8rem,4vw,2.4rem)] font-semibold leading-tight tracking-[-0.03em] text-bone">
          {copy.title}
        </h1>
        <p className="mt-2 text-[12px] leading-relaxed text-tertiary">{copy.line}</p>

        <form onSubmit={(event) => void submit(event)} className="mt-6 space-y-3.5">
          {mode === 'register' && (
            <label className="block">
              <span className="mb-1.5 block text-[8.5px] uppercase tracking-[0.2em] text-tertiary">Name</span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete="name"
                required
                maxLength={60}
                className="w-full rounded-sm border border-white/12 bg-[#0c0912] px-3 py-2.5 text-[13px] text-bone focus:border-lav/50 focus:outline-none"
              />
            </label>
          )}

          {mode !== 'reset' || resetStage === 'request' ? (
            <label className="block">
              <span className="mb-1.5 block text-[8.5px] uppercase tracking-[0.2em] text-tertiary">Email</span>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                required
                className="w-full rounded-sm border border-white/12 bg-[#0c0912] px-3 py-2.5 text-[13px] text-bone focus:border-lav/50 focus:outline-none"
              />
            </label>
          ) : (
            <label className="block">
              <span className="mb-1.5 block text-[8.5px] uppercase tracking-[0.2em] text-tertiary">Reset token</span>
              <input
                value={token}
                onChange={(event) => setToken(event.target.value)}
                required
                className="w-full rounded-sm border border-white/12 bg-[#0c0912] px-3 py-2.5 font-mono text-[12px] text-bone focus:border-lav/50 focus:outline-none"
              />
            </label>
          )}

          {mode !== 'reset' || resetStage === 'confirm' ? (
            <>
              <label className="block">
                <span className="mb-1.5 block text-[8.5px] uppercase tracking-[0.2em] text-tertiary">
                  {mode === 'reset' ? 'New password' : 'Password'}
                </span>
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  minLength={8}
                  required
                  className="w-full rounded-sm border border-white/12 bg-[#0c0912] px-3 py-2.5 text-[13px] text-bone focus:border-lav/50 focus:outline-none"
                />
              </label>
              {(mode === 'register' || mode === 'reset') && (
                <label className="block">
                  <span className="mb-1.5 block text-[8.5px] uppercase tracking-[0.2em] text-tertiary">
                    Confirm password
                  </span>
                  <input
                    type="password"
                    value={confirm}
                    onChange={(event) => setConfirm(event.target.value)}
                    autoComplete="new-password"
                    minLength={8}
                    required
                    className="w-full rounded-sm border border-white/12 bg-[#0c0912] px-3 py-2.5 text-[13px] text-bone focus:border-lav/50 focus:outline-none"
                  />
                </label>
              )}
            </>
          ) : null}

          {error && (
            <p role="alert" className="rounded-sm border border-red-400/25 bg-red-400/[0.06] px-3 py-2 text-[11px] text-red-200/80">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="rounded-sm border border-lav/25 bg-lav/[0.06] px-3 py-2 text-[11px] text-lav">
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="mt-1 flex h-11 w-full items-center justify-center rounded-full bg-bone text-[10px] font-semibold uppercase tracking-[0.18em] text-ink transition hover:bg-white disabled:opacity-50"
          >
            {busy
              ? 'Working…'
              : mode === 'login'
                ? 'Sign in'
                : mode === 'register'
                  ? 'Create account'
                  : resetStage === 'request'
                    ? 'Issue reset token'
                    : 'Set new password'}
          </button>
        </form>

        {mode === 'login' && (
          <>
            <div className="my-5 flex items-center gap-3 text-[8px] uppercase tracking-[0.2em] text-label">
              <span className="h-px flex-1 bg-white/10" /> or <span className="h-px flex-1 bg-white/10" />
            </div>
            {googleAvailable ? (
              <a
                href="/api/auth/google/start"
                className="flex h-10 w-full items-center justify-center gap-2 rounded-full border border-white/15 text-[10px] font-semibold uppercase tracking-[0.16em] text-secondary transition hover:border-lav/45 hover:text-bone"
              >
                Continue with Google
              </a>
            ) : (
              <p className="rounded-sm border border-white/[0.08] px-3 py-2.5 text-center text-[9.5px] leading-relaxed text-label">
                Google sign-in becomes available when GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and
                GOOGLE_REDIRECT_URI are set on the server.
              </p>
            )}
          </>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-[9.5px] uppercase tracking-[0.16em] text-label">
          {mode === 'login' ? (
            <>
              <Link to="/register" className="transition hover:text-bone">
                Create an account
              </Link>
              <Link to="/reset" className="transition hover:text-bone">
                Forgot password?
              </Link>
            </>
          ) : mode === 'register' ? (
            <Link to="/login" className="transition hover:text-bone">
              Already have an account? Sign in
            </Link>
          ) : (
            <Link to="/login" className="transition hover:text-bone">
              Back to sign in
            </Link>
          )}
        </div>

        <p className="mt-6 border-t border-white/[0.06] pt-4 text-[9px] leading-relaxed text-label">
          Passwords are hashed with scrypt and never stored in the browser. Sessions use an HttpOnly
          cookie. Browsing without an account keeps everything in this browser only.
        </p>
      </motion.div>
    </div>
  )
}
