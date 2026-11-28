import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../lib/adminApi'
import { useAuth } from '../lib/auth'
import { cn } from '../lib/cn'
import { timeAgo } from '../lib/format'
import { communityApi, type CommunityRequest } from '../lib/communityApi'
import { usePageTitle } from '../lib/usePageTitle'
import { Button } from '../components/ui/Button'
import { ArrowRight, Check, Clock, Plus, Sparkle, Star } from '../components/ui/Icons'

const CATEGORIES = [
  { key: 'anime', label: 'Missing anime' },
  { key: 'season', label: 'Season' },
  { key: 'episode', label: 'Episode' },
  { key: 'subtitles', label: 'Subtitles' },
  { key: 'recommendation', label: 'Recommendation' },
  { key: 'feature', label: 'Platform feature' },
  { key: 'correction', label: 'Metadata fix' },
]

const STATUSES = [
  { key: '', label: 'Every status' },
  { key: 'submitted', label: 'Submitted' },
  { key: 'review', label: 'Under review' },
  { key: 'planned', label: 'Planned' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'completed', label: 'Completed' },
  { key: 'declined', label: 'Declined' },
]

const STATUS_STYLE: Record<string, string> = {
  submitted: 'border-white/15 text-bone/50',
  review: 'border-sky-300/30 bg-sky-300/[0.05] text-sky-200/80',
  planned: 'border-lav/35 bg-lav/[0.06] text-lav/85',
  in_progress: 'border-ember/35 bg-ember/[0.06] text-ember/85',
  completed: 'border-emerald-300/30 bg-emerald-300/[0.05] text-emerald-200/80',
  declined: 'border-white/10 text-bone/30',
  merged: 'border-white/10 text-bone/30',
}

const labelOf = (key: string) => CATEGORIES.find((item) => item.key === key)?.label || key

