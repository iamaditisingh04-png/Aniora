import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../lib/adminApi'
import { useAuth } from '../lib/auth'
import { cn } from '../lib/cn'
import { timeAgo } from '../lib/format'
import { communityApi, type FeedbackItem } from '../lib/communityApi'
import { usePageTitle } from '../lib/usePageTitle'
import { Button } from '../components/ui/Button'
import { ArrowRight, Check, Sparkle, Star } from '../components/ui/Icons'

const TYPES = [
  { key: 'bug', label: 'Bug', line: 'Something is broken or behaves unexpectedly.' },
  { key: 'feature', label: 'Feature', line: 'A capability the platform should have.' },
  { key: 'metadata', label: 'Metadata', line: 'Wrong title, episode, year, studio or art.' },
  { key: 'general', label: 'General', line: 'Anything else about the experience.' },
]

const STATUS_STYLE: Record<string, string> = {
  open: 'border-white/15 text-bone/45',
  triaged: 'border-sky-300/30 text-sky-200/75',
  planned: 'border-lav/35 text-lav/80',
  resolved: 'border-emerald-300/30 text-emerald-200/75',
  declined: 'border-white/10 text-bone/30',
}

export default function Feedback() {
  usePageTitle('Feedback · bugs, ideas and corrections')
  const { user } = useAuth()
  const reduce = useReducedMotion()
  const [type, setType] = useState('bug')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [rating, setRating] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [mine, setMine] = useState<FeedbackItem[]>([])
  const [loadingMine, setLoadingMine] = useState(true)

  const loadMine = () => {
    if (!user) {
      setLoadingMine(false)
      return
    }
    communityApi
      .myFeedback()
      .then((payload) => setMine(payload.feedback))
      .catch(() => undefined)
      .finally(() => setLoadingMine(false))
  }

  useEffect(loadMine, [user?.id])

  const submit = async () => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await communityApi.submitFeedback({ type, title, body, rating })
      setNotice('Received. Your report now has a status you can follow below.')
      setTitle('')
      setBody('')
      setRating(null)
      loadMine()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The report was not sent.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="pb-24 pt-[104px]">
      <header className="relative overflow-hidden pb-10 pt-8">
        <div className="pointer-events-none absolute -right-24 top-0 h-[380px] w-[480px] rounded-full bg-purple/15 blur-[130px]" />
        <div className="shell relative">
          <p className="eyebrow">Feedback portal</p>
          <h1 className="mt-3 max-w-3xl font-display text-[clamp(2.1rem,5vw,3.9rem)] font-extrabold uppercase leading-[0.93] tracking-[-0.04em] text-bone">
            Tell us what
            <br />
            <span className="font-serif font-normal normal-case italic text-lav">needs work.</span>
          </h1>
          <p className="mt-4 max-w-xl text-[12px] leading-relaxed text-bone/40">
            Bugs, feature ideas, metadata corrections and general notes all land in the same queue.
            Every submission gets a status and, when useful, a written response.
          </p>
        </div>
      </header>

      <div className="shell grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
        <section>
          {!user ? (
            <div className="rounded-[6px] border border-dashed border-white/12 p-8 text-center">
              <Sparkle size={20} className="mx-auto text-lav/40" />
              <p className="mt-4 font-display text-xl text-bone/70">Sign in to send feedback</p>
              <p className="mx-auto mt-2 max-w-sm text-[11px] leading-relaxed text-bone/30">
                An account lets us attach the report to you, show its status, and reply without
                losing the thread.
              </p>
              <div className="mt-5 flex justify-center gap-2">
                <Link to="/login" className="rounded-full bg-bone px-5 py-2.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-ink">
                  Sign in
                </Link>
                <Link to="/register" className="rounded-full border border-white/15 px-5 py-2.5 text-[9px] uppercase tracking-[0.16em] text-bone/65">
                  Create account
                </Link>
              </div>
            </div>
          ) : (
            <div className="rounded-[6px] border border-white/[0.08] bg-white/[0.018] p-5 sm:p-6">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {TYPES.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setType(item.key)}
                    className={cn(
                      'rounded-sm border px-3 py-2.5 text-left transition',
                      type === item.key
                        ? 'border-lav/45 bg-lav/[0.07]'
                        : 'border-white/[0.08] hover:border-white/20',
                    )}
                  >
                    <span className="block text-[9px] uppercase tracking-[0.14em] text-bone/70">{item.label}</span>
                    <span className="mt-1 block text-[8px] leading-snug text-bone/25">{item.line}</span>
                  </button>
                ))}
              </div>

              <label className="mt-4 block">
                <span className="mb-1 block text-[8px] uppercase tracking-[0.18em] text-bone/35">Summary</span>
                <input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="One line we can scan in the queue"
                  className="w-full rounded-sm border border-white/12 bg-[#0b0911] px-3 py-2.5 text-[12px] text-bone/85 focus:border-lav/45 focus:outline-none"
                />
              </label>
              <label className="mt-3 block">
                <span className="mb-1 block text-[8px] uppercase tracking-[0.18em] text-bone/35">Details</span>
                <textarea
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                  rows={5}
                  placeholder="What happened, what you expected, and how to reproduce it if it is a bug."
                  className="w-full resize-y rounded-sm border border-white/12 bg-[#0b0911] px-3 py-2.5 text-[12px] leading-relaxed text-bone/85 focus:border-lav/45 focus:outline-none"
                />
              </label>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
                <div>
                  <p className="text-[8px] uppercase tracking-[0.16em] text-bone/30">Rate the experience (optional)</p>
                  <div className="mt-1.5 flex gap-1">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        key={value}
                        type="button"
                        aria-label={`${value} out of 5`}
                        aria-pressed={rating === value}
                        onClick={() => setRating(rating === value ? null : value)}
                        className={cn(
                          'flex h-7 w-7 items-center justify-center rounded-full border transition',
                          rating != null && value <= rating
                            ? 'border-ember/40 bg-ember/[0.08] text-ember'
                            : 'border-white/10 text-bone/25 hover:text-bone/60',
                        )}
                      >
                        <Star size={10} />
                      </button>
                    ))}
                  </div>
                </div>
                <Button size="sm" disabled={busy || title.trim().length < 4 || body.trim().length < 10} onClick={() => void submit()}>
                  {busy ? 'Sending…' : 'Send report'}
                </Button>
              </div>
              {error && <p className="mt-3 text-[10.5px] text-red-300/80">{error}</p>}
              {notice && (
                <p role="status" className="mt-3 flex items-center gap-2 rounded-sm border border-lav/25 bg-lav/[0.05] px-3 py-2 text-[10.5px] text-lav/85">
                  <Check size={11} /> {notice}
                </p>
              )}
            </div>
          )}
        </section>

        <aside>
          <div className="flex items-end justify-between border-b border-white/[0.08] pb-3">
            <div>
              <p className="eyebrow mb-1.5">Your reports</p>
              <h2 className="font-display text-xl font-semibold text-bone">Status trail</h2>
            </div>
            <span className="text-[8px] uppercase tracking-[0.14em] text-bone/20">{mine.length} sent</span>
          </div>
          {!user ? (
            <p className="mt-4 text-[11px] leading-relaxed text-bone/30">
              Sign in to see reports you have sent and any administrator response.
            </p>
          ) : loadingMine ? (
            <div className="mt-4 space-y-2">
              {[0, 1].map((index) => (
                <div key={index} className="skeleton h-20 rounded-sm" />
              ))}
            </div>
          ) : mine.length === 0 ? (
            <p className="mt-4 rounded-sm border border-dashed border-white/10 p-5 text-[11px] leading-relaxed text-bone/30">
              Nothing sent yet. Your first report will appear here with its live status.
            </p>
          ) : (
            <ul className="mt-2">
              {mine.map((item) => (
                <motion.li
                  key={item.id}
                  initial={reduce ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="border-b border-white/[0.05] py-3.5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn('rounded-full border px-2 py-0.5 text-[7px] uppercase tracking-[0.12em]', STATUS_STYLE[item.status] || STATUS_STYLE.open)}>
                      {item.status}
                    </span>
                    <span className="text-[8px] uppercase tracking-[0.12em] text-bone/25">{item.type}</span>
                    <span className="text-[8px] uppercase tracking-[0.12em] text-bone/20">{timeAgo(Date.parse(item.createdAt))}</span>
                  </div>
                  <p className="mt-1.5 text-[11.5px] text-bone/70">{item.title}</p>
                  {item.adminResponse && (
                    <p className="mt-1.5 rounded-sm border-l-2 border-lav/35 bg-lav/[0.03] px-2.5 py-2 text-[10px] leading-relaxed text-bone/50">
                      {item.adminResponse}
                    </p>
                  )}
                </motion.li>
              ))}
            </ul>
          )}
          <div className="mt-5 rounded-sm border border-white/[0.07] p-4">
            <p className="text-[8px] uppercase tracking-[0.18em] text-bone/30">Where to ask for content</p>
            <p className="mt-1.5 text-[10.5px] leading-relaxed text-bone/35">
              Missing anime, seasons or subtitles belong in the Request Corner, where votes collect.
            </p>
            <Link to="/community/requests" className="mt-2.5 inline-flex items-center gap-1.5 text-[8.5px] uppercase tracking-[0.14em] text-lav/60 hover:text-lav">
              Request corner <ArrowRight size={10} />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  )
}
