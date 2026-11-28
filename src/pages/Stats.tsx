import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '../lib/cn'
import { timeAgo } from '../lib/format'
import { useLibrary } from '../lib/library'
import { STATUS_META, STATUS_ORDER } from '../lib/status'
import type { LibraryStatus } from '../lib/types'
import { usePageTitle } from '../lib/usePageTitle'
import { ButtonLink } from '../components/ui/Button'
import { ArrowRight, Star, Trash } from '../components/ui/Icons'
import { ProgressBar } from '../components/ui/SaveButton'
import { SmartImage } from '../components/ui/SmartImage'

const STATUS_COLORS: Record<LibraryStatus, string> = {
  watching: '#E0AA84',
  completed: '#CBB9E8',
  planned: '#8F889E',
  onhold: '#8B5FB5',
  dropped: '#C97B7B',
}

const EASE = [0.22, 1, 0.36, 1] as const

function useCountUp(target: number, duration = 1.1) {
  const reduce = useReducedMotion()
  const [value, setValue] = useState(reduce ? target : 0)

  useEffect(() => {
    if (reduce || document.hidden) {
      setValue(target)
      return
    }
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / (duration * 1000))
      const eased = 1 - Math.pow(1 - progress, 3)
      setValue(target * eased)
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    // Background tabs pause frames; make sure the final figure still lands.
    const settle = window.setTimeout(() => setValue(target), duration * 1000 + 150)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(settle)
    }
  }, [target, duration, reduce])

  return value
}

function AnimatedNumber({ value, decimals = 0 }: { value: number; decimals?: number }) {
  const display = useCountUp(value)
  return <>{decimals ? display.toFixed(decimals) : Math.round(display).toLocaleString()}</>
}

