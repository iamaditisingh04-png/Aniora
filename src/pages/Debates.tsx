import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError } from '../lib/adminApi'
import { useAuth } from '../lib/auth'
import { cn } from '../lib/cn'
import { communityApi, type Debate } from '../lib/communityApi'
import { usePageTitle } from '../lib/usePageTitle'
import { Button } from '../components/ui/Button'
import { ArrowRight, Clock, Plus, Sparkle, Star } from '../components/ui/Icons'

const CATEGORIES = [
  { key: '', label: 'All' },
  { key: 'character', label: 'Character' },
  { key: 'protagonist', label: 'Protagonist' },
  { key: 'villain', label: 'Villain' },
  { key: 'storyline', label: 'Storyline' },
  { key: 'general', label: 'Open' },
]

export const OPTION_TONES = [
  'from-ember/80 to-ember/35',
  'from-grape/70 to-lav/70',
  'from-sky-300/60 to-cyan-500/35',
  'from-emerald-300/60 to-emerald-500/35',
]

export const optionLetter = (index: number) => String.fromCharCode(97 + index)

export function VoteBar({ debate, compact = false }: { debate: Debate; compact?: boolean }) {
  const total = Math.max(1, debate.totalVotes)
  return (
    <div className={cn('flex overflow-hidden rounded-full bg-white/[0.05]', compact ? 'h-1.5' : 'h-2')}>
      {debate.options.map((option, index) => (
        <motion.div
          key={option.id}
          className={cn('h-full bg-gradient-to-r', OPTION_TONES[index % OPTION_TONES.length])}
          animate={{ width: `${option.votes / total * 100}%` }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        />
      ))}
    </div>
  )
}

function DebateCard({ debate, onVote }: { debate: Debate; onVote: (optionId: string) => void }) {
  const { user } = useAuth()
  const percent = (votes: number) =>
    debate.totalVotes ? Math.round((votes / debate.totalVotes) * 100) : 0
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-[6px] border border-white/[0.08] bg-gradient-to-br from-white/[0.03] to-transparent p-5 transition hover:border-lav/25">
      <div className="flex items-start justify-between gap-3">
        <p className="flex flex-wrap items-center gap-2 text-[8px] uppercase tracking-[0.18em] text-bone/30">
          {debate.featured && <Star size={9} className="text-ember" />}
          <span>{debate.category}</span>
          <span className={cn(debate.closed ? 'text-ember/70' : 'text-lav/60')}>
            {debate.closed ? 'closed' : 'open'}
          </span>
        </p>
        <Link
          to={`/community/debates/${debate.slug}`}
          className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 text-bone/30 transition hover:border-lav/40 hover:text-lav"
          aria-label={`Open ${debate.title}`}
        >
          <ArrowRight size={11} />
        </Link>
      </div>

      <Link to={`/community/debates/${debate.slug}`} className="mt-3 block">
        <h2 className="font-display text-[1.05rem] font-semibold leading-snug tracking-[-0.01em] text-bone/90 transition group-hover:text-bone">
          {debate.title}
        </h2>
      </Link>
      {debate.description && (
        <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-bone/35">{debate.description}</p>
      )}

      <div className="mt-4 grid grid-cols-2 gap-2">
        {debate.options.map((option, index) => (
          <button
            key={option.id}
            type="button"
            disabled={!user || debate.closed}
            onClick={() => onVote(option.id)}
            className={cn(
              'relative overflow-hidden rounded-sm border px-3 py-2.5 text-left transition disabled:cursor-not-allowed',
              debate.myVote === option.id
                ? index === 0
                  ? 'border-ember/45 bg-ember/[0.08]'
                  : index === 1
                    ? 'border-lav/45 bg-lav/[0.08]'
                    : 'border-sky-300/40 bg-sky-300/[0.06]'
                : 'border-white/[0.08] hover:border-white/20',
              !user && 'opacity-80',
            )}
          >
            <span className="relative block truncate text-[10.5px] text-bone/75">{option.label}</span>
            <span className="relative mt-1 block text-[8px] uppercase tracking-[0.14em] text-bone/30">
              {percent(option.votes)}% · {option.votes}
            </span>
          </button>
        ))}
      </div>
      <div className="mt-3">
        <VoteBar debate={debate} compact />
      </div>
      <p className="mt-2 flex items-center justify-between text-[8px] uppercase tracking-[0.14em] text-bone/20">
        <span>{debate.totalVotes} votes · {debate.argumentCount} arguments</span>
        <span>{debate.commentCount} comments</span>
      </p>
      {!user && (
        <Link to="/login" className="mt-3 text-[8.5px] uppercase tracking-[0.14em] text-lav/55 hover:text-lav">
          Sign in to cast a vote
        </Link>
      )}
    </article>
  )
}

