import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '../../lib/cn'
import { timeAgo } from '../../lib/format'
import { useAuth } from '../../lib/auth'
import {
  communityApi,
  type CommentNode,
  type Sticker,
} from '../../lib/communityApi'
import { ApiError } from '../../lib/adminApi'
import { Button } from '../ui/Button'
import { ArrowRight, Heart, Quote, Sparkle, Star, Trash } from '../ui/Icons'
import { StickerGlyph, StickerPicker } from './StickerPicker'

const AVATARS = [
  'from-purple/60 via-plum-deep to-ink text-lav',
  'from-ember/40 via-plum-deep to-ink text-ember',
  'from-grape/60 via-plum-deep to-ink text-bone',
  'from-lav/25 via-plum-deep to-ink text-lav',
]

const SORTS = [
  { key: 'new', label: 'Newest' },
  { key: 'top', label: 'Most liked' },
  { key: 'discussed', label: 'Most discussed' },
] as const

type Target = { animeId?: string; episodeId?: string; debateId?: string }

function Avatar({ name, avatar, size = 32 }: { name: string; avatar: number; size?: number }) {
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full border border-white/12 bg-gradient-to-br font-display font-semibold uppercase',
        AVATARS[Math.abs(avatar) % AVATARS.length],
      )}
      style={{ width: size, height: size, fontSize: size * 0.36 }}
      aria-hidden="true"
    >
      {name.slice(0, 1) || '?'}
    </span>
  )
}

function SpoilerBody({ body }: { body: string }) {
  const [revealed, setRevealed] = useState(false)
  if (revealed) return <p className="mt-1 whitespace-pre-wrap text-[12.5px] leading-relaxed text-bone/65">{body}</p>
  return (
    <button
      type="button"
      onClick={() => setRevealed(true)}
      className="mt-1.5 flex w-full items-center gap-2 rounded-sm border border-ember/25 bg-ember/[0.05] px-3 py-2 text-left text-[10.5px] uppercase tracking-[0.14em] text-ember/80 transition hover:border-ember/45"
    >
      <Sparkle size={11} /> Spoiler — tap to reveal
    </button>
  )
}

