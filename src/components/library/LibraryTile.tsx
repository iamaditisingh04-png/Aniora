import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { toCard } from '../../lib/card'
import { cn } from '../../lib/cn'
import { timeAgo } from '../../lib/format'
import { useLibrary } from '../../lib/library'
import { STATUS_META, STATUS_ORDER } from '../../lib/status'
import type { LibraryEntry, LibraryStatus } from '../../lib/types'
import { FavoriteButton } from '../ui/FavoriteButton'
import { EpisodeInput } from '../ui/EpisodeInput'
import { Check, Minus, Plus, RotateCcw, Trash } from '../ui/Icons'
import { ProgressBar } from '../ui/SaveButton'
import { SmartImage } from '../ui/SmartImage'
import { Tilt } from '../ui/Tilt'

/** One shelf record: poster, episode tracker, shelf and score in a single column. */
export function LibraryTile({ entry }: { entry: LibraryEntry }) {
  const { stepProgress, setProgress, setStatus, resetProgress, remove } = useLibrary()
  const seed = toCard(entry).seed
  const meta = STATUS_META[entry.status]
  const pct =
    entry.episodes && entry.episodes > 0
      ? Math.min(100, Math.round((entry.progress / entry.episodes) * 100))
      : entry.progress > 0
        ? 8
        : 0
  const atTotal = Boolean(entry.episodes && entry.progress >= entry.episodes)

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="group relative"
    >
      <div className="relative">
        <Link to={`/anime/${entry.id}`} className="block focus-visible:outline-offset-4">
          <Tilt max={5} className="poster-shell overflow-hidden rounded-[4px]">
            <div className="relative aspect-[2/3] w-full overflow-hidden">
              <SmartImage
                src={entry.cover}
                alt={entry.title}
                className="h-full w-full"
                imgClassName="transition-transform duration-[1.2s] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06]"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-ink/15 to-transparent opacity-95" />
              <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-ink/70 to-transparent" />

              <span
                className={cn(
                  'absolute left-2.5 top-2.5 z-[3] inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[7px] uppercase tracking-[0.14em] backdrop-blur-md',
                  meta.chip,
                )}
              >
                <span className={cn('h-1 w-1 rounded-full', meta.dot)} />
                {meta.short}
              </span>

              <div className="absolute inset-x-3 bottom-3 z-[3]">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[7.5px] uppercase tracking-[0.2em] text-bone/45">Episode</span>
                  <span className="font-display text-[13px] font-semibold tabular-nums text-bone/90">
                    {entry.progress}
                    <span className="text-bone/35"> / {entry.episodes ?? '?'}</span>
                  </span>
                </div>
                <ProgressBar className="mt-1.5" current={entry.progress} total={entry.episodes} />
              </div>
            </div>
          </Tilt>
        </Link>

        <div className="absolute right-2.5 top-2.5 z-[4]">
          <FavoriteButton seed={seed} size="sm" />
        </div>
      </div>

      <div className="mt-3">
        <div className="flex items-start justify-between gap-2">
          <Link
            to={`/anime/${entry.id}`}
            className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-bone/85 transition-colors hover:text-lav"
          >
            {entry.title}
          </Link>
          {entry.rating != null && (
            <span className="mt-0.5 shrink-0 text-[9px] tabular-nums text-bone/45">{entry.rating}/10</span>
          )}
        </div>
        <p className="mt-1 truncate text-[9px] uppercase tracking-[0.15em] text-bone/30">
          {[entry.year ? String(entry.year) : null, entry.genres[0], entry.episodes ? `${entry.episodes} eps` : null]
            .filter(Boolean)
            .join(' · ') || 'Anime'}
        </p>

        <div className="mt-2.5 flex items-center gap-1">
          <button
            type="button"
            onClick={() => stepProgress(seed, -1)}
            disabled={entry.progress === 0}
            aria-label={`Remove an episode from ${entry.title}`}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[3px] border border-white/10 text-bone/45 transition hover:border-lav/40 hover:text-bone disabled:pointer-events-none disabled:opacity-25"
          >
            <Minus size={10} />
          </button>
          <EpisodeInput
            value={entry.progress}
            max={entry.episodes}
            onCommit={(value) => setProgress(seed, value)}
            label={`Episodes watched of ${entry.title}`}
            className="flex-1"
          />
          <button
            type="button"
            onClick={() => stepProgress(seed, 1)}
            disabled={atTotal}
            aria-label={`Add an episode to ${entry.title}`}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[3px] border border-white/10 text-bone/45 transition hover:border-lav/40 hover:text-bone disabled:pointer-events-none disabled:opacity-25"
          >
            <Plus size={10} />
          </button>
          <span className="w-8 shrink-0 text-right text-[8px] tabular-nums tracking-[0.08em] text-bone/25">
            {pct}%
          </span>
        </div>

        <div className="mt-2 flex items-center gap-1.5">
          <select
            value={entry.status}
            onChange={(event) => setStatus(seed, event.target.value as LibraryStatus)}
            aria-label={`Shelf for ${entry.title}`}
            className="min-w-0 flex-1 cursor-pointer rounded-[3px] border border-white/[0.09] bg-ink px-1.5 py-1 text-[8px] uppercase tracking-[0.1em] text-bone/45 focus:border-lav/40 focus:outline-none"
          >
            {STATUS_ORDER.map((status) => (
              <option key={status} value={status} className="bg-ink text-bone">
                {STATUS_META[status].short}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setStatus(seed, 'completed')}
            disabled={entry.status === 'completed'}
            aria-label={`Mark ${entry.title} completed`}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/10 text-bone/40 transition hover:border-lav/40 hover:text-lav disabled:opacity-25"
          >
            <Check size={10} />
          </button>
          <button
            type="button"
            onClick={() => resetProgress(seed)}
            disabled={entry.progress === 0}
            aria-label={`Reset progress for ${entry.title}`}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/10 text-bone/35 transition hover:border-lav/40 hover:text-bone disabled:opacity-25"
          >
            <RotateCcw size={10} />
          </button>
          <button
            type="button"
            onClick={() => remove(entry.id)}
            aria-label={`Remove ${entry.title} from library`}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-bone/25 transition hover:text-red-300/80"
          >
            <Trash size={11} />
          </button>
        </div>

        <p className="mt-1.5 text-[8px] uppercase tracking-[0.14em] text-bone/20">
          Updated {timeAgo(entry.updatedAt)}
        </p>
      </div>
    </motion.article>
  )
}