export default function Debates() {
  usePageTitle('Debate Arena · community debates')
  const navigate = useNavigate()
  const { user } = useAuth()
  const reduce = useReducedMotion()
  const [debates, setDebates] = useState<Debate[]>([])
  const [sort, setSort] = useState('trending')
  const [category, setCategory] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'character',
    sideA: '',
    sideB: '',
    sideC: '',
    sideD: '',
    closesAt: '',
  })

  const load = () => {
    setLoading(true)
    communityApi
      .debates(sort, category)
      .then((payload) => {
        setDebates(payload.debates)
        setError('')
      })
      .catch(() => setError('The arena could not be loaded.'))
      .finally(() => setLoading(false))
  }

  useEffect(load, [sort, category])

  const vote = async (slug: string, optionId: string) => {
    setError('')
    try {
      const updated = await communityApi.voteDebate(slug, optionId)
      setDebates((current) => current.map((debate) => (debate.slug === slug ? updated : debate)))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The vote did not register.')
    }
  }

  const create = async () => {
    setBusy(true)
    setError('')
    try {
      const payload = await communityApi.createDebate({
        ...form,
        options: [form.sideA, form.sideB, form.sideC, form.sideD]
          .map((option) => option.trim())
          .filter(Boolean),
        closesAt: form.closesAt ? new Date(form.closesAt).toISOString() : null,
      })
      navigate(`/community/debates/${payload.slug}`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The debate could not be opened.')
      setBusy(false)
    }
  }

  const featured = useMemo(() => debates.find((debate) => debate.featured), [debates])

  return (
    <div className="pb-24 pt-[104px]">
      <header className="relative overflow-hidden border-b border-white/[0.06] pb-10 pt-8">
        <div className="pointer-events-none absolute -right-16 -top-14 h-[380px] w-[520px] rounded-full bg-grape/15 blur-[120px]" />
        <div className="shell relative">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="eyebrow">Debate Arena</p>
              <h1 className="mt-3 max-w-3xl font-display text-[clamp(2.1rem,5vw,4rem)] font-extrabold uppercase leading-[0.93] tracking-[-0.04em] text-bone">
                Two sides. <span className="font-serif font-normal normal-case italic text-lav">One count.</span>
              </h1>
              <p className="mt-4 max-w-xl text-[12px] leading-relaxed text-bone/40">
                Anime and character matchups, best-of arguments and open questions. Votes show what
                the community thinks — never what is objectively true.
              </p>
            </div>
            {user ? (
              <Button
                variant="outline"
                icon={<Plus size={12} />}
                onClick={() => setFormOpen((value) => !value)}
              >
                Open a debate
              </Button>
            ) : (
              <Link
                to="/login"
                className="rounded-full border border-white/15 px-5 py-2.5 text-[9px] uppercase tracking-[0.18em] text-bone/65 transition hover:border-lav/45 hover:text-bone"
              >
                Sign in to debate
              </Link>
            )}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-2">
            {CATEGORIES.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setCategory(item.key)}
                className={cn(
                  'rounded-full border px-3.5 py-1.5 text-[8.5px] uppercase tracking-[0.16em] transition',
                  category === item.key
                    ? 'border-lav/45 bg-lav/[0.08] text-lav'
                    : 'border-white/10 text-bone/35 hover:text-bone/70',
                )}
              >
                {item.label}
              </button>
            ))}
            <span className="mx-1 hidden h-4 w-px bg-white/10 sm:block" />
            {[
              { key: 'trending', label: 'Trending' },
              { key: 'new', label: 'New' },
              { key: 'closing', label: 'Closing soon' },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setSort(item.key)}
                className={cn(
                  'text-[8.5px] uppercase tracking-[0.16em] transition',
                  sort === item.key ? 'text-bone' : 'text-bone/30 hover:text-bone/60',
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="shell mt-8">
        {error && (
          <p role="alert" className="mb-5 rounded-sm border border-red-400/25 bg-red-400/[0.06] px-4 py-3 text-[11px] text-red-200/80">
            {error}
          </p>
        )}

        {formOpen && user && (
          <motion.section
            initial={reduce ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mb-6 overflow-hidden"
          >
            <div className="rounded-[6px] border border-lav/20 bg-lav/[0.025] p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="eyebrow">New debate</p>
                  <h2 className="mt-1.5 font-display text-xl font-semibold text-bone">
                    Give the arena a question
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="text-[8.5px] uppercase tracking-[0.14em] text-bone/35 hover:text-bone"
                >
                  Close
                </button>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="sm:col-span-2">
                  <span className="mb-1 block text-[8px] uppercase tracking-[0.18em] text-bone/35">Topic</span>
                  <input
                    value={form.title}
                    onChange={(event) => setForm({ ...form, title: event.target.value })}
                    placeholder="e.g. Which studio has the strongest 2026 slate?"
                    className="w-full rounded-sm border border-white/12 bg-[#0b0911] px-3 py-2.5 text-[12px] text-bone/85 focus:border-lav/45 focus:outline-none"
                  />
                </label>
                <label>
                  <span className="mb-1 block text-[8px] uppercase tracking-[0.18em] text-bone/35">Side A</span>
                  <input
                    value={form.sideA}
                    onChange={(event) => setForm({ ...form, sideA: event.target.value })}
                    placeholder="First position"
                    className="w-full rounded-sm border border-white/12 bg-[#0b0911] px-3 py-2.5 text-[12px] text-bone/85 focus:border-lav/45 focus:outline-none"
                  />
                </label>
                <label>
                  <span className="mb-1 block text-[8px] uppercase tracking-[0.18em] text-bone/35">Side B</span>
                  <input
                    value={form.sideB}
                    onChange={(event) => setForm({ ...form, sideB: event.target.value })}
                    placeholder="Opposing position"
                    className="w-full rounded-sm border border-white/12 bg-[#0b0911] px-3 py-2.5 text-[12px] text-bone/85 focus:border-lav/45 focus:outline-none"
                  />
                </label>
                <label>
                  <span className="mb-1 block text-[8px] uppercase tracking-[0.18em] text-bone/35">Side C (optional)</span>
                  <input
                    value={form.sideC}
                    onChange={(event) => setForm({ ...form, sideC: event.target.value })}
                    placeholder="Third poll option"
                    className="w-full rounded-sm border border-white/12 bg-[#0b0911] px-3 py-2.5 text-[12px] text-bone/85 focus:border-lav/45 focus:outline-none"
                  />
                </label>
                <label>
                  <span className="mb-1 block text-[8px] uppercase tracking-[0.18em] text-bone/35">Side D (optional)</span>
                  <input
                    value={form.sideD}
                    onChange={(event) => setForm({ ...form, sideD: event.target.value })}
                    placeholder="Fourth poll option"
                    className="w-full rounded-sm border border-white/12 bg-[#0b0911] px-3 py-2.5 text-[12px] text-bone/85 focus:border-lav/45 focus:outline-none"
                  />
                </label>
                <label>
                  <span className="mb-1 block text-[8px] uppercase tracking-[0.18em] text-bone/35">Category</span>
                  <select
                    value={form.category}
                    onChange={(event) => setForm({ ...form, category: event.target.value })}
                    className="w-full rounded-sm border border-white/12 bg-[#0b0911] px-3 py-2.5 text-[12px] text-bone/85 focus:border-lav/45 focus:outline-none"
                  >
                    {CATEGORIES.filter((item) => item.key).map((item) => (
                      <option key={item.key} value={item.key}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="mb-1 block text-[8px] uppercase tracking-[0.18em] text-bone/35">
                    Closes (optional)
                  </span>
                  <input
                    type="datetime-local"
                    value={form.closesAt}
                    onChange={(event) => setForm({ ...form, closesAt: event.target.value })}
                    className="w-full rounded-sm border border-white/12 bg-[#0b0911] px-3 py-2.5 text-[12px] text-bone/85 focus:border-lav/45 focus:outline-none"
                  />
                </label>
                <label className="sm:col-span-2">
                  <span className="mb-1 block text-[8px] uppercase tracking-[0.18em] text-bone/35">
                    Framing (optional)
                  </span>
                  <textarea
                    value={form.description}
                    onChange={(event) => setForm({ ...form, description: event.target.value })}
                    rows={2}
                    placeholder="Set the terms without telling people what to conclude."
                    className="w-full resize-y rounded-sm border border-white/12 bg-[#0b0911] px-3 py-2.5 text-[12px] text-bone/85 focus:border-lav/45 focus:outline-none"
                  />
                </label>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[8.5px] uppercase tracking-[0.14em] text-bone/25">
                  Two debates per hour · community opinion only
                </p>
                <Button size="sm" disabled={busy} onClick={() => void create()}>
                  {busy ? 'Opening…' : 'Open debate'}
                </Button>
              </div>
            </div>
          </motion.section>
        )}

        {loading ? (
          <div className="grid gap-3 md:grid-cols-2">
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="skeleton h-64 rounded-[6px]" />
            ))}
          </div>
        ) : debates.length === 0 ? (
          <div className="rounded-[6px] border border-dashed border-white/10 px-6 py-14 text-center">
            <Sparkle size={20} className="mx-auto text-lav/40" />
            <p className="mt-4 font-display text-xl text-bone/70">No debates in this category yet.</p>
            <p className="mx-auto mt-2 max-w-sm text-[11px] leading-relaxed text-bone/30">
              Open one yourself, or widen the filter. The official matchups live under All.
            </p>
          </div>
        ) : (
          <>
            {featured && !category && (
              <motion.section
                initial={reduce ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-4 overflow-hidden rounded-[7px] border border-ember/20 bg-gradient-to-br from-ember/[0.06] via-transparent to-grape/[0.08] p-5 sm:p-7"
              >
                <p className="flex items-center gap-2 text-[8px] uppercase tracking-[0.2em] text-ember/80">
                  <Star size={9} /> Featured debate
                </p>
                <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                  <div className="max-w-2xl">
                    <h2 className="font-display text-[clamp(1.4rem,2.8vw,2.2rem)] font-semibold leading-tight tracking-[-0.02em] text-bone">
                      {featured.title}
                    </h2>
                    <p className="mt-2 text-[11.5px] leading-relaxed text-bone/40">{featured.description}</p>
                  </div>
                  <Link
                    to={`/community/debates/${featured.slug}`}
                    className="inline-flex shrink-0 items-center gap-2 rounded-full bg-bone px-5 py-2.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-ink"
                  >
                    Take a side <ArrowRight size={11} />
                  </Link>
                </div>
              </motion.section>
            )}
            <div className="grid gap-3 md:grid-cols-2">
              {debates.map((debate, index) => (
                <motion.div
                  key={debate.id}
                  initial={reduce ? false : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: Math.min(index, 6) * 0.04 }}
                >
                  <DebateCard debate={debate} onVote={(optionId) => void vote(debate.slug, optionId)} />
                </motion.div>
              ))}
            </div>
          </>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-5">
          <p className="flex items-center gap-2 text-[8.5px] uppercase tracking-[0.14em] text-bone/20">
            <Clock size={10} /> Debate results are community counts, not critical verdicts
          </p>
          <Link
            to="/community/guidelines"
            className="text-[8.5px] uppercase tracking-[0.16em] text-lav/50 hover:text-lav"
          >
            Debate rules
          </Link>
        </div>
      </div>
    </div>
  )
}