function CommentItem({
  node,
  depth,
  onChanged,
  stickers,
  target,
}: {
  node: CommentNode
  depth: number
  onChanged: () => void
  stickers: Sticker[]
  target: Target
}) {
  const { user } = useAuth()
  const reduce = useReducedMotion()
  const [replyOpen, setReplyOpen] = useState(false)
  const [replyBody, setReplyBody] = useState('')
  const [replySpoiler, setReplySpoiler] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editBody, setEditBody] = useState(node.body)
  const [editSpoiler, setEditSpoiler] = useState(node.spoiler)
  const [reportOpen, setReportOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const own = user?.id === node.user.id
  const admin = user?.role === 'admin'
  const sticker = stickers.find((item) => item.id === node.myReaction?.sticker)

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true)
    setError('')
    try {
      await action()
      onChanged()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That did not go through.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <motion.li
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className={cn(depth > 1 && 'ml-4 border-l border-white/[0.07] pl-4 sm:ml-6 sm:pl-5')}
    >
      <article className="group py-4">
        <div className="flex gap-3">
          <Link to={`/community/u/${node.user.id}`} aria-label={`${node.user.name}'s community profile`}>
            <Avatar name={node.user.name} avatar={node.user.avatar} />
          </Link>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <Link
                to={`/community/u/${node.user.id}`}
                className="text-[11.5px] font-semibold text-bone/85 transition hover:text-lav"
              >
                {node.user.name}
              </Link>
              {node.user.role === 'admin' ? (
                <span className="rounded-full border border-lav/30 bg-lav/[0.06] px-1.5 py-0.5 text-[7.5px] uppercase tracking-[0.14em] text-lav/80">
                  Archivist
                </span>
              ) : (
                node.user.badge && (
                  <span className="rounded-full border border-white/10 bg-white/[0.03] px-1.5 py-0.5 text-[7.5px] uppercase tracking-[0.12em] text-bone/35">
                    {node.user.badge}
                  </span>
                )
              )}
              {node.pinned && (
                <span className="rounded-full border border-ember/30 bg-ember/[0.06] px-1.5 py-0.5 text-[7.5px] uppercase tracking-[0.14em] text-ember/80">
                  Pinned
                </span>
              )}
              <span className="text-[9px] uppercase tracking-[0.14em] text-bone/25">
                {timeAgo(Date.parse(node.createdAt))}
                {node.editedAt ? ' · edited' : ''}
              </span>
            </div>

            {editing ? (
              <div className="mt-2 space-y-2">
                <textarea
                  value={editBody}
                  onChange={(event) => setEditBody(event.target.value)}
                  rows={3}
                  className="w-full resize-y rounded-sm border border-white/12 bg-[#0c0912] px-3 py-2 text-[12px] leading-relaxed text-bone/80 focus:border-lav/50 focus:outline-none"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.14em] text-bone/40">
                    <input
                      type="checkbox"
                      checked={editSpoiler}
                      onChange={(event) => setEditSpoiler(event.target.checked)}
                      className="accent-lav"
                    /> Spoiler
                  </label>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        await communityApi.editComment(node.id, { body: editBody, spoiler: editSpoiler })
                        setEditing(false)
                      })
                    }
                    className="text-[9px] uppercase tracking-[0.14em] text-lav hover:text-bone disabled:opacity-40"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="text-[9px] uppercase tracking-[0.14em] text-bone/35 hover:text-bone"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : node.status === 'deleted' ? (
              <p className="mt-1 text-[12px] italic text-bone/25">This comment was removed.</p>
            ) : node.spoiler ? (
              <SpoilerBody body={node.body} />
            ) : (
              <p className="mt-1 whitespace-pre-wrap text-[12.5px] leading-relaxed text-bone/65">{node.body}</p>
            )}

            {sticker && (
              <div className="mt-2 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] py-1 pl-1 pr-2.5">
                <StickerGlyph sticker={sticker} size="sm" />
                <span className="text-[8px] uppercase tracking-[0.12em] text-bone/35">{sticker.name}</span>
              </div>
            )}

            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={!user || busy}
                onClick={() =>
                  void run(() =>
                    communityApi.reactComment(node.id, {
                      value: node.myReaction?.value === 1 ? 0 : 1,
                      sticker: node.myReaction?.sticker,
                    }),
                  )
                }
                aria-pressed={node.myReaction?.value === 1}
                className={cn(
                  'flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[9px] tabular-nums transition disabled:opacity-40',
                  node.myReaction?.value === 1
                    ? 'border-lav/45 bg-lav/10 text-lav'
                    : 'border-white/10 text-bone/35 hover:text-bone/70',
                )}
                aria-label="Like this comment"
              >
                <Heart size={11} /> {node.score}
              </button>
              <button
                type="button"
                disabled={!user || busy}
                onClick={() =>
                  void run(() =>
                    communityApi.reactComment(node.id, {
                      value: node.myReaction?.value === -1 ? 0 : -1,
                      sticker: node.myReaction?.sticker,
                    }),
                  )
                }
                aria-pressed={node.myReaction?.value === -1}
                className={cn(
                  'flex h-7 items-center rounded-full border px-2 text-[9px] uppercase tracking-[0.1em] transition disabled:opacity-40',
                  node.myReaction?.value === -1
                    ? 'border-ember/40 bg-ember/[0.06] text-ember'
                    : 'border-white/10 text-bone/30 hover:text-bone/65',
                )}
              >
                Disagree
              </button>
              <button
                type="button"
                disabled={!user}
                onClick={() => setPickerOpen(true)}
                className="flex h-7 items-center gap-1.5 rounded-full border border-white/10 px-2.5 text-[9px] uppercase tracking-[0.1em] text-bone/35 transition hover:text-bone/75 disabled:opacity-40"
              >
                <Star size={10} /> Sticker
              </button>
              {depth < 3 && node.status !== 'deleted' && (
                <button
                  type="button"
                  disabled={!user}
                  onClick={() => setReplyOpen((value) => !value)}
                  className="h-7 rounded-full px-2 text-[9px] uppercase tracking-[0.12em] text-bone/35 transition hover:text-lav disabled:opacity-40"
                >
                  Reply
                </button>
              )}
              {own && node.status !== 'deleted' && (
                <>
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="h-7 rounded-full px-2 text-[9px] uppercase tracking-[0.12em] text-bone/30 transition hover:text-bone"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm('Delete this comment? Replies stay, without your text.')) {
                        void run(() => communityApi.deleteComment(node.id))
                      }
                    }}
                    className="flex h-7 items-center gap-1 rounded-full px-2 text-[9px] uppercase tracking-[0.12em] text-bone/30 transition hover:text-red-300 disabled:opacity-40"
                  >
                    <Trash size={9} /> Delete
                  </button>
                </>
              )}
              {!own && user && (
                <button
                  type="button"
                  onClick={() => setReportOpen((value) => !value)}
                  className="h-7 rounded-full px-2 text-[8.5px] uppercase tracking-[0.12em] text-bone/20 transition hover:text-ember/80"
                >
                  Report
                </button>
              )}
              {admin && depth === 1 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void run(() => communityApi.pinComment(node.id))}
                  className="h-7 rounded-full px-2 text-[8.5px] uppercase tracking-[0.12em] text-lav/45 transition hover:text-lav disabled:opacity-40"
                >
                  {node.pinned ? 'Unpin' : 'Pin'}
                </button>
              )}
              {admin && !own && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm(`Block ${node.user.name}? Their comments disappear for you.`)) {
                      void run(async () => {
                        await communityApi.block(node.user.id)
                      })
                    }
                  }}
                  className="h-7 rounded-full px-2 text-[8.5px] uppercase tracking-[0.12em] text-bone/20 transition hover:text-ember/80"
                >
                  Block
                </button>
              )}
            </div>

            {error && <p className="mt-2 text-[10px] text-red-300/80">{error}</p>}

            <AnimatePresence>
              {reportOpen && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="mt-2 flex flex-col gap-2 rounded-sm border border-white/[0.08] p-3 sm:flex-row">
                    <input
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      placeholder="What is wrong with this comment?"
                      className="min-w-0 flex-1 rounded-sm border border-white/10 bg-transparent px-2.5 py-2 text-[11px] text-bone/75 placeholder:text-bone/25 focus:border-lav/40 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={busy || reason.trim().length < 3}
                      onClick={() =>
                        void run(async () => {
                          await communityApi.reportComment(node.id, reason)
                          setReportOpen(false)
                          setReason('')
                        })
                      }
                      className="rounded-full border border-ember/30 px-3 py-1.5 text-[8.5px] uppercase tracking-[0.14em] text-ember/80 disabled:opacity-30"
                    >
                      Send report
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {replyOpen && (
              <div className="mt-3">
                <textarea
                  value={replyBody}
                  onChange={(event) => setReplyBody(event.target.value)}
                  rows={2}
                  autoFocus
                  placeholder={`Reply to ${node.user.name}…`}
                  className="w-full resize-y rounded-sm border border-white/12 bg-[#0c0912] px-3 py-2 text-[12px] leading-relaxed text-bone/80 placeholder:text-bone/25 focus:border-lav/50 focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.14em] text-bone/35">
                    <input
                      type="checkbox"
                      checked={replySpoiler}
                      onChange={(event) => setReplySpoiler(event.target.checked)}
                      className="accent-lav"
                    /> Contains spoilers
                  </label>
                  <Button
                    size="sm"
                    disabled={busy || replyBody.trim().length < 2}
                    onClick={() =>
                      void run(async () => {
                        await communityApi.addComment({
                          ...target,
                          parentId: node.id,
                          body: replyBody,
                          spoiler: replySpoiler,
                        })
                        setReplyBody('')
                        setReplyOpen(false)
                      })
                    }
                    icon={<ArrowRight size={11} />}
                  >
                    Reply
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </article>

      {node.children.length > 0 && (
        <ul>
          {node.children.map((child) => (
            <CommentItem
              key={child.id}
              node={child}
              depth={depth + 1}
              onChanged={onChanged}
              stickers={stickers}
              target={target}
            />
          ))}
        </ul>
      )}

      <StickerPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="React with a sticker"
        onPick={(picked) =>
          void run(() =>
            communityApi.reactComment(node.id, {
              value: node.myReaction?.value || 1,
              sticker: picked.id,
            }),
          )
        }
      />
    </motion.li>
  )
}

export function CommentsSection({
  target,
  title = 'The thread',
  subtitle = 'Discuss the story, not the people in it. Spoilers stay behind the warning.',
  compact = false,
}: {
  target: Target
  title?: string
  subtitle?: string
  compact?: boolean
}) {
  const { user } = useAuth()
  const reduce = useReducedMotion()
  const [threads, setThreads] = useState<CommentNode[]>([])
  const [total, setTotal] = useState(0)
  const [sort, setSort] = useState<(typeof SORTS)[number]['key']>('new')
  const [loading, setLoading] = useState(true)
  const [draft, setDraft] = useState('')
  const [spoiler, setSpoiler] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [stickers, setStickers] = useState<Sticker[]>([])

  const key = `${target.animeId || ''}|${target.episodeId || ''}|${target.debateId || ''}`

  const load = useCallback(async () => {
    try {
      const payload = await communityApi.comments(target, sort)
      setThreads(payload.threads)
      setTotal(payload.total)
      setError('')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The discussion could not be loaded.')
    } finally {
      setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, sort])

  useEffect(() => {
    setLoading(true)
    void load()
  }, [load])

  useEffect(() => {
    communityApi
      .stickers()
      .then((payload) => setStickers(payload.stickers))
      .catch(() => undefined)
  }, [])

  const submit = async () => {
    if (draft.trim().length < 2) return
    setBusy(true)
    setError('')
    try {
      await communityApi.addComment({ ...target, body: draft, spoiler })
      setDraft('')
      setSpoiler(false)
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The comment was not posted.')
    } finally {
      setBusy(false)
    }
  }

  const empty = !loading && threads.length === 0

  return (
    <section className={cn(compact ? 'mt-8' : 'shell mt-20 border-t border-white/[0.07] pt-10')}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">Community · discussion</p>
          <h2 className="font-display text-[clamp(1.4rem,2.4vw,2rem)] font-semibold tracking-[-0.02em] text-bone">
            {title.split(' ').slice(0, -1).join(' ')}{' '}
            <span className="font-serif italic text-lav">{title.split(' ').slice(-1)}</span>
          </h2>
          <p className="mt-2 max-w-xl text-[11px] leading-relaxed text-bone/35">{subtitle}</p>
        </div>
        <div className="flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.02] p-1">
          {SORTS.map((option) => (
            <button
              key={option.key}
              type="button"
              onClick={() => setSort(option.key)}
              className={cn(
                'rounded-full px-3 py-1.5 text-[8.5px] uppercase tracking-[0.14em] transition',
                sort === option.key ? 'bg-white/[0.08] text-bone' : 'text-bone/35 hover:text-bone/70',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 rounded-[5px] border border-white/[0.08] bg-white/[0.018] p-4">
        {user ? (
          <>
            <div className="flex gap-3">
              <Avatar name={user.name} avatar={user.avatar} size={30} />
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                rows={3}
                placeholder="Add a thought to the thread…"
                aria-label="Write a comment"
                className="min-w-0 flex-1 resize-y rounded-sm border border-white/10 bg-[#0b0911] px-3 py-2.5 text-[12px] leading-relaxed text-bone/80 placeholder:text-bone/25 focus:border-lav/45 focus:outline-none"
              />
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pl-0 sm:pl-[42px]">
              <div className="flex items-center gap-4">
                <label className="flex cursor-pointer items-center gap-1.5 text-[9px] uppercase tracking-[0.14em] text-bone/35">
                  <input
                    type="checkbox"
                    checked={spoiler}
                    onChange={(event) => setSpoiler(event.target.checked)}
                    className="accent-lav"
                  /> Mark as spoiler
                </label>
                <span className="text-[8.5px] uppercase tracking-[0.12em] text-bone/20">
                  {draft.length}/1200
                </span>
              </div>
              <Button
                size="sm"
                disabled={busy || draft.trim().length < 2}
                onClick={() => void submit()}
                icon={<ArrowRight size={11} />}
              >
                {busy ? 'Posting…' : 'Post comment'}
              </Button>
            </div>
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-[11px] text-bone/45">
              <Quote size={13} className="text-lav/50" /> Sign in to join the discussion.
            </p>
            <Link
              to="/login"
              className="rounded-full bg-bone px-4 py-2 text-[9px] font-semibold uppercase tracking-[0.16em] text-ink"
            >
              Sign in
            </Link>
          </div>
        )}
        {error && <p className="mt-3 text-[10.5px] text-red-300/80">{error}</p>}
      </div>

      <div className="mt-6 flex items-center justify-between border-b border-white/[0.07] pb-2">
        <p className="text-[9px] uppercase tracking-[0.18em] text-bone/30">
          {total} {total === 1 ? 'comment' : 'comments'}
        </p>
        <p className="text-[8.5px] uppercase tracking-[0.14em] text-bone/20">
          Reply depth 3 · be kind · no unmarked spoilers
        </p>
      </div>

      {loading ? (
        <div className="space-y-4 py-8">
          {[0, 1, 2].map((index) => (
            <div key={index} className="flex gap-3">
              <span className="skeleton h-8 w-8 rounded-full" />
              <div className="flex-1 space-y-2">
                <span className="skeleton block h-2.5 w-24 rounded-full" />
                <span className="skeleton block h-2.5 w-4/5 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : empty ? (
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col items-center py-12 text-center"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-white/[0.02] text-lav/50">
            <Quote size={18} />
          </span>
          <p className="mt-4 font-display text-lg text-bone/70">The thread is open.</p>
          <p className="mt-1.5 max-w-sm text-[11px] leading-relaxed text-bone/30">
            Nobody has written here yet. Start with the scene you cannot stop thinking about — no
            placeholder chatter, just yours.
          </p>
        </motion.div>
      ) : (
        <ul className="divide-y divide-white/[0.04]">
          {threads.map((node) => (
            <CommentItem
              key={node.id}
              node={node}
              depth={1}
              onChanged={() => void load()}
              stickers={stickers}
              target={target}
            />
          ))}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
        <Link
          to="/community/guidelines"
          className="text-[8.5px] uppercase tracking-[0.16em] text-bone/25 transition hover:text-lav"
        >
          Community guidelines
        </Link>
        <p className="text-[8.5px] uppercase tracking-[0.14em] text-bone/20">
          Report anything that breaks them
        </p>
      </div>
    </section>
  )
}
