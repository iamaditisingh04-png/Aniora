import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { adminApi, ApiError } from '../lib/adminApi'
import { usePageTitle } from '../lib/usePageTitle'
import { AdminButton, ErrorNote, Field, Input } from './ui'
import { Logo } from '../components/layout/Logo'

export default function AdminLogin() {
  usePageTitle('Admin Studio · sign in', { noindex: true })
  const navigate = useNavigate()
  const location = useLocation()
  const reduce = useReducedMotion()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    adminApi.session().then((session) => {
      if (session.authenticated) navigate('/admin', { replace: true })
    })
  }, [navigate])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await adminApi.login(email.trim(), password)
      const from = (location.state as { from?: string } | null)?.from
      navigate(from && from.startsWith('/admin') ? from : '/admin', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Sign in failed. The server did not respond.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#07060a] px-5 py-12">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(900px_500px_at_70%_-10%,rgba(139,95,181,0.22),transparent_65%)]" />
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full max-w-sm rounded-[8px] border border-white/[0.09] bg-white/[0.02] p-7 backdrop-blur"
      >
        <Logo />
        <p className="mt-6 text-[9px] uppercase tracking-[0.3em] text-lav/55">ANIORA Admin Studio</p>
        <h1 className="mt-2 font-display text-2xl font-semibold tracking-[-0.02em] text-bone">
          Operator sign in
        </h1>
        <p className="mt-2 text-[11px] leading-relaxed text-bone/40">
          Content management, publishing and media operations. Every action is audited.
        </p>

        <form onSubmit={(event) => void submit(event)} className="mt-6 space-y-4">
          <Field label="Email">
            <Input
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="admin@aniora.studio"
              required
            />
          </Field>
          <Field label="Password">
            <Input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </Field>
          <ErrorNote>{error}</ErrorNote>
          <AdminButton type="submit" disabled={busy} className="w-full">
            {busy ? 'Checking credentials…' : 'Enter the studio'}
          </AdminButton>
        </form>

        <p className="mt-5 text-[9.5px] leading-relaxed text-bone/25">
          The operator account is created on first server boot. Its one-time password is written to
          <code className="mx-1 rounded bg-white/[0.06] px-1 py-0.5 text-[9px] text-bone/50">
            server/data/admin-initial-password.txt
          </code>
          on the host — never to the browser.
        </p>

        <Link
          to="/"
          className="mt-6 inline-block text-[9px] uppercase tracking-[0.18em] text-bone/30 transition hover:text-bone/70"
        >
          ← Back to ANIORA
        </Link>
      </motion.div>
    </div>
  )
}
