import { motion, useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ApiError } from '../lib/adminApi'
import { useAuth } from '../lib/auth'
import { cn } from '../lib/cn'
import { timeAgo } from '../lib/format'
import { communityApi, type Debate, type DebateArgument } from '../lib/communityApi'
import { usePageTitle } from '../lib/usePageTitle'
import { CommentsSection } from '../components/community/CommentsSection'
import { Button } from '../components/ui/Button'
import { ArrowLeft, Check, Clock, Quote, Sparkle, Star, Trash } from '../components/ui/Icons'
import { VoteBar } from './Debates'

const AVATARS = [
  'from-purple/60 via-plum-deep to-ink text-lav',
  'from-ember/40 via-plum-deep to-ink text-ember',
  'from-grape/60 via-plum-deep to-ink text-bone',
  'from-lav/25 via-plum-deep to-ink text-lav',
]

const OPTION_ACTIVE = [
  'border-ember/50 bg-ember/[0.09]',
  'border-lav/50 bg-lav/[0.09]',
  'border-sky-300/40 bg-sky-300/[0.06]',
  'border-emerald-300/40 bg-emerald-300/[0.06]',
]
const OPTION_GLOW = ['bg-ember/15', 'bg-grape/20', 'bg-sky-300/10', 'bg-emerald-300/10']
const OPTION_TEXT = ['text-ember/70', 'text-lav/70', 'text-sky-200/70', 'text-emerald-200/70']
const OPTION_BORDER = ['border-l-ember/50', 'border-l-lav/50', 'border-l-sky-300/50', 'border-l-emerald-300/50']

function SideCard({
  index,
  label,
  votes,
  total,
  active,
  disabled,
  onVote,
}: {
  index: number
  label: string
  votes: number
  total: number
  active: boolean
  disabled: boolean
  onVote: () => void
}) {
  const percent = total ? Math.round((votes / total) * 100) : 0
  const tone = index % 4
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onVote}
      className={cn(
        'relative flex flex-1 flex-col items-start overflow-hidden rounded-[5px] border p-5 text-left transition disabled:cursor-not-allowed sm:p-6',
        active ? OPTION_ACTIVE[tone] : 'border-white/[0.09] bg-white/[0.02] hover:border-white/20',
      )}
    >
      <span
        className={cn(
          'pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full blur-3xl',
          OPTION_GLOW[tone],
        )}
      />
      <span className="relative flex w-full items-center justify-between gap-2">
        <span
          className={cn(
            'text-[8px] uppercase tracking-[0.22em]',
            OPTION_TEXT[tone],
          )}
        >
          Option {String.fromCharCode(65 + index)}
        </span>
        {active && (
          <span className="flex items-center gap-1 text-[8px] uppercase tracking-[0.14em] text-bone/60">
            <Check size={9} /> your vote
          </span>
        )}
      </span>
      <span className="relative mt-2 font-display text-[clamp(1.1rem,2vw,1.5rem)] font-semibold leading-tight text-bone">
        {label}
      </span>
      <span className="relative mt-4 flex items-baseline gap-1.5">
        <span className="font-display text-3xl font-semibold tabular-nums text-bone/90">{percent}%</span>
        <span className="text-[9px] uppercase tracking-[0.14em] text-bone/30">
          {votes} {votes === 1 ? 'vote' : 'votes'}
        </span>
      </span>
    </button>
  )
}

