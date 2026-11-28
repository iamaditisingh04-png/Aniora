import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useState } from 'react'
import { getMoodPicks } from '../../lib/anilist'
import { MOODS, MOOD_TONES, moodByKey } from '../../lib/moods'
import type { MoodKey } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import { cn } from '../../lib/cn'
import { AnimeCard } from '../anime/AnimeCard'
import { TextLink } from '../ui/Button'
import { ArrowRight, ArrowUpRight, Sparkle } from '../ui/Icons'
import { SectionHeading } from '../ui/SectionHeading'
import { PosterSkeleton } from '../ui/Skeletons'

export function MoodMatch({
  compact = false,
  heading = compact,
}: {
  compact?: boolean
  heading?: boolean
}) {
  const reduce = useReducedMotion()
  const [mood, setMood] = useState<MoodKey | null>('melancholy')
  const active = moodByKey(mood)

  const { data, loading } = useAsync(
    () => (active ? getMoodPicks(active.genres, active.sort, compact ? 6 : 8) : Promise.resolve([])),
    [mood, compact],
  )

  const picks = data ?? []

  const shuffle = () => {
    const others = MOODS.filter((m) => m.key !== mood)
    setMood(others[Math.floor(Math.random() * others.length)].key)
  }

  return (
    <section
      id="mood"
      className={cn('relative overflow-hidden', compact ? 'py-16 md:py-24' : 'py-8')}
    >
      <div className="pointer-events-none absolute -left-24 top-1/3 h-[380px] w-[380px] rounded-full bg-purple/12 blur-[130px]" />

      <div className={heading || compact ? 'shell relative' : 'relative'}>
        {heading && (
          <SectionHeading
            index="15"
            eyebrow="MoodMatch"
            title={
              <>
                Find a story that fits the <span className="font-serif italic text-lav">weather</span>
              </>
            }
            description="Choose how the evening feels for an instant shortlist — or open the four-step MoodMatch reading for the full engine, reasons included."
            action={{ label: 'Open MoodMatch', to: '/mood' }}
          />
        )}

        <div className={cn('mt-9 grid gap-8', compact ? 'lg:grid-cols-[380px_1fr] lg:gap-12' : 'lg:grid-cols-[400px_1fr] lg:gap-14')}>
          {/* mood selector */}
          <div>
            <div className="flex items-center justify-between">
              <p className="eyebrow">How should it feel?</p>
              <button
                type="button"
                onClick={shuffle}
                className="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.2em] text-lav-dim transition hover:text-bone"
              >
                <Sparkle size={11} /> Surprise me
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              {MOODS.map((item) => {
                const selected = item.key === mood
                return (
                  <motion.button
                    key={item.key}
                    type="button"
                    onClick={() => setMood(item.key)}
                    whileTap={{ scale: 0.98 }}
                    aria-pressed={selected}
                    className={cn(
                      'group relative overflow-hidden rounded-[3px] border p-3.5 text-left transition-all duration-500',
                      selected
                        ? 'border-lav/55 shadow-[0_0_40px_-18px_rgba(203,185,232,0.6)]'
                        : 'border-white/[0.08] hover:border-white/25',
                    )}
                    style={{
                      background: `linear-gradient(150deg, ${MOOD_TONES[item.key].from}, ${MOOD_TONES[item.key].to})`,
                    }}
                  >
                    <span
                      className={cn(
                        'block text-[12px] font-semibold tracking-[0.02em] text-bone/90 transition-colors',
                        selected && 'text-bone',
                      )}
                    >
                      {item.label}
                    </span>
                    <span className="mt-1 block text-[9.5px] leading-snug text-bone/35">
                      {item.line}
                    </span>
                    {selected && (
                      <motion.span
                        layoutId="mood-dot"
                        className="absolute right-2.5 top-2.5 h-1.5 w-1.5 rounded-full bg-lav"
                      />
                    )}
                  </motion.button>
                )
              })}
            </div>

            <AnimatePresence mode="wait">
              {active ? (
                <motion.div
                  key={active.key}
                  initial={reduce ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="mt-5 border-l border-lav/30 pl-4"
                >
                  <p className="text-[11px] leading-relaxed text-bone/45">
                    Reading <span className="text-bone/80">{active.label.toLowerCase()}</span> as{' '}
                    {active.genres.map((g, i) => (
                      <span key={g}>
                        <span className="text-lav/80">{g.toLowerCase()}</span>
                        {i < active.genres.length - 2 ? ', ' : i === active.genres.length - 2 ? ' and ' : ''}
                      </span>
                    ))}
                    , sorted by {active.sort === 'SCORE_DESC' ? 'rating' : 'popularity'}.
                  </p>
                </motion.div>
              ) : (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="mt-5 border-l border-white/10 pl-4 text-[11px] leading-relaxed text-bone/30"
                >
                  Nothing selected yet — pick a weather on the left and the shortlist appears here.
                </motion.p>
              )}
            </AnimatePresence>
          </div>

          {/* results */}
          <div className="relative min-h-[280px]">
            <div className="flex items-center justify-between">
              <p className="eyebrow">
                {active ? `Shortlist · ${active.label}` : 'Shortlist'}
              </p>
              {!compact && active && (
                <button
                  type="button"
                  onClick={() => setMood(null)}
                  className="text-[9px] uppercase tracking-[0.2em] text-bone/30 transition hover:text-bone/70"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="mt-4">
              {!active ? (
                <div className="flex h-[240px] items-center justify-center rounded-[4px] border border-dashed border-white/[0.09]">
                  <div className="max-w-[260px] text-center">
                    <Sparkle size={20} className="mx-auto text-lav/40" />
                    <p className="mt-3 font-serif text-lg italic text-bone/45">
                      Every mood has a catalogue.
                    </p>
                    <p className="mt-1 text-[10px] uppercase tracking-[0.2em] text-bone/25">
                      Select one to begin
                    </p>
                  </div>
                </div>
              ) : loading && picks.length === 0 ? (
                <div className={cn('grid gap-3', compact ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4')}>
                  {Array.from({ length: compact ? 3 : 4 }).map((_, i) => (
                    <PosterSkeleton key={i} className="aspect-[2/3]" />
                  ))}
                </div>
              ) : (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${active.key}-results`}
                    initial={reduce ? false : { opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                    className={cn(
                      'grid gap-3',
                      compact ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-4',
                    )}
                  >
                    {picks.slice(0, compact ? 3 : 8).map((anime) => (
                      <AnimeCard key={anime.id} anime={anime} className="w-full" showSave={false} />
                    ))}
                  </motion.div>
                </AnimatePresence>
              )}
            </div>

            {compact && (
              <div className="mt-7">
                <TextLink to="/mood" icon={<ArrowUpRight size={13} />}>
                  Full MoodMatch
                </TextLink>
              </div>
            )}
            {!compact && picks.length > 0 && (
              <div className="mt-8 flex items-center gap-3 border-t border-white/[0.07] pt-5">
                <p className="flex-1 text-[10px] uppercase tracking-[0.2em] text-bone/25">
                  Live from AniList · sorted for {active?.label.toLowerCase()}
                </p>
                <TextLink to={`/discover?genre=${encodeURIComponent(active?.genres[0] ?? '')}`} icon={<ArrowRight size={13} />}>
                  Explore the genre
                </TextLink>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