export default function Stats() {
  usePageTitle('Statistics', { noindex: true })
  const { entries, stats } = useLibrary()

  const segments = useMemo(() => {
    const total = stats.total || 1
    let cursor = 0
    return STATUS_ORDER.map((status) => {
      const count = stats.shelfCounts[status]
      const fraction = count / total
      const segment = { status, count, fraction, offset: cursor }
      cursor += fraction
      return segment
    }).filter((segment) => segment.count > 0)
  }, [stats])

  const rated = useMemo(() => entries.filter((entry) => entry.rating != null), [entries])
  const buckets = useMemo(
    () =>
      Array.from({ length: 10 }, (_, index) => ({
        score: index + 1,
        count: rated.filter((entry) => Math.round(entry.rating as number) === index + 1).length,
      })),
    [rated],
  )
  const maxBucket = Math.max(1, ...buckets.map((bucket) => bucket.count))
  const maxGenre = Math.max(1, ...stats.topGenres.map((genre) => genre.count))
  const recent = useMemo(
    () =>
      [...entries]
        .sort((a, b) => (b.lastEpisodeAt ?? b.updatedAt) - (a.lastEpisodeAt ?? a.updatedAt))
        .slice(0, 6),
    [entries],
  )

  const radius = 76
  const circumference = 2 * Math.PI * radius

  const headline: { label: string; value: number; note: string; decimals?: number }[] = [
    { label: 'Titles tracked', value: stats.total, note: `${stats.favorites} favorites` },
    { label: 'Completed', value: stats.completed, note: `${stats.completion}% of the shelf` },
    { label: 'Watching now', value: stats.watching, note: `${stats.onhold} on hold` },
    { label: 'Episodes watched', value: stats.episodes, note: `${stats.hours} hours` },
    {
      label: 'Mean score',
      value: stats.meanRating ?? 0,
      decimals: 1,
      note: stats.rated ? `${stats.rated} rated titles` : 'no scores yet',
    },
    { label: 'Watchlist', value: stats.planned, note: `${stats.dropped} dropped` },
  ]

  return (
    <div className="pt-[104px]">
      <header className="relative overflow-hidden pb-10 pt-10 md:pt-14">
        <div className="pointer-events-none absolute -right-24 top-0 h-[340px] w-[520px] rounded-full bg-purple/12 blur-[120px]" />
        <div className="shell relative">
          <p className="eyebrow mb-5">Statistics · the arithmetic of evenings</p>
          <h1 className="max-w-4xl font-display text-[clamp(2rem,5.4vw,4.4rem)] font-extrabold uppercase leading-[0.94] tracking-[-0.04em] text-bone">
            What the hours
            <br />
            <span className="font-serif font-normal normal-case italic text-lav">actually became</span>
          </h1>
          <p className="mt-5 max-w-lg text-sm leading-relaxed text-bone/45">
            Every number here is calculated from your own library — episodes logged, shelves moved,
            scores given. Nothing is decorative.
          </p>
        </div>
      </header>

      {entries.length === 0 ? (
        <div className="shell pb-24">
          <div className="relative overflow-hidden rounded-sm border border-white/[0.08] bg-charcoal/30 px-6 py-20 text-center">
            <div className="pointer-events-none absolute left-1/2 top-0 h-[260px] w-[400px] -translate-x-1/2 rounded-full bg-purple/15 blur-[100px]" />
            <div className="relative">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-lav/25 text-lav/70">
                <Star size={20} />
              </span>
              <h2 className="mt-6 font-display text-2xl font-semibold text-bone">
                Statistics need a shelf first.
              </h2>
              <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-bone/40">
                Save a few titles and log an episode. This page fills itself from there — no sample
                data, no invented hours.
              </p>
              <div className="mt-7 flex justify-center gap-3">
                <ButtonLink to="/discover">Find titles</ButtonLink>
                <ButtonLink to="/library" variant="outline">
                  Open library
                </ButtonLink>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="shell pb-24">
          <div className="grid grid-cols-2 gap-x-6 gap-y-7 border-y border-white/[0.08] py-7 sm:grid-cols-3 lg:grid-cols-6">
            {headline.map((item, index) => (
              <motion.div
                key={item.label}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.05, ease: EASE }}
              >
                <p className="text-[8px] uppercase tracking-[0.22em] text-bone/30">{item.label}</p>
                <p className="mt-2 font-display text-[1.85rem] font-semibold leading-none text-bone/90">
                  <AnimatedNumber value={item.value} decimals={item.decimals} />
                </p>
                <p className="mt-1.5 text-[8.5px] uppercase tracking-[0.14em] text-bone/25">{item.note}</p>
              </motion.div>
            ))}
          </div>

          <div className="mt-14 grid gap-12 lg:grid-cols-[0.95fr_1.05fr] lg:gap-16">
            {/* distribution */}
            <section>
              <div className="flex items-end justify-between border-b border-white/[0.08] pb-4">
                <div>
                  <p className="eyebrow mb-2">Watch status</p>
                  <h2 className="font-display text-xl font-semibold tracking-[-0.01em] text-bone">
                    Where the shelf sits
                  </h2>
                </div>
                <span className="text-[9px] uppercase tracking-[0.18em] text-bone/25">
                  {stats.total} titles
                </span>
              </div>

              <div className="mt-6 flex flex-col items-center gap-7 sm:flex-row sm:items-center sm:gap-9">
                <div className="relative h-[190px] w-[190px] shrink-0">
                  <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden>
                    <circle
                      cx="100"
                      cy="100"
                      r={radius}
                      fill="none"
                      stroke="rgba(243,237,247,0.06)"
                      strokeWidth="15"
                    />
                    <g transform="rotate(-90 100 100)">
                      {segments.map((segment, index) => {
                        const length = Math.max(0, segment.fraction * circumference - 3)
                        return (
                          <motion.circle
                            key={segment.status}
                            cx="100"
                            cy="100"
                            r={radius}
                            fill="none"
                            stroke={STATUS_COLORS[segment.status]}
                            strokeWidth="15"
                            strokeLinecap="butt"
                            strokeDasharray={`${length} ${circumference - length}`}
                            strokeDashoffset={-segment.offset * circumference}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ duration: 0.6, delay: 0.15 + index * 0.12, ease: EASE }}
                          />
                        )
                      })}
                    </g>
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-display text-[2.1rem] font-semibold leading-none text-bone">
                      <AnimatedNumber value={stats.total} />
                    </span>
                    <span className="mt-1.5 text-[8px] uppercase tracking-[0.22em] text-bone/30">
                      titles tracked
                    </span>
                  </div>
                </div>

                <ul className="w-full space-y-2.5">
                  {STATUS_ORDER.map((status) => {
                    const count = stats.shelfCounts[status]
                    const share = stats.total ? Math.round((count / stats.total) * 100) : 0
                    return (
                      <li key={status} className="flex items-center gap-3">
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ background: STATUS_COLORS[status] }}
                        />
                        <span className="flex-1 text-[10px] uppercase tracking-[0.14em] text-bone/45">
                          {STATUS_META[status].label}
                        </span>
                        <span className="text-[10px] tabular-nums text-bone/60">{count}</span>
                        <span className="w-9 text-right text-[9px] tabular-nums text-bone/25">
                          {share}%
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </div>
            </section>

            {/* genres */}
            <section>
              <div className="flex items-end justify-between border-b border-white/[0.08] pb-4">
                <div>
                  <p className="eyebrow mb-2">Favorite genres</p>
                  <h2 className="font-display text-xl font-semibold tracking-[-0.01em] text-bone">
                    The recurring weather
                  </h2>
                </div>
                <span className="text-[9px] uppercase tracking-[0.18em] text-bone/25">
                  By saved titles
                </span>
              </div>

              <div className="mt-6 space-y-4">
                {stats.topGenres.length === 0 && (
                  <p className="text-xs leading-relaxed text-bone/30">
                    No genres recorded yet — saved titles carry their genres with them.
                  </p>
                )}
                {stats.topGenres.map((genre, index) => (
                  <div key={genre.genre}>
                    <div className="mb-2 flex items-baseline justify-between">
                      <span className="flex items-baseline gap-3">
                        <span className="font-mono text-[9px] tracking-[0.16em] text-bone/25">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <Link
                          to={`/discover?genre=${encodeURIComponent(genre.genre)}`}
                          className="text-[12.5px] text-bone/75 transition hover:text-lav"
                        >
                          {genre.genre}
                        </Link>
                      </span>
                      <span className="text-[10px] tabular-nums text-bone/30">{genre.count}</span>
                    </div>
                    <div className="h-[3px] w-full overflow-hidden rounded-full bg-white/[0.06]">
                      <motion.div
                        className="h-full rounded-full bg-gradient-to-r from-grape/80 to-lav/70"
                        initial={{ width: 0 }}
                        whileInView={{ width: `${(genre.count / maxGenre) * 100}%` }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.9, delay: index * 0.06, ease: EASE }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="mt-16 grid gap-12 lg:grid-cols-[0.95fr_1.05fr] lg:gap-16">
            {/* ratings */}
            <section>
              <div className="flex items-end justify-between border-b border-white/[0.08] pb-4">
                <div>
                  <p className="eyebrow mb-2">Your scores</p>
                  <h2 className="font-display text-xl font-semibold tracking-[-0.01em] text-bone">
                    How generous you have been
                  </h2>
                </div>
                <span className="text-[9px] uppercase tracking-[0.18em] text-bone/25">
                  {stats.rated ? `mean ${stats.meanRating?.toFixed(1)}` : 'unrated'}
                </span>
              </div>

              {stats.rated === 0 ? (
                <p className="mt-6 text-xs leading-relaxed text-bone/30">
                  No scores yet. Rate a title from its record and this chart starts filling.
                </p>
              ) : (
                <div className="mt-7">
                  <div className="flex h-[140px] items-end gap-2">
                    {buckets.map((bucket) => (
                      <div key={bucket.score} className="flex flex-1 flex-col items-center gap-2">
                        <motion.div
                          className={cn(
                            'w-full rounded-t-[2px]',
                            bucket.count
                              ? 'bg-gradient-to-t from-grape/50 to-lav/80'
                              : 'bg-white/[0.05]',
                          )}
                          initial={{ height: 0 }}
                          whileInView={{
                            height: `${Math.max(bucket.count ? 6 : 2, (bucket.count / maxBucket) * 120)}px`,
                          }}
                          viewport={{ once: true }}
                          transition={{ duration: 0.7, delay: bucket.score * 0.04, ease: EASE }}
                        />
                        <span className="text-[8px] tabular-nums text-bone/30">{bucket.score}</span>
                      </div>
                    ))}
                  </div>
                  <p className="mt-4 text-[9px] uppercase tracking-[0.18em] text-bone/25">
                    Score out of ten · {rated.length} rated titles
                  </p>
                </div>
              )}
            </section>

            {/* recent */}
            <section>
              <div className="flex items-end justify-between border-b border-white/[0.08] pb-4">
                <div>
                  <p className="eyebrow mb-2">Recently watched</p>
                  <h2 className="font-display text-xl font-semibold tracking-[-0.01em] text-bone">
                    The last few nights
                  </h2>
                </div>
                <Link
                  to="/library"
                  className="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.18em] text-lav-dim transition hover:text-bone"
                >
                  Library <ArrowRight size={11} />
                </Link>
              </div>

              {recent.length === 0 ? (
                <p className="mt-6 flex items-center gap-2 text-xs text-bone/30">
                  <Trash size={12} /> Nothing logged yet.
                </p>
              ) : (
                <ul className="mt-4">
                  {recent.map((entry) => (
                    <li key={entry.id}>
                      <Link
                        to={`/anime/${entry.id}`}
                        className="group flex items-center gap-3.5 border-b border-white/[0.05] py-3"
                      >
                        <SmartImage
                          src={entry.cover}
                          alt=""
                          className="h-14 w-10 shrink-0 rounded-[2px]"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12px] text-bone/75 transition group-hover:text-lav">
                            {entry.title}
                          </span>
                          <span className="mt-1 block text-[8.5px] uppercase tracking-[0.16em] text-bone/25">
                            {STATUS_META[entry.status].short} · {timeAgo(entry.lastEpisodeAt ?? entry.updatedAt)}
                          </span>
                          <span className="mt-1.5 block">
                            <ProgressBar current={entry.progress} total={entry.episodes} />
                          </span>
                        </span>
                        <span className="shrink-0 text-[9px] tabular-nums text-bone/35">
                          {entry.progress}
                          {entry.episodes ? ` / ${entry.episodes}` : ''}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className="mt-16 flex flex-col gap-4 border-t border-white/[0.07] pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[9px] uppercase tracking-[0.2em] text-bone/25">
              Calculated on this device from {stats.total} library titles · no sample data
            </p>
            <Link
              to="/profile"
              className="flex items-center gap-2 text-[9px] uppercase tracking-[0.18em] text-lav-dim transition hover:text-bone"
            >
              Back to profile <ArrowRight size={11} />
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