export default function DebateDetail() {
  const { slug = '' } = useParams()
  const { user } = useAuth()
  const reduce = useReducedMotion()
  const [debate, setDebate] = useState<Debate | null>(null)
  const [arguments_, setArguments] = useState<DebateArgument[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')
  const [side, setSide] = useState('a')
  const [argument, setArgument] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  usePageTitle(debate ? `${debate.title} · Debate Arena` : 'Debate Arena')

  const load = useCallback(async () => {
    try {
      const payload = await communityApi.debate(slug)
      setDebate(payload.debate)
      setArguments(payload.arguments)
      setError('')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'This debate could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [slug])

  useEffect(() => {
    setLoading(true)
    void load()
  }, [load])

  const percent = (votes: number) => (debate?.totalVotes ? Math.round((votes / debate.totalVotes) * 100) : 0)
  const visibleArguments = useMemo(
    () => (filter === 'all' ? arguments_ : arguments_.filter((item) => item.side === filter)),
    [arguments_, filter],
  )

  const vote = async (optionId: string) => {
    if (!debate) return
    setError('')
    try {
      const updated = await communityApi.voteDebate(debate.slug, optionId)
      setDebate(updated)
      setNotice('Vote recorded. You can change it while the debate is open.')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The vote did not register.')
    }
  }

  const submitArgument = async () => {
    if (!debate) return
    setBusy(true)
    setError('')
    try {
      await communityApi.addArgument(debate.slug, { side, body: argument })
      setArgument('')
      setNotice('Argument added to your side.')
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The argument was not posted.')
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="shell pb-24 pt-[130px]">
        <div className="skeleton h-10 w-2/3 rounded-sm" />
        <div className="skeleton mt-6 h-64 w-full rounded-[6px]" />
      </div>
    )
  }

  if (!debate || error === 'Debate not found.') {
    return (
      <div className="shell flex min-h-[70vh] flex-col items-center justify-center py-24 text-center">
        <p className="eyebrow mb-3">Debate Arena</p>
        <h1 className="font-display text-4xl font-semibold text-bone">This debate is not on the board</h1>
        <p className="mt-3 max-w-sm text-[12px] leading-relaxed text-bone/40">
          {error || 'It may have been removed, or the link is incomplete.'}
        </p>
        <Link
          to="/community/debates"
          className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 text-[9px] uppercase tracking-[0.18em] text-bone/65 hover:border-lav/45"
        >
          <ArrowLeft size={11} /> All debates
        </Link>
      </div>
    )
  }

  const closeDate = debate.closesAt
    ? new Date(debate.closesAt).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : null

  return (
    <div className="pb-24 pt-[104px]">
      <div className="shell">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/community/debates"
            className="inline-flex items-center gap-2 text-[9px] uppercase tracking-[0.18em] text-bone/35 transition hover:text-bone"
          >
            <ArrowLeft size={12} /> Debate Arena
          </Link>
          <p className="flex flex-wrap items-center gap-3 text-[8.5px] uppercase tracking-[0.16em] text-bone/25">
            <span>{debate.category}</span>
            {debate.official && <span className="text-lav/60">official topic</span>}
            <span className={debate.closed ? 'text-ember/70' : 'text-lav/60'}>
              {debate.closed ? 'voting closed' : 'voting open'}
            </span>
            {closeDate && (
              <span className="flex items-center gap-1.5">
                <Clock size={9} /> closes {closeDate}
              </span>
            )}
          </p>
        </div>

        <motion.header
          initial={reduce ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="mt-6 max-w-4xl"
        >
          {debate.featured && (
            <p className="mb-3 flex items-center gap-2 text-[8px] uppercase tracking-[0.2em] text-ember/80">
              <Star size={9} /> Featured
            </p>
          )}
          <h1 className="font-display text-[clamp(2rem,5vw,3.7rem)] font-extrabold uppercase leading-[0.95] tracking-[-0.04em] text-bone">
            {debate.title}
          </h1>
          {debate.description && (
            <p className="mt-4 max-w-2xl text-[12.5px] leading-relaxed text-bone/40">{debate.description}</p>
          )}
          <p className="mt-4 text-[8.5px] uppercase tracking-[0.16em] text-bone/25">
            {debate.totalVotes} votes · {debate.argumentCount} arguments · {debate.commentCount} comments
          </p>
        </motion.header>

        {error && (
          <p role="alert" className="mt-5 rounded-sm border border-red-400/25 bg-red-400/[0.06] px-4 py-3 text-[11px] text-red-200/80">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="mt-5 rounded-sm border border-lav/25 bg-lav/[0.05] px-4 py-3 text-[11px] text-lav/85">
            {notice}
          </p>
        )}

        <section className="mt-7 overflow-hidden rounded-[7px] border border-white/[0.08] bg-gradient-to-b from-white/[0.02] to-transparent p-4 sm:p-6">
          <div className="grid gap-3 sm:grid-cols-2">
            {debate.options.map((option, index) => (
              <SideCard
                key={option.id}
                index={index}
                label={option.label}
                votes={option.votes}
                total={debate.totalVotes}
                active={debate.myVote === option.id}
                disabled={!user || debate.closed}
                onVote={() => void vote(option.id)}
              />
            ))}
          </div>
          <div className="mt-5">
            <VoteBar debate={debate} />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[8.5px] uppercase tracking-[0.14em] text-bone/25">
              {debate.options.map((option) => (
                <span key={option.id}>{percent(option.votes)}% {option.label}</span>
              ))}
            </div>
          </div>
          {!user && (
            <p className="mt-4 border-t border-white/[0.06] pt-3 text-[9.5px] uppercase tracking-[0.14em] text-bone/30">
              <Link to="/login" className="text-lav hover:text-bone">Sign in</Link> to vote and add an argument.
            </p>
          )}
          {debate.closed && (
            <p className="mt-4 border-t border-white/[0.06] pt-3 text-[9.5px] uppercase tracking-[0.14em] text-ember/60">
              Voting is closed. The final count is community opinion, not a fact.
            </p>
          )}
        </section>

        <div className="mt-12 grid gap-10 lg:grid-cols-[1.35fr_0.65fr] lg:gap-12">
          <section>
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/[0.08] pb-3">
              <div>
                <p className="eyebrow mb-1.5">The arguments</p>
                <h2 className="font-display text-xl font-semibold text-bone">
                  Make the <span className="font-serif italic text-lav">case</span>
                </h2>
              </div>
              <div className="flex gap-1 rounded-full border border-white/[0.08] p-1">
                {[
                  { key: 'all', label: 'All' },
                  ...debate.options.map((_, index) => ({
                    key: String.fromCharCode(97 + index),
                    label: String.fromCharCode(65 + index),
                  })),
                ].map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setFilter(item.key)}
                    className={cn(
                      'rounded-full px-2.5 py-1 text-[8px] uppercase tracking-[0.14em] transition',
                      filter === item.key ? 'bg-white/[0.08] text-bone' : 'text-bone/30',
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {user && !debate.closed ? (
              <div className="mt-4 rounded-[5px] border border-white/[0.08] bg-white/[0.018] p-4">
                <div className="flex flex-wrap gap-1.5">
                  {debate.options.map((option, index) => {
                    const letter = String.fromCharCode(97 + index)
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setSide(letter)}
                        className={cn(
                          'rounded-full border px-3 py-1.5 text-[8.5px] uppercase tracking-[0.14em] transition',
                          side === letter ? OPTION_ACTIVE[index % 4] : 'border-white/10 text-bone/35',
                        )}
                      >
                        For {option.label}
                      </button>
                    )
                  })}
                </div>
                <textarea
                  value={argument}
                  onChange={(event) => setArgument(event.target.value)}
                  rows={3}
                  placeholder="State the claim, then the evidence or reading behind it. Keep it about the work."
                  className="mt-3 w-full resize-y rounded-sm border border-white/10 bg-[#0b0911] px-3 py-2.5 text-[12px] leading-relaxed text-bone/80 placeholder:text-bone/25 focus:border-lav/45 focus:outline-none"
                />
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-[8px] uppercase tracking-[0.12em] text-bone/20">{argument.length}/1500</span>
                  <Button
                    size="sm"
                    disabled={busy || argument.trim().length < 10}
                    onClick={() => void submitArgument()}
                  >
                    {busy ? 'Posting…' : 'Post argument'}
                  </Button>
                </div>
              </div>
            ) : (
              <p className="mt-4 rounded-sm border border-dashed border-white/10 p-4 text-[10.5px] leading-relaxed text-bone/30">
                {debate.closed
                  ? 'This debate is closed to new arguments. The record stays readable.'
                  : 'Sign in to add an argument to either side.'}
              </p>
            )}

            {visibleArguments.length === 0 ? (
              <div className="mt-6 rounded-sm border border-dashed border-white/10 px-5 py-10 text-center">
                <Quote size={18} className="mx-auto text-lav/35" />
                <p className="mt-3 font-display text-lg text-bone/65">No argument here yet.</p>
                <p className="mx-auto mt-1.5 max-w-sm text-[10.5px] leading-relaxed text-bone/30">
                  The count above is a vote, not a case. Be the first to actually make one.
                </p>
              </div>
            ) : (
              <ul className="mt-5 space-y-3">
                {visibleArguments.map((item) => (
                  <motion.li
                    key={item.id}
                    initial={reduce ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={cn(
                      'rounded-[5px] border-l-2 bg-white/[0.018] px-4 py-3.5',
                      OPTION_BORDER[(item.side.charCodeAt(0) - 97) % 4] || 'border-l-white/20',
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            'flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br text-[9px] font-semibold uppercase',
                            AVATARS[Math.abs(item.user.avatar) % AVATARS.length],
                          )}
                        >
                          {item.user.name.slice(0, 1)}
                        </span>
                        <Link
                          to={`/community/u/${item.user.id}`}
                          className="text-[10.5px] font-semibold text-bone/75 hover:text-lav"
                        >
                          {item.user.name}
                        </Link>
                        <span
                          className={cn(
                            'text-[8px] uppercase tracking-[0.14em]',
                            OPTION_TEXT[(item.side.charCodeAt(0) - 97) % 4],
                          )}
                        >
                          side {item.side.toUpperCase()}
                        </span>
                        <span className="text-[8px] uppercase tracking-[0.14em] text-bone/20">
                          {timeAgo(Date.parse(item.createdAt))}
                        </span>
                      </div>
                      {user?.id === item.user.id && !debate.closed && (
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm('Remove your argument?')) {
                              void communityApi.deleteArgument(item.id).then(load).catch(() => undefined)
                            }
                          }}
                          className="flex items-center gap-1 text-[8px] uppercase tracking-[0.12em] text-bone/20 hover:text-red-300"
                        >
                          <Trash size={9} /> Delete
                        </button>
                      )}
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-[12px] leading-relaxed text-bone/60">{item.body}</p>
                  </motion.li>
                ))}
              </ul>
            )}
          </section>

          <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-[5px] border border-white/[0.08] p-5">
              <p className="eyebrow mb-3">Arena notes</p>
              <ul className="space-y-3 text-[10.5px] leading-relaxed text-bone/40">
                <li className="flex gap-2">
                  <Sparkle size={11} className="mt-0.5 shrink-0 text-lav/50" />
                  Votes are editable while the debate is open. The bar shows live community counts.
                </li>
                <li className="flex gap-2">
                  <Sparkle size={11} className="mt-0.5 shrink-0 text-lav/50" />
                  Arguments are public and attributed. Edit by deleting and reposting.
                </li>
                <li className="flex gap-2">
                  <Sparkle size={11} className="mt-0.5 shrink-0 text-lav/50" />
                  No harassment, no unmarked spoilers, no pretending an opinion is canon.
                </li>
              </ul>
            </div>
            {user?.role === 'admin' && !debate.closed && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Close voting on this debate?')) {
                    void communityApi.closeDebate(debate.slug).then(load).catch(() => undefined)
                  }
                }}
                className="w-full rounded-full border border-white/12 py-2.5 text-[8.5px] uppercase tracking-[0.16em] text-bone/40 hover:border-ember/35 hover:text-ember"
              >
                Close this debate
              </button>
            )}
            <div className="rounded-[5px] border border-white/[0.08] p-5">
              <p className="text-[8px] uppercase tracking-[0.2em] text-bone/25">Community opinion</p>
              <p className="mt-2 font-serif text-sm italic leading-relaxed text-bone/40">
                The count records what readers chose today. It does not settle canon, quality or
                power scaling.
              </p>
            </div>
          </aside>
        </div>
      </div>

      <CommentsSection
        target={{ debateId: debate.id }}
        title="Arena comments"
        subtitle="Shortform reactions, follow-ups and replies. Arguments belong above; spoilers are marked."
      />
    </div>
  )
}
