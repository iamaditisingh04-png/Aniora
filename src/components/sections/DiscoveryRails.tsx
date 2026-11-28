import { motion, useReducedMotion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { countdown, formatLabel, plainText, scoreOf } from '../../lib/format'
import type { Anime } from '../../lib/types'
import { AnimeCard, WideCard } from '../anime/AnimeCard'
import { PosterRail } from '../anime/PosterRail'
import { ArrowUpRight, Clock, Star } from '../ui/Icons'
import { SectionHeading } from '../ui/SectionHeading'
import { RailSkeleton } from '../ui/Skeletons'
import { Stagger, StaggerItem } from '../ui/Reveal'

const CARD_WIDTH = 'w-[168px] sm:w-[182px] lg:w-[196px]'

export function TrendingSection({ items, loading }: { items: Anime[]; loading: boolean }) {
  return (
    <section className="relative py-14 md:py-20">
      <div className="shell">
        <SectionHeading
          index="04"
          eyebrow="Trending this week"
          title={
            <>
              What everyone is <span className="font-serif italic text-lav">watching</span>
            </>
          }
          description="Sorted by current conversation. The numbers live, the covers move as the week turns."
          action={{ label: 'See all trending', to: '/discover?sort=TRENDING_DESC' }}
        />
      </div>

      <div className="shell mt-9">
        {loading && items.length === 0 ? (
          <RailSkeleton count={6} />
        ) : (
          <PosterRail>
            <Stagger className="flex gap-[clamp(0.9rem,1.6vw,1.75rem)]" stagger={0.05}>
              {items.slice(0, 16).map((anime, index) => (
                <StaggerItem key={anime.id} className={CARD_WIDTH}>
                  <AnimeCard anime={anime} rank={index + 1} eager={index < 3} className="w-full" />
                </StaggerItem>
              ))}
            </Stagger>
          </PosterRail>
        )}
      </div>
    </section>
  )
}

export function PopularSection({ items, loading }: { items: Anime[]; loading: boolean }) {
  return (
    <section className="relative border-y border-white/[0.06] bg-charcoal/25 py-16 md:py-24">
      <div className="shell">
        <SectionHeading
          index="05"
          eyebrow="Popular · the long consensus"
          title={
            <>
              The ones that <span className="font-serif italic text-lav">stayed</span>
            </>
          }
          description="Not a trend — a canon. Titles that keep being recommended by people who have seen far too much anime."
          action={{ label: 'Browse the canon', to: '/discover?sort=POPULARITY_DESC' }}
        />

        <div className="mt-11">
          {loading && items.length === 0 ? (
            <RailSkeleton count={6} />
          ) : (
            <Stagger className="grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              {items.slice(0, 12).map((anime, index) => (
                <StaggerItem key={anime.id}>
                  <AnimeCard anime={anime} rank={index + 1} className="w-full" />
                </StaggerItem>
              ))}
            </Stagger>
          )}
        </div>
      </div>
    </section>
  )
}

export function SeasonalSection({ items, loading }: { items: Anime[]; loading: boolean }) {
  return (
    <section className="relative overflow-hidden py-16 md:py-24">
      <div className="pointer-events-none absolute -right-32 top-10 h-[420px] w-[420px] rounded-full bg-purple/12 blur-[120px]" />
      <div className="shell relative">
        <SectionHeading
          index="06"
          eyebrow="Now airing"
          title={
            <>
              This <span className="font-serif italic text-lav">season</span>
            </>
          }
          description="The current broadcast window — episode counts update as the weeks move."
          action={{ label: 'All seasons', to: '/discover' }}
        />

        <div className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {loading && items.length === 0 ? (
            <RailSkeleton count={3} className="sm:grid-cols-3 xl:grid-cols-3" />
          ) : (
            items.slice(0, 6).map((anime, index) => (
              <WideCard
                key={anime.id}
                anime={anime}
                eager={index < 2}
                footer={
                  <div className="flex items-center justify-between text-[9.5px] uppercase tracking-[0.18em] text-bone/40">
                    <span className="flex items-center gap-1.5 text-lav/80">
                      <Clock size={11} />
                      {anime.nextAiringEpisode
                        ? `Ep ${anime.nextAiringEpisode.episode} in ${countdown(anime.nextAiringEpisode.timeUntilAiring) ?? '—'}`
                        : `${formatLabel(anime.format) ?? 'TV'} · ${anime.genres[0] ?? 'Anime'}`}
                    </span>
                    {scoreOf(anime) && (
                      <span className="flex items-center gap-1">
                        <Star size={10} className="text-ember" /> {scoreOf(anime)}
                      </span>
                    )}
                  </div>
                }
              />
            ))
          )}
        </div>
      </div>
    </section>
  )
}

export function RecentlyAddedSection({ items, loading }: { items: Anime[]; loading: boolean }) {
  const reduce = useReducedMotion()
  return (
    <section className="relative border-t border-white/[0.07] py-16 md:py-24">
      <div className="shell">
        <SectionHeading
          index="16"
          eyebrow="Fresh to the archive"
          title={
            <>
              Recently <span className="font-serif italic text-lav">added</span>
            </>
          }
          description="The newest arrivals in the catalogue, in order of their first broadcast."
          action={{ label: 'Newest first', to: '/discover?sort=START_DATE_DESC' }}
        />

        <div className="mt-10 border-t border-white/[0.08]">
          {loading && items.length === 0
            ? Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-24 animate-pulse border-b border-white/[0.06] bg-white/[0.02]" />
              ))
            : items.slice(0, 6).map((anime, index) => (
                <motion.div
                  key={anime.id}
                  initial={reduce ? false : { opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.4 }}
                  transition={{ duration: 0.6, delay: index * 0.05, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Link
                    to={`/anime/${anime.id}`}
                    className="group flex items-center gap-5 border-b border-white/[0.06] py-4 transition-colors hover:bg-white/[0.025] md:gap-8 md:py-5"
                  >
                    <span className="w-5 shrink-0 font-mono text-[10px] tracking-[0.14em] text-bone/25">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="relative block h-16 w-11 shrink-0 overflow-hidden rounded-[2px]">
                      <img
                        src={anime.coverImage.extraLarge ?? ''}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-display text-sm font-semibold tracking-[-0.01em] text-bone/85 transition-colors group-hover:text-lav">
                        {anime.title.english || anime.title.romaji}
                      </span>
                      <span className="mt-1 block truncate text-[10px] uppercase tracking-[0.18em] text-bone/30">
                        {[anime.seasonYear, formatLabel(anime.format), anime.genres.slice(0, 2).join(', ')]
                          .filter(Boolean)
                          .join(' — ')}
                      </span>
                      <span className="mt-1.5 line-clamp-1 max-w-2xl text-[11px] text-bone/25 md:hidden">
                        {plainText(anime.description).slice(0, 110)}
                      </span>
                    </span>
                    <span className="hidden max-w-[300px] flex-1 text-left text-[11px] leading-relaxed text-bone/30 lg:block">
                      {plainText(anime.description).slice(0, 118)}…
                    </span>
                    {scoreOf(anime) && (
                      <span className="hidden shrink-0 items-center gap-1.5 text-[11px] text-bone/55 sm:flex">
                        <Star size={10} className="text-ember" /> {scoreOf(anime)}
                      </span>
                    )}
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 text-bone/40 transition group-hover:border-lav/40 group-hover:text-bone">
                      <ArrowUpRight size={13} />
                    </span>
                  </Link>
                </motion.div>
              ))}
        </div>
      </div>
    </section>
  )
}
