import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getAnime } from '../lib/anilist'
import { cn } from '../lib/cn'
import {
  countdown,
  episodeTotal,
  formatLabel,
  plainText,
  popularityLabel,
  runtimeLabel,
  scoreOf,
  statusLabel,
  timeAgo,
} from '../lib/format'
import { seedFromAnime, useLibrary } from '../lib/library'
import { STATUS_META, STATUS_ORDER } from '../lib/status'
import type { LibraryStatus, RelatedNode } from '../lib/types'
import { useAsync } from '../lib/useAsync'
import { usePageTitle } from '../lib/usePageTitle'
import { AnimeCard } from '../components/anime/AnimeCard'
import { SpinCard } from '../components/immersive/SpinCard'
import { Button, ButtonLink } from '../components/ui/Button'
import { EpisodeInput } from '../components/ui/EpisodeInput'
import { FavoriteButton } from '../components/ui/FavoriteButton'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Minus,
  Play,
  Plus,
  RotateCcw,
  Star,
  Trash,
} from '../components/ui/Icons'
import { ProgressBar, SaveButton } from '../components/ui/SaveButton'
import { SmartImage } from '../components/ui/SmartImage'
import { TrailerModal } from '../components/ui/TrailerModal'
import { BlockSkeleton, LineSkeleton } from '../components/ui/Skeletons'
import { CommentsSection } from '../components/community/CommentsSection'

const NON_ANIME = new Set(['MANGA', 'NOVEL', 'ONE_SHOT'])

const STATUS_OPTIONS: { key: LibraryStatus; label: string }[] = STATUS_ORDER.map((key) => ({
  key,
  label: STATUS_META[key].short,
}))