function RequestCard({
  request,
  onToggle,
}: {
  request: CommunityRequest
  onToggle: (action: 'vote' | 'follow') => void
}) {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  return (
    <article className="rounded-[6px] border border-white/[0.08] bg-white/[0.018] p-4 transition hover:border-white/[0.14] sm:p-5">
      <div className="flex items-start gap-4">
        <button
          type="button"
          disabled={!user || request.status === 'merged'}
          onClick={() => onToggle('vote')}
          aria-pressed={request.voted}
          aria-label={`Vote for ${request.title}`}
          className={cn(
            'flex h-12 w-11 shrink-0 flex-col items-center justify-center rounded-sm border transition disabled:opacity-40',
            request.voted
              ? 'border-lav/45 bg-lav/[0.09] text-lav'
              : 'border-white/12 text-bone/50 hover:border-lav/30',
          )}
        >
          <Sparkle size={10} className={request.voted ? 'text-lav' : 'text-bone/25'} />
          <span className="mt-0.5 font-display text-[13px] font-semibold tabular-nums">{request.votes}</span>
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                'rounded-full border px-2 py-0.5 text-[7.5px] uppercase tracking-[0.12em]',
                STATUS_STYLE[request.status] || STATUS_STYLE.submitted,
              )}
            >
              {request.statusLabel}
            </span>
            <span className="text-[8px] uppercase tracking-[0.14em] text-bone/25">{labelOf(request.category)}</span>
            <span className="text-[8px] uppercase tracking-[0.14em] text-bone/20">
              {timeAgo(Date.parse(request.createdAt))}
            </span>
          </div>
          <h2 className="mt-2 font-display text-[1rem] font-semibold leading-snug text-bone/85">
            {request.title}
          </h2>
          <p className={cn('mt-1.5 text-[11.5px] leading-relaxed text-bone/40', !open && 'line-clamp-2')}>
            {request.description}
          </p>
          {request.description.length > 140 && (
            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              className="mt-1.5 text-[8px] uppercase tracking-[0.14em] text-lav/55 hover:text-lav"
            >
              {open ? 'Less' : 'Read more'}
            </button>
          )}

          {request.adminResponse && (
            <div className="mt-3 rounded-sm border-l-2 border-lav/40 bg-lav/[0.03] px-3 py-2">
              <p className="text-[7.5px] uppercase tracking-[0.16em] text-lav/60">ANIORA response</p>
              <p className="mt-1 whitespace-pre-wrap text-[11px] leading-relaxed text-bone/55">
                {request.adminResponse}
              </p>
            </div>
          )}

          {request.updates.length > 0 && (
            <details className="mt-3">
              <summary className="cursor-pointer text-[8px] uppercase tracking-[0.14em] text-bone/25 hover:text-bone/50">
                {request.updates.length} status update{request.updates.length === 1 ? '' : 's'}
              </summary>
              <ul className="mt-2 space-y-1.5 border-l border-white/10 pl-3">
                {request.updates.map((update, index) => (
                  <li key={`${update.createdAt}-${index}`} className="text-[9.5px] leading-relaxed text-bone/35">
                    <span className="text-bone/55">{update.status}</span> · {update.note} ·{' '}
                    {timeAgo(Date.parse(update.createdAt))}
                  </li>
                ))}
              </ul>
            </details>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
            <div className="flex items-center gap-2">
              <Link
                to={`/community/u/${request.user.id}`}
                className="flex items-center gap-1.5 text-[9px] text-bone/35 hover:text-lav"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full border border-white/10 text-[8px] font-semibold text-lav/60">
                  {request.user.name.slice(0, 1)}
                </span>
                {request.user.name}
              </Link>
              {request.followed && (
                <span className="flex items-center gap-1 text-[7.5px] uppercase tracking-[0.12em] text-lav/45">
                  <Check size={8} /> following
                </span>
              )}
            </div>
            {user && request.status !== 'merged' && (
              <button
                type="button"
                onClick={() => onToggle('follow')}
                className={cn(
                  'text-[8px] uppercase tracking-[0.14em] transition',
                  request.followed ? 'text-lav/60 hover:text-lav' : 'text-bone/30 hover:text-bone/65',
                )}
              >
                {request.followed ? 'Unfollow updates' : 'Follow updates'}
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}

export default function Requests() {
  usePageTitle('Request Corner · ask for what is missing')
  const { user } = useAuth()
  const reduce = useReducedMotion()
  const [requests, setRequests] = useState<CommunityRequest[]>([])
  const [status, setStatus] = useState('')
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState('top')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ category: 'anime', title: '', description: '' })

  const load = () => {
    setLoading(true)
    communityApi
      .requests({ status, category, sort })
      .then((payload) => {
        setRequests(payload.requests)
        setError('')
      })
      .catch(() => setError('The request desk could not be loaded.'))
      .finally(() => setLoading(false))
  }

  useEffect(load, [status, category, sort])

  const toggle = async (request: CommunityRequest, action: 'vote' | 'follow') => {
    try {
      const payload = await communityApi.toggleRequest(request.id, action)
      setRequests((current) =>
        current.map((item) =>
          item.id === request.id
            ? {
                ...item,
                votes: action === 'vote' ? payload.count : item.votes,
                voted: action === 'vote' ? payload.active : item.voted,
                followed: action === 'follow' ? payload.active : item.followed,
              }
            : item,
        ),
      )
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That action did not go through.')
    }
  }

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      await communityApi.createRequest(form)
      setNotice('Request filed. You follow it automatically, so status changes appear here.')
      setForm({ category: 'anime', title: '', description: '' })
      setFormOpen(false)
      load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The request was not filed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="pb-24 pt-[104px]">
      <header className="relative overflow-hidden border-b border-white/[0.06] pb-10 pt-8">
        <div className="pointer-events-none absolute -left-20 top-0 h-[340px] w-[460px] rounded-full bg-ember/[0.08] blur-[120px]" />
        <div className="shell relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="eyebrow">Request Corner</p>
            <h1 className="mt-3 max-w-3xl font-display text-[clamp(2.1rem,5vw,4rem)] font-extrabold uppercase leading-[0.93] tracking-[-0.04em] text-bone">
              Ask for the
              <br />
              <span className="font-serif font-normal normal-case italic text-lav">missing piece.</span>
            </h1>
            <p className="mt-4 max-w-xl text-[12px] leading-relaxed text-bone/40">
              A title the archive has not indexed, a season, an episode, a subtitle language, a
              recommendation, a platform feature or a metadata correction. Votes tell us what to do
              first.
            </p>
          </div>
          {user ? (
            <Button variant="outline" icon={<Plus size={12} />} onClick={() => setFormOpen((value) => !value)}>
              File a request
            </Button>
          ) : (
            <Link
              to="/login"
              className="rounded-full border border-white/15 px-5 py-2.5 text-[9px] uppercase tracking-[0.18em] text-bone/65 hover:border-lav/45 hover:text-bone"
            >
              Sign in to request
            </Link>
          )}
        </div>
      </header>

      <div className="shell mt-7">
        {notice && (
          <p role="status" className="mb-4 rounded-sm border border-lav/25 bg-lav/[0.05] px-4 py-3 text-[11px] text-lav/85">
            {notice}
          </p>
        )}
        {error && (
          <p role="alert" className="mb-4 rounded-sm border border-red-400/25 bg-red-400/[0.06] px-4 py-3 text-[11px] text-red-200/80">
            {error}
          </p>
        )}

        {formOpen && user && (
          <motion.section
            initial={reduce ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mb-5 overflow-hidden"
          >
            <div className="rounded-[6px] border border-lav/20 bg-lav/[0.025] p-5">
              <p className="eyebrow">New request</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-[190px_1fr]">
                <label>
                  <span className="mb-1 block text-[8px] uppercase tracking-[0.18em] text-bone/35">Category</span>
                  <select
                    value={form.category}
                    onChange={(event) => setForm({ ...form, category: event.target.value })}
                    className="w-full rounded-sm border border-white/12 bg-[#0b0911] px-3 py-2.5 text-[12px] text-bone/80 focus:border-lav/45 focus:outline-none"
                  >
                    {CATEGORIES.map((item) => (
                      <option key={item.key} value={item.key}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="mb-1 block text-[8px] uppercase tracking-[0.18em] text-bone/35">Title</span>
                  <input
                    value={form.title}
                    onChange={(event) => setForm({ ...form, title: event.target.value })}
                    placeholder="Name the title, season, language or feature"
                    className="w-full rounded-sm border border-white/12 bg-[#0b0911] px-3 py-2.5 text-[12px] text-bone/80 focus:border-lav/45 focus:outline-none"
                  />
                </label>
                <label className="sm:col-span-2">
                  <span className="mb-1 block text-[8px] uppercase tracking-[0.18em] text-bone/35">Details</span>
                  <textarea
                    value={form.description}
                    onChange={(event) => setForm({ ...form, description: event.target.value })}
                    rows={3}
                    placeholder="Enough detail to act on: what is missing, where you looked, what correct data should say."
                    className="w-full resize-y rounded-sm border border-white/12 bg-[#0b0911] px-3 py-2.5 text-[12px] text-bone/80 focus:border-lav/45 focus:outline-none"
                  />
                </label>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[8px] uppercase tracking-[0.12em] text-bone/25">
                  Duplicate titles are refused; vote on the open one instead
                </p>
                <Button size="sm" disabled={busy} onClick={() => void submit()}>
                  {busy ? 'Filing…' : 'File request'}
                </Button>
              </div>
            </div>
          </motion.section>
        )}

        <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.07] pb-4">
          {CATEGORIES.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setCategory(category === item.key ? '' : item.key)}
              className={cn(
                'rounded-full border px-3 py-1.5 text-[8px] uppercase tracking-[0.14em] transition',
                category === item.key
                  ? 'border-lav/40 bg-lav/[0.07] text-lav'
                  : 'border-white/10 text-bone/30 hover:text-bone/65',
              )}
            >
              {item.label}
            </button>
          ))}
          <span className="mx-1 hidden h-4 w-px bg-white/10 sm:block" />
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            aria-label="Filter by status"
            className="rounded-full border border-white/10 bg-transparent px-3 py-1.5 text-[8px] uppercase tracking-[0.14em] text-bone/45 focus:outline-none"
          >
            {STATUSES.map((item) => (
              <option key={item.key} value={item.key} className="bg-ink">
                {item.label}
              </option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value)}
            aria-label="Sort requests"
            className="rounded-full border border-white/10 bg-transparent px-3 py-1.5 text-[8px] uppercase tracking-[0.14em] text-bone/45 focus:outline-none"
          >
            <option value="top" className="bg-ink">Most voted</option>
            <option value="new" className="bg-ink">Newest</option>
          </select>
        </div>

        <div className="mt-5 space-y-2.5">
          {loading ? (
            [0, 1, 2].map((index) => <div key={index} className="skeleton h-36 rounded-[6px]" />)
          ) : requests.length === 0 ? (
            <div className="rounded-[6px] border border-dashed border-white/10 px-6 py-14 text-center">
              <Clock size={18} className="mx-auto text-lav/35" />
              <p className="mt-3 font-display text-xl text-bone/70">The desk is clear.</p>
              <p className="mx-auto mt-2 max-w-sm text-[11px] leading-relaxed text-bone/30">
                No requests match this filter. File the first one and it will sit here with a real
                status, not a placeholder vote count.
              </p>
            </div>
          ) : (
            requests.map((request) => (
              <RequestCard
                key={request.id}
                request={request}
                onToggle={(action) => void toggle(request, action)}
              />
            ))
          )}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-5">
          <p className="flex items-center gap-2 text-[8px] uppercase tracking-[0.14em] text-bone/20">
            <Star size={9} className="text-lav/40" /> Statuses: {STATUSES.filter((item) => item.key).map((item) => item.label).join(' · ')}
          </p>
          <Link to="/community/feedback" className="flex items-center gap-1.5 text-[8.5px] uppercase tracking-[0.14em] text-lav/55 hover:text-lav">
            Report a bug instead <ArrowRight size={10} />
          </Link>
        </div>
      </div>
    </div>
  )
}
