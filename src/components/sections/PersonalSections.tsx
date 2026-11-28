import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { episodeTotal, timeAgo } from '../../lib/format'
import { useLibrary } from '../../lib/library'
import { toCard } from '../../lib/card'
import type { Anime, LibraryEntry } from '../../lib/types'
import { AnimeCard, WideCard } from '../anime/AnimeCard'
import { PosterRail } from '../anime/PosterRail'
import { ProgressBar } from '../ui/SaveButton'
import { ArrowRight, Layers, Plus } from '../ui/Icons'
import { Reveal, Stagger, StaggerItem } from '../ui/Reveal'
import { SectionHeading } from '../ui/SectionHeading'
import { RailSkeleton } from '../ui/Skeletons'

export function ContinueWatchingSection({
  entries,
  suggestions,
}: {
  entries: LibraryEntry[]
  suggestions: Anime[]
}) {
  const { stepProgress, remove } = useLibrary()

  return (
    <section className="relative overflow-hidden border-y border-white/[0.06] bg-gradient-to-b from-plum/30 via-ink to-ink py-16 md:py-24">
      <div className="shell relative">
        <SectionHeading
          index="07"
          eyebrow="Your thread"
          title={
            <>
              Continue <span className="font-serif italic text-lav">watching</span>
            </>
          }
          description={
            entries.length
              ? 'Where you left off, held exactly where you left it.'
              : 'Nothing in progress yet. Pick a first episode and ANIORA will keep your place.'
          }
          action={{ label: 'My library', to: '/library' }}
        />

        <div className="mt-10">
          {entries.length > 0 ? (
            <PosterRail>
              {entries.map((entry) => {
                const seed = toCard(entry).seed
                return (
                  <div key={entry.id} className="w-[268px] sm:w-[300px] lg:w-[328px]">
                    <WideCard
                      anime={entry}
                      footer={
                        <div className="space-y-3">
                          <ProgressBar current={entry.progress} total={entry.episodes} />
                          <div className="flex items-end justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-[10px] uppercase tracking-[0.16em] text-bone/50">
                                Episode {entry.progress}
                                {entry.episodes ? ` / ${entry.episodes}` : ''}
                              </p>
                              <p className="mt-1 truncate text-[8px] uppercase tracking-[0.18em] text-bone/25">
                                {entry.progress > 0
                                  ? `Last watched ${timeAgo(entry.lastEpisodeAt ?? entry.updatedAt)}`
                                  : 'Ready for the first episode'}
                              </p>
                            </div>
                            <Link
                              to={`/anime/${entry.id}`}
                              className="flex h-7 shrink-0 items-center gap-1 rounded-full border border-lav/30 px-2.5 text-[9px] uppercase tracking-[0.14em] text-lav transition hover:bg-lav/10"
                            >
                              Continue <ArrowRight size={10} />
                            </Link>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => stepProgress(seed, 1)}
                              aria-label={`Add one episode to ${entry.title}`}
                              className="flex h-6 items-center gap-1 rounded-full border border-white/10 px-2.5 text-[8.5px] uppercase tracking-[0.14em] text-bone/45 transition hover:border-lav/35 hover:text-lav"
                            >
                              <Plus size={9} /> Log ep{' '}
                              {Math.min(entry.progress + 1, entry.episodes ?? entry.progress + 1)}
                            </button>
                            <button
                              type="button"
                              onClick={() => remove(entry.id)}
                              aria-label={`Remove ${entry.title} from library`}
                              className="text-[8.5px] uppercase tracking-[0.16em] text-bone/20 transition hover:text-bone/60"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      }
                    />
                  </div>
                )
              })}
            </PosterRail>
          ) : (
            <Reveal>
              <div className="relative overflow-hidden rounded-sm border border-white/[0.08] bg-charcoal/40 p-6 md:p-9">
                <div className="grid gap-8 lg:grid-cols-[1fr_1.15fr] lg:items-center">
                  <div>
                    <span className="flex h-11 w-11 items-center justify-center rounded-full border border-lav/25 text-lav/80">
                      <Layers size={17} />
                    </span>
                    <h3 className="mt-5 font-display text-xl font-semibold tracking-[-0.01em] text-bone">
                      Your thread is still blank.
                    </h3>
                    <p className="mt-2 max-w-sm text-xs leading-relaxed text-bone/40">
                      Add anything to the watchlist and start an episode count — ANIORA keeps the
                      bookmark, the progress and the statistics.
                    </p>
                    <Link
                      to="/discover"
                      className="mt-5 inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-lav transition hover:text-bone"
                    >
                      Find something <ArrowRight size={13} />
                    </Link>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    {suggestions.slice(0, 3).map((anime) => (
                      <AnimeCard key={anime.id} anime={anime} showSave={false} />
                    ))}
                  </div>
                </div>
              </div>
            </Reveal>
          )}
        </div>
      </div>
    </section>
  )
}

export function RecommendedSection({
  items,
  loading,
  genre,
  hasLibrary,
}: {
  items: Anime[]
  loading: boolean
  genre: string | null
  hasLibrary: boolean
}) {
  return (
    <section className="relative py-16 md:py-24">
      <div className="shell">
        <SectionHeading
          index="08"
          eyebrow={hasLibrary ? 'Tuned to your library' : 'A first thread to pull'}
          title={
            hasLibrary ? (
              <>
                Because you keep returning to{' '}
                <span className="font-serif italic text-lav">{genre ?? 'great stories'}</span>
              </>
            ) : (
              <>
                Recommended <span className="font-serif italic text-lav">for you</span>
              </>
            )
          }
          description={
            hasLibrary
              ? `Drawn from the genres you save most${genre ? ` — with ${genre.toLowerCase()} at the centre` : ''}. Add more titles to sharpen the signal.`
              : 'Save a few titles and this row starts reading your taste. For now, the highest-rated entries in the catalogue.'
          }
          action={{ label: 'Refine your taste', to: '/library' }}
        />

        <div className="mt-10">
          {loading && items.length === 0 ? (
            <RailSkeleton count={5} />
          ) : (
            <Stagger className="grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 lg:grid-cols-5">
              {items.slice(0, 5).map((anime) => (
                <StaggerItem key={anime.id}>
                  <AnimeCard anime={anime} className="w-full" />
                </StaggerItem>
              ))}
            </Stagger>
          )}
        </div>
      </div>
    </section>
  )
}

export function LibraryProgressHint({ anime }: { anime: Anime }) {
  const { getEntry, add } = useLibrary()
  const entry = getEntry(anime.id)
  if (entry) return <ProgressBar current={entry.progress} total={episodeTotal(anime)} />
  return (
    <button
      type="button"
      onClick={() => add(toCard(anime).seed, 'watching')}
      className="flex items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-lav-dim transition hover:text-bone"
    >
      <motion.span whileTap={{ scale: 0.92 }}>
        <Plus size={12} />
      </motion.span>
      Start tracking
    </button>
  )
}