export default function AnimeDetail() {
  const { id } = useParams<{ id: string }>()
  const animeId = Number(id)
  const query = useAsync(() => (Number.isFinite(animeId) ? getAnime(animeId) : Promise.resolve(null)), [animeId])
  const anime = query.data
  const reduce = useReducedMotion()
  const bannerRef = useRef<HTMLDivElement>(null)
  const [trailerOpen, setTrailerOpen] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const lib = useLibrary()

  const pageTitle = anime ? anime.title.english || anime.title.romaji : 'Record'
  usePageTitle(pageTitle, {
    description: anime
      ? [
          `${pageTitle}${anime.seasonYear ? ` (${anime.seasonYear})` : ''}`,
          anime.genres.slice(0, 3).join(' · '),
          anime.description?.replace(/<[^>]+>/g, ' ').slice(0, 150),
        ]
          .filter(Boolean)
          .join(' — ')
      : undefined,
    image: anime?.coverImage?.extraLarge || anime?.coverImage?.large || null,
    type: 'article',
    jsonLd: anime
      ? {
          '@context': 'https://schema.org',
          '@type': 'TVSeries',
          name: pageTitle,
          description: anime.description?.replace(/<[^>]+>/g, ' ').trim() || undefined,
          image: anime.coverImage?.extraLarge || anime.coverImage?.large || undefined,
          genre: anime.genres,
          datePublished: anime.seasonYear ? String(anime.seasonYear) : undefined,
          numberOfEpisodes: anime.episodes || undefined,
        }
      : null,
  })

  const { scrollYProgress } = useScroll({
    target: bannerRef,
    offset: ['start start', 'end start'],
    layoutEffect: false,
  })
  const bannerY = useTransform(scrollYProgress, [0, 1], ['0%', '16%'])
  const bannerScale = useTransform(scrollYProgress, [0, 1], [1.04, 1.14])
  const bannerFade = useTransform(scrollYProgress, [0, 0.9], [1, 0.35])

  const related = useMemo(() => {
    const edges = anime?.relations?.edges ?? []
    const seen = new Set<number>()
    return edges
      .filter((edge) => {
        const node = edge.node
        if (!node || !node.coverImage?.extraLarge) return false
        if (NON_ANIME.has(node.format ?? '')) return false
        if (seen.has(node.id)) return false
        seen.add(node.id)
        return true
      })
      .map((edge) => edge.node as RelatedNode)
      .slice(0, 6)
  }, [anime])

  const recommended = useMemo(() => {
    const nodes = anime?.recommendations?.nodes ?? []
    const seen = new Set<number>()
    return nodes
      .map((node) => node.mediaRecommendation)
      .filter((node): node is RelatedNode => {
        if (!node || !node.coverImage?.extraLarge) return false
        if (seen.has(node.id)) return false
        seen.add(node.id)
        return true
      })
      .slice(0, 8)
  }, [anime])

  if (query.loading && !anime) {
    return (
      <div className="pt-[92px]">
        <BlockSkeleton className="h-[62vh] w-full" />
        <div className="shell -mt-24 grid gap-12 pb-24 lg:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            <LineSkeleton className="h-10 w-2/3" />
            <LineSkeleton className="w-full" />
            <LineSkeleton className="w-11/12" />
            <LineSkeleton className="w-4/5" />
          </div>
          <BlockSkeleton className="h-72 w-full" />
        </div>
      </div>
    )
  }

  if (!anime) {
    return (
      <div className="shell flex min-h-[75vh] flex-col items-center justify-center py-32 text-center">
        <p className="eyebrow mb-4">Record unavailable</p>
        <h1 className="font-display text-[clamp(2rem,5vw,3.4rem)] font-extrabold uppercase leading-tight tracking-[-0.03em] text-bone">
          This record is
          <br />
          <span className="font-serif font-normal normal-case italic text-lav">not answering</span>
        </h1>
        <p className="mt-4 max-w-sm text-xs leading-relaxed text-bone/40">
          The archive could not return this title. It may have been removed, or the connection is
          resting.
        </p>
        <div className="mt-8 flex gap-3">
          <ButtonLink to="/discover">Back to the index</ButtonLink>
          <Button variant="outline" onClick={query.reload}>
            Try again
          </Button>
        </div>
      </div>
    )
  }

  const title = anime.title.english || anime.title.romaji
  const total = episodeTotal(anime)
  const seed = seedFromAnime(anime)
  const entry = lib.getEntry(anime.id)
  const synopsis = plainText(anime.description)
  const studio = anime.studios?.nodes?.[0]?.name ?? null

  return (
    <article>
      {/* ---------------- cinematic header ---------------- */}
      <div ref={bannerRef} className="relative h-[min(88svh,880px)] min-h-[600px] overflow-hidden">
        <motion.div
          className="absolute inset-0"
          style={reduce ? undefined : { y: bannerY, scale: bannerScale, opacity: bannerFade }}
        >
          <SmartImage
            src={anime.bannerImage ?? anime.coverImage.extraLarge}
            alt=""
            className="h-full w-full"
            imgClassName="object-cover object-center"
            eager
          />
        </motion.div>
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(7,6,10,0.85)_0%,rgba(7,6,10,0.35)_28%,rgba(7,6,10,0.55)_62%,#07060A_100%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(7,6,10,0.95)_0%,rgba(7,6,10,0.55)_45%,rgba(7,6,10,0.15)_75%,rgba(7,6,10,0.7)_100%)]" />
        <div className="absolute inset-0 bg-gradient-to-t from-plum/25 via-transparent to-transparent mix-blend-color" />

        <div
          data-tour="detail-meta"
          className="shell relative flex h-full flex-col justify-end pb-12 pt-28"
        >
          <Link
            to="/discover"
            className="mb-auto inline-flex w-fit items-center gap-2 text-[10px] uppercase tracking-[0.22em] text-bone/45 transition hover:text-bone"
          >
            <ArrowLeft size={13} /> The index
          </Link>

          <div className="mt-16 grid items-end gap-8 md:grid-cols-[170px_minmax(0,1fr)] md:gap-10 lg:grid-cols-[210px_minmax(0,1fr)]">
            <motion.div
              initial={reduce ? false : { opacity: 0, y: 26 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
              className="hidden md:block"
            >
              <div className="poster-shell overflow-hidden rounded-[4px] border border-white/15 shadow-[0_40px_90px_-40px_rgba(0,0,0,0.95)]">
                <SmartImage
                  src={anime.coverImage.extraLarge}
                  alt={title}
                  className="aspect-[2/3] w-full"
                  eager
                />
              </div>
            </motion.div>

            <div>
              <motion.div
                initial={reduce ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.05 }}
                className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] uppercase tracking-[0.2em] text-bone/50"
              >
                <span className="text-lav">{formatLabel(anime.format) ?? 'Anime'}</span>
                {anime.seasonYear && <span>{anime.seasonYear}</span>}
                {statusLabel(anime.status) && <span>{statusLabel(anime.status)}</span>}
                {anime.nextAiringEpisode && (
                  <span className="flex items-center gap-1.5 text-ember/90">
                    <Clock size={11} /> Ep {anime.nextAiringEpisode.episode} in{' '}
                    {countdown(anime.nextAiringEpisode.timeUntilAiring)}
                  </span>
                )}
              </motion.div>

              <motion.h1
                initial={reduce ? false : { opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.95, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                className="mt-4 font-display text-[clamp(2.1rem,5.4vw,4.6rem)] font-extrabold uppercase leading-[0.92] tracking-[-0.042em] text-bone"
              >
                {title}
              </motion.h1>

              {anime.title.native && (
                <p className="mt-3 font-serif text-sm italic tracking-[0.06em] text-bone/40">
                  {anime.title.native}
                </p>
              )}

              <motion.div
                initial={reduce ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.2 }}
                className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[10.5px] uppercase tracking-[0.18em] text-bone/45"
              >
                {scoreOf(anime) && (
                  <span className="flex items-center gap-1.5 text-[13px] font-semibold tracking-normal text-bone">
                    <Star size={13} className="text-ember" /> {scoreOf(anime)}
                    <span className="text-[9px] font-normal uppercase tracking-[0.16em] text-bone/35">
                      / 10
                    </span>
                  </span>
                )}
                {total && <span>{total} episodes</span>}
                {anime.duration && <span>{anime.duration} min</span>}
                {studio && <span>{studio}</span>}
              </motion.div>

              <motion.div
                initial={reduce ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.28 }}
                className="mt-7 flex flex-wrap items-center gap-2.5"
              >
                <SaveButton seed={seed} withLabel className={cn('h-11 px-5', entry && 'border-lav/60')} />
                <FavoriteButton seed={seed} withLabel className={cn('h-11', entry?.favorite && 'border-lav/60')} />
                <Button
                  variant="outline"
                  onClick={() => setTrailerOpen(true)}
                  icon={<Play size={12} />}
                  className="h-11"
                >
                  Trailer
                </Button>
                {!entry ? (
                  <Button
                    variant="subtle"
                    className="h-11"
                    onClick={() => lib.add(seed, 'watching')}
                    icon={<Plus size={13} />}
                  >
                    Start watching
                  </Button>
                ) : (
                  <Button
                    variant="subtle"
                    className="h-11"
                    onClick={() => lib.stepProgress(seed, 1)}
                    icon={<Plus size={13} />}
                  >
                    Log episode {entry.progress + 1}
                  </Button>
                )}
              </motion.div>

              <div className="mt-6 flex flex-wrap gap-1.5">
                {anime.genres.map((genre) => (
                  <Link
                    key={genre}
                    to={`/discover?genre=${encodeURIComponent(genre)}`}
                    className="rounded-full border border-white/12 px-3 py-1 text-[9px] uppercase tracking-[0.16em] text-bone/50 transition hover:border-lav/45 hover:text-bone"
                  >
                    {genre}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ---------------- body ---------------- */}
      <div className="shell relative grid gap-12 pb-6 pt-4 lg:grid-cols-[minmax(0,1fr)_356px] lg:gap-16">
        <div>
          <div className="flex items-center gap-3">
            <span className="h-px w-8 bg-lav/40" />
            <span className="eyebrow">Synopsis</span>
          </div>
          <p
            className={cn(
              'mt-4 max-w-2xl text-[13.5px] leading-[1.85] text-bone/60',
              !expanded && 'line-clamp-5',
            )}
          >
            {synopsis || 'No synopsis is on record for this title. The catalogue lists it without a description.'}
          </p>
          {synopsis.length > 300 && (
            <button
              type="button"
              onClick={() => setExpanded((value) => !value)}
              className="mt-3 text-[10px] uppercase tracking-[0.2em] text-lav-dim underline decoration-lav/30 underline-offset-4 transition hover:text-bone"
            >
              {expanded ? 'Collapse' : 'Read full synopsis'}
            </button>
          )}

          {anime.trailer?.id && (
            <div className="mt-10">
              <div className="flex items-center gap-3">
                <span className="h-px w-8 bg-lav/40" />
                <span className="eyebrow">Preview</span>
              </div>
              <button
                type="button"
                onClick={() => setTrailerOpen(true)}
                className="group relative mt-4 block aspect-video w-full overflow-hidden rounded-[4px] border border-white/10"
              >
                <SmartImage
                  src={anime.trailer.thumbnail ?? anime.bannerImage}
                  alt={`${title} trailer`}
                  className="h-full w-full"
                  imgClassName="transition-transform duration-[1.4s] group-hover:scale-105"
                />
                <span className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/20 to-transparent" />
                <span className="absolute inset-0 flex items-center justify-center">
                  <span className="flex h-16 w-16 items-center justify-center rounded-full border border-white/30 bg-ink/40 text-bone backdrop-blur-md transition-transform duration-500 group-hover:scale-110">
                    <Play size={20} />
                  </span>
                </span>
                <span className="absolute bottom-4 left-5 text-[9px] uppercase tracking-[0.24em] text-bone/60">
                  Watch the trailer
                </span>
              </button>
            </div>
          )}

          <dl className="mt-12 grid grid-cols-2 gap-6 border-t border-white/[0.08] pt-8 sm:grid-cols-4">
            {[
              { label: 'Format', value: formatLabel(anime.format) ?? '—' },
              { label: 'Episodes', value: total ? String(total) : '—' },
              { label: 'Runtime', value: runtimeLabel(anime) ?? '—' },
              { label: 'Status', value: statusLabel(anime.status) ?? '—' },
              {
                label: 'Season',
                value: anime.season
                  ? `${anime.season.charAt(0)}${anime.season.slice(1).toLowerCase()} ${anime.seasonYear ?? ''}`
                  : '—',
              },
              { label: 'Studio', value: studio ?? '—' },
              { label: 'Popularity', value: popularityLabel(anime.popularity) ?? '—' },
              { label: 'Favourites', value: popularityLabel(anime.favourites) ?? '—' },
            ].map((stat) => (
              <div key={stat.label}>
                <dt className="text-[8.5px] uppercase tracking-[0.24em] text-bone/30">{stat.label}</dt>
                <dd className="mt-1.5 truncate text-[13px] text-bone/80">{stat.value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-12 border-t border-white/[0.08] pt-8">
            <div className="mb-3 flex items-center gap-3">
              <span className="h-px w-8 bg-lav/40" />
              <span className="eyebrow">Collectible record</span>
            </div>
            <h2 className="font-display text-[clamp(1.35rem,2.2vw,1.8rem)] font-semibold tracking-[-0.02em] text-bone">
              The sleeve, <span className="font-serif italic text-lav">in your hand</span>
            </h2>
            <p className="mt-2 max-w-lg text-[12px] leading-relaxed text-bone/40">
              Spin the card for the reverse side — year, episode count, studio and status, plus the
              shortcuts you need. Keyboard and screen-reader controls flip it too.
            </p>
            <div className="mt-5 w-[228px] max-w-full">
              <SpinCard anime={anime} year={anime.seasonYear} studio={studio} />
            </div>
          </div>
        </div>

        {/* tracker */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Link
            to={`/watch/${anime.id}`}
            className="mb-4 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-bone text-[10px] font-semibold uppercase tracking-[0.18em] text-ink transition hover:bg-white"
          >
            <Play size={12} /> Watch on ANIORA
          </Link>
          <div className="glass rounded-[5px] p-5">
            <div className="flex items-center justify-between">
              <p className="eyebrow">Your thread</p>
              <span
                className={cn(
                  'rounded-full border px-2.5 py-1 text-[8.5px] uppercase tracking-[0.18em]',
                  entry
                    ? STATUS_META[entry.status].chip
                    : 'border-white/10 bg-white/[0.06] text-bone/40',
                )}
              >
                {entry ? STATUS_META[entry.status].label : 'Untracked'}
              </span>
            </div>

            {entry ? (
              <>
                <div className="mt-5 flex items-baseline justify-between gap-2">
                  <span className="text-[8.5px] uppercase tracking-[0.24em] text-bone/35">Episode</span>
                  <span className="font-display text-[1.9rem] font-semibold leading-none text-bone">
                    {entry.progress}
                    <span className="text-bone/30"> / {entry.episodes ?? '?'}</span>
                  </span>
                </div>
                <ProgressBar className="mt-4" current={entry.progress} total={entry.episodes} />

                <div className="mt-5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => lib.stepProgress(seed, -1)}
                    aria-label="Remove one episode"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-white/12 text-bone/70 transition hover:border-lav/45 hover:text-bone"
                  >
                    <Minus size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => lib.stepProgress(seed, 1)}
                    className="flex h-10 flex-1 items-center justify-center gap-2 rounded-full border border-lav/35 bg-lav/10 text-[9.5px] font-semibold uppercase tracking-[0.18em] text-lav transition hover:bg-lav/20"
                  >
                    <Plus size={13} /> Episode {Math.min(entry.progress + 1, entry.episodes ?? 9999)}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      lib.setProgress(seed, (entry.episodes ?? entry.progress) || entry.progress)
                    }
                    aria-label="Mark all episodes watched"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-white/12 text-bone/70 transition hover:border-lav/45 hover:text-bone"
                  >
                    <Check size={15} />
                  </button>
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-white/[0.07] pt-4">
                  <label
                    htmlFor="detail-progress"
                    className="text-[8.5px] uppercase tracking-[0.22em] text-bone/30"
                  >
                    Watched
                  </label>
                  <EpisodeInput
                    value={entry.progress}
                    max={entry.episodes}
                    onCommit={(value) => lib.setProgress(seed, value)}
                    label="Episodes watched"
                    className="ml-auto"
                  />
                  <span className="text-[9px] text-bone/30">/ {entry.episodes ?? '—'}</span>
                  <button
                    type="button"
                    onClick={() => lib.resetProgress(seed)}
                    disabled={entry.progress === 0}
                    aria-label="Reset episode progress"
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 text-bone/35 transition hover:border-lav/40 hover:text-bone disabled:opacity-30"
                  >
                    <RotateCcw size={11} />
                  </button>
                </div>

                <div className="mt-5">
                  <p className="text-[8.5px] uppercase tracking-[0.22em] text-bone/30">Shelf</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {STATUS_OPTIONS.map((option) => (
                      <button
                        key={option.key}
                        type="button"
                        onClick={() => lib.setStatus(seed, option.key)}
                        className={cn(
                          'rounded-full border px-2.5 py-1 text-[8px] uppercase tracking-[0.1em] transition',
                          entry.status === option.key
                            ? STATUS_META[option.key].chip
                            : 'border-white/10 text-bone/35 hover:text-bone/70',
                        )}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-5 border-t border-white/[0.07] pt-4">
                  <div className="flex items-center justify-between">
                    <p className="text-[8.5px] uppercase tracking-[0.22em] text-bone/30">Your score</p>
                    <span className="font-display text-sm text-bone/80">
                      {entry.rating ? `${entry.rating} / 10` : '—'}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    step={1}
                    value={entry.rating ?? 5}
                    onChange={(event) => lib.setRating(seed, Number(event.target.value))}
                    aria-label="Rate this anime out of ten"
                    className="mt-3 h-1 w-full cursor-pointer appearance-none rounded-full bg-white/15"
                    style={{ accentColor: '#CBB9E8' }}
                  />
                  <div className="mt-3 flex items-center justify-between text-[9px] text-bone/25">
                    <span>Updated {timeAgo(entry.updatedAt)}</span>
                    {entry.rating ? (
                      <button
                        type="button"
                        onClick={() => lib.setRating(seed, null)}
                        className="uppercase tracking-[0.16em] transition hover:text-bone"
                      >
                        Clear score
                      </button>
                    ) : null}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => lib.remove(anime.id)}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-full border border-white/[0.08] py-2.5 text-[8.5px] uppercase tracking-[0.2em] text-bone/30 transition hover:border-red-400/30 hover:text-red-300/80"
                >
                  <Trash size={12} /> Remove from library
                </button>
              </>
            ) : (
              <>
                <p className="mt-4 text-[12px] leading-relaxed text-bone/45">
                  Not in your library yet. Start tracking and ANIORA will keep the episode count,
                  the score and your place in it.
                </p>
                <Button
                  className="mt-5 w-full"
                  onClick={() => lib.add(seed, 'watching')}
                  icon={<Plus size={13} />}
                >
                  Start tracking
                </Button>
                <button
                  type="button"
                  onClick={() => lib.setStatus(seed, 'planned')}
                  className="mt-3 w-full rounded-full border border-white/12 py-2.5 text-[9px] uppercase tracking-[0.18em] text-bone/45 transition hover:border-lav/40 hover:text-bone"
                >
                  Save for later
                </button>
              </>
            )}
          </div>

          {anime.streamingEpisodes && anime.streamingEpisodes.length > 0 && (
            <div className="mt-4 rounded-[5px] border border-white/[0.07] p-5">
              <p className="eyebrow mb-3">Latest episodes</p>
              <ul className="space-y-2">
                {anime.streamingEpisodes.slice(0, 4).map((episode) => (
                  <li key={episode.title}>
                    <a
                      href={episode.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="flex items-center justify-between gap-3 text-[11px] text-bone/50 transition hover:text-bone"
                    >
                      <span className="truncate">{episode.title}</span>
                      <ArrowRight size={12} className="shrink-0 text-bone/25" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>

      <CommentsSection
        target={{ animeId: String(anime.id) }}
        title="Series discussion"
        subtitle="Talk about the whole series here. Episode-specific threads live on the watch page."
      />

      {/* ---------------- related ---------------- */}
      {related.length > 0 && (
        <section className="shell mt-20 border-t border-white/[0.07] pt-12">
          <div className="flex items-end justify-between">
            <div>
              <p className="eyebrow mb-3">Connected threads</p>
              <h2 className="font-display text-[clamp(1.5rem,2.6vw,2.2rem)] font-semibold tracking-[-0.02em] text-bone">
                Related <span className="font-serif italic text-lav">records</span>
              </h2>
            </div>
            <span className="hidden text-[9px] uppercase tracking-[0.22em] text-bone/25 sm:block">
              Sequels, prequels & side stories
            </span>
          </div>
          <div className="mt-7 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-6">
            {related.map((node) => (
              <AnimeCard key={node.id} anime={node} className="w-full" />
            ))}
          </div>
        </section>
      )}

      {/* ---------------- recommendations ---------------- */}
      {recommended.length > 0 && (
        <section className="shell mt-20 border-t border-white/[0.07] pt-12">
          <div className="flex items-end justify-between">
            <div>
              <p className="eyebrow mb-3">If this one lands</p>
              <h2 className="font-display text-[clamp(1.5rem,2.6vw,2.2rem)] font-semibold tracking-[-0.02em] text-bone">
                Watch <span className="font-serif italic text-lav">next</span>
              </h2>
            </div>
            <Link
              to="/discover"
              className="hidden items-center gap-2 text-[9px] uppercase tracking-[0.22em] text-lav-dim transition hover:text-bone sm:flex"
            >
              The index <ArrowRight size={12} />
            </Link>
          </div>
          <div className="mt-7 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {recommended.map((node) => (
              <AnimeCard key={node.id} anime={node} className="w-full" showSave={false} />
            ))}
          </div>
        </section>
      )}

      <div className="shell mt-16">
        <Link
          to="/discover"
          className="inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.22em] text-bone/35 transition hover:text-bone"
        >
          <ArrowLeft size={13} /> Back to the index
        </Link>
      </div>

      <TrailerModal
        open={trailerOpen}
        onClose={() => setTrailerOpen(false)}
        trailerId={anime.trailer?.id ?? null}
        site={anime.trailer?.site ?? null}
        title={title}
      />
    </article>
  )
}
