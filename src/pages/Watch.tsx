import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ApiError, watchApi } from '../lib/adminApi'
import type { PlaybackSource, PublicWatchAnime } from '../lib/adminTypes'
import { getAnime } from '../lib/anilist'
import { cn } from '../lib/cn'
import { useLibrary } from '../lib/library'
import { useAsync } from '../lib/useAsync'
import { usePageTitle } from '../lib/usePageTitle'
import type { AnimeDetail } from '../lib/types'
import { FocusCard } from '../components/immersive/FocusCard'
import { VideoPlayer } from '../components/watch/VideoPlayer'
import { CommentsSection } from '../components/community/CommentsSection'
import { ArrowLeft, ArrowRight, Clock, Film, Sparkle } from '../components/ui/Icons'

function Unavailable({ title, message, demo }: { title: string; message: string; demo?: boolean }) {
  return (
    <div className="relative flex aspect-video w-full flex-col items-center justify-center overflow-hidden rounded-[6px] border border-white/10 bg-charcoal/40 px-6 text-center">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(500px_220px_at_50%_0%,rgba(139,95,181,0.2),transparent_70%)]" />
      <Sparkle size={22} className="relative text-lav/50" />
      <p className="relative mt-4 font-display text-lg font-semibold text-bone/80">{title}</p>
      <p className="relative mt-2 max-w-md text-xs leading-relaxed text-bone/45">{message}</p>
      <p className="relative mt-4 max-w-md rounded-sm border border-white/10 bg-ink/60 px-3 py-2 text-[9px] uppercase tracking-[0.16em] text-bone/35">
        {demo
          ? 'Engineering preview · the stream is a public test pattern, not anime'
          : 'ANIORA only streams titles it owns or is licensed to distribute'}
      </p>
    </div>
  )
}

export default function Watch() {
  const { id = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const reduce = useReducedMotion()
  const { add, setProgress, entries } = useLibrary()

  const [anime, setAnime] = useState<PublicWatchAnime | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState<string | null>(null)
  const [seasonIndex, setSeasonIndex] = useState(0)
  const [source, setSource] = useState<PlaybackSource | null>(null)
  const [sourceError, setSourceError] = useState<string | null>(null)
  const [sourceLoading, setSourceLoading] = useState(false)
  const [focusId, setFocusId] = useState<string | null>(null)

  usePageTitle(anime ? `Watch · ${anime.title}` : 'Watch', { noindex: true })

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setNotFound(null)
    setAnime(null)
    watchApi
      .anime(id)
      .then((payload) => {
        if (cancelled) return
        setAnime(payload.anime)
        const withEpisodes = payload.anime.seasons.findIndex((season) => season.episodes.length > 0)
        setSeasonIndex(withEpisodes >= 0 ? withEpisodes : 0)
        setLoading(false)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setNotFound(error instanceof ApiError ? error.message : 'This title is unavailable.')
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id])

  const season = anime?.seasons[seasonIndex] ?? null
  const episodes = season?.episodes ?? []
  const requestedEpisode = Number(params.get('ep')) || null
  const episodeIndex = useMemo(() => {
    if (requestedEpisode) {
      const found = episodes.findIndex((episode) => episode.number === requestedEpisode)
      if (found >= 0) return found
    }
    return 0
  }, [episodes, requestedEpisode])
  const episode = episodes[episodeIndex] ?? null

  const relatedQuery = useAsync(
    async (): Promise<AnimeDetail | null> => {
      if (!anime?.sourceId) return null
      return getAnime(anime.sourceId)
    },
    [anime?.sourceId],
  )

  useEffect(() => {
    if (!episode) {
      setSource(null)
      return
    }
    let cancelled = false
    setSourceLoading(true)
    setSourceError(null)
    setSource(null)
    watchApi
      .source(episode.id)
      .then((payload) => {
        if (cancelled) return
        setSource(payload)
        setSourceLoading(false)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setSourceError(error instanceof ApiError ? error.message : 'Playback is not available.')
        setSourceLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [episode])

  /* Continue Watching: keep the numeric AniList-backed library entry in sync. */
  useEffect(() => {
    if (!anime?.sourceId || !episode) return
    const seed = {
      id: anime.sourceId,
      title: { romaji: anime.romajiTitle || anime.title, english: anime.title, native: null },
      coverImage: { extraLarge: anime.poster, large: anime.poster, color: null },
      bannerImage: anime.banner,
      episodes: episodes.length || null,
      duration: null,
      genres: anime.genres,
      seasonYear: anime.year,
    }
    const existing = entries.find((entry) => entry.id === anime.sourceId)
    if (!existing) add(seed, 'watching')
    else if (episode.number - 1 > existing.progress) setProgress(seed, episode.number - 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anime?.id, episode?.id])

  const selectEpisode = (nextIndex: number) => {
    const next = episodes[nextIndex]
    if (!next) return
    const nextParams = new URLSearchParams(params)
    nextParams.set('ep', String(next.number))
    setParams(nextParams, { replace: true })
  }

  if (loading) {
    return (
      <div className="shell pb-24 pt-[120px]">
        <div className="skeleton h-[56px] w-2/3 rounded-[4px]" />
        <div className="skeleton mt-6 aspect-video w-full rounded-[6px]" />
      </div>
    )
  }

  if (notFound || !anime) {
    return (
      <div className="shell pb-24 pt-[140px]">
        <div className="mx-auto max-w-lg text-center">
          <p className="eyebrow mb-3">Watch</p>
          <h1 className="font-display text-4xl font-semibold text-bone">Nothing to play yet</h1>
          <p className="mt-3 text-sm leading-relaxed text-bone/45">
            {notFound || 'This title is not published for playback.'}
          </p>
          <Link
            to="/discover"
            className="mt-7 inline-flex rounded-full border border-white/15 px-6 py-2.5 text-[10px] uppercase tracking-[0.2em] text-bone/75 hover:border-lav/50 hover:text-bone"
          >
            Back to discovery
          </Link>
        </div>
      </div>
    )
  }

  const title = anime.title
  const poster = anime.poster
  const related = (relatedQuery.data?.recommendations?.nodes ?? [])
    .map((node) => node.mediaRecommendation)
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .slice(0, 5)

  const unavailableMessage = !anime.seasons.some((item) => item.episodes.length)
    ? 'This title has no published episodes yet. The Admin Studio can add seasons and episodes, but nothing will stream until a licensed source is attached.'
    : !episode
      ? 'Choose a published episode to begin.'
      : sourceError ||
        (!episode.playbackReady
          ? 'This episode has no licensed playback source. ANIORA will not embed an unlicensed stream.'
          : 'The player is preparing this episode.')

  return (
    <div className="pb-24 pt-[100px] md:pt-[112px]">
      <div className="shell">
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="mb-6 flex flex-wrap items-end justify-between gap-4"
        >
          <div>
            <p className="eyebrow mb-2">Watch · {anime.demo ? 'engineering preview' : 'licensed playback'}</p>
            <h1 className="font-display text-[clamp(1.8rem,4vw,3rem)] font-extrabold uppercase leading-[0.98] tracking-[-0.03em] text-bone">
              {title}
            </h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[9.5px] uppercase tracking-[0.18em] text-bone/40">
              {anime.year && <span>{anime.year}</span>}
              {anime.studio && <span>{anime.studio}</span>}
              {anime.genres.slice(0, 3).map((genre) => (
                <span key={genre}>{genre}</span>
              ))}
              <span
                className={cn(
                  'rounded-full border px-2 py-0.5',
                  anime.licenseStatus === 'cleared' || anime.licenseStatus === 'owned' || anime.licenseStatus === 'demo'
                    ? 'border-lav/40 text-lav'
                    : 'border-white/15 text-bone/40',
                )}
              >
                {anime.licenseStatus === 'demo'
                  ? 'demo stream'
                  : anime.licenseStatus === 'unlicensed'
                    ? 'not licensed'
                    : `${anime.licenseStatus} rights`}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to={anime.sourceId ? `/anime/${anime.sourceId}` : '/discover'}
              className="rounded-full border border-white/15 px-4 py-2 text-[9px] uppercase tracking-[0.18em] text-bone/65 transition hover:border-lav/45 hover:text-bone"
            >
              Full record
            </Link>
            <Link
              to="/library"
              className="rounded-full border border-white/15 px-4 py-2 text-[9px] uppercase tracking-[0.18em] text-bone/65 transition hover:border-lav/45 hover:text-bone"
            >
              My library
            </Link>
          </div>
        </motion.div>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div>
            <AnimatePresence mode="wait">
              <motion.div
                key={episode?.id ?? 'none'}
                initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              >
                {source && episode ? (
                  <VideoPlayer
                    episodeId={episode.id}
                    title={`${title} · ${episode.title}`}
                    source={source.source}
                    poster={episode.thumbnail ?? anime.banner ?? poster}
                    subtitles={source.episode.subtitles}
                    hasPrevious={episodeIndex > 0}
                    hasNext={episodeIndex < episodes.length - 1}
                    onPrevious={() => selectEpisode(episodeIndex - 1)}
                    onNext={() => selectEpisode(episodeIndex + 1)}
                    onEnded={() => {
                      if (anime.sourceId) {
                        const seed = {
                          id: anime.sourceId,
                          title: { romaji: anime.romajiTitle || title, english: title, native: null },
                          coverImage: { extraLarge: poster, large: poster, color: null },
                          episodes: episodes.length || null,
                          genres: anime.genres,
                          seasonYear: anime.year,
                        }
                        setProgress(seed, episode.number)
                      }
                      if (episodeIndex < episodes.length - 1) selectEpisode(episodeIndex + 1)
                    }}
                  />
                ) : (
                  <Unavailable
                    title={episode ? episode.title : title}
                    message={
                      sourceLoading ? 'Checking for a licensed playback source…' : unavailableMessage
                    }
                    demo={anime.demo}
                  />
                )}
              </motion.div>
            </AnimatePresence>

            {episode && (
              <div className="mt-5 flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.07] pb-6">
                <div className="min-w-0">
                  <p className="eyebrow mb-1.5">
                    Season {season?.number ?? 1} · Episode {episode.number}
                  </p>
                  <h2 className="font-display text-xl font-semibold text-bone">{episode.title}</h2>
                  {episode.description && (
                    <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-bone/45">
                      {episode.description}
                    </p>
                  )}
                  <p className="mt-3 flex flex-wrap items-center gap-3 text-[9px] uppercase tracking-[0.16em] text-bone/30">
                    <span className="flex items-center gap-1.5">
                      <Clock size={11} /> {episode.duration ? `${episode.duration} min` : 'Duration unknown'}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Film size={11} /> {source ? `${source.source.type.toUpperCase()} source` : 'source pending'}
                    </span>
                    <span>{episode.subtitles.length} subtitle track(s)</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={episodeIndex === 0}
                    onClick={() => selectEpisode(episodeIndex - 1)}
                    className="flex h-9 items-center gap-2 rounded-full border border-white/12 px-4 text-[9px] uppercase tracking-[0.16em] text-bone/60 disabled:opacity-30"
                  >
                    <ArrowLeft size={12} /> Previous
                  </button>
                  <button
                    type="button"
                    disabled={episodeIndex >= episodes.length - 1}
                    onClick={() => selectEpisode(episodeIndex + 1)}
                    className="flex h-9 items-center gap-2 rounded-full border border-white/12 px-4 text-[9px] uppercase tracking-[0.16em] text-bone/60 disabled:opacity-30"
                  >
                    Next <ArrowRight size={12} />
                  </button>
                </div>
              </div>
            )}

            <div className="mt-6 rounded-sm border border-white/[0.07] bg-white/[0.02] p-4">
              <p className="text-[11px] leading-relaxed text-bone/35">
                {anime.demo
                  ? 'This is a public engineering test stream used to exercise HLS playback, subtitles, resume and telemetry. It is not anime and carries no anime rights. Real episodes only play when an administrator attaches a source ANIORA owns or is licensed to distribute.'
                  : 'Playback is gated on distribution rights recorded by the Admin Studio. If an episode is unlicensed, unpublished or has no source, the player refuses to load instead of embedding a third-party stream.'}
              </p>
            </div>
          </div>

          {/* episode rail */}
          <aside className="lg:pt-1">
            {anime.seasons.length > 1 && (
              <label className="mb-4 block">
                <span className="eyebrow mb-2 block">Season</span>
                <select
                  value={seasonIndex}
                  onChange={(event) => {
                    setSeasonIndex(Number(event.target.value))
                    setParams(new URLSearchParams(), { replace: true })
                  }}
                  className="w-full cursor-pointer rounded-sm border border-white/12 bg-[#0c0912] px-3 py-2.5 text-[11px] text-bone/75"
                >
                  {anime.seasons.map((item, index) => (
                    <option key={item.id} value={index}>
                      {item.title}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className="mb-3 flex items-center justify-between">
              <p className="eyebrow">Episodes</p>
              <span className="text-[9px] uppercase tracking-[0.16em] text-bone/25">
                {episodes.length} published
              </span>
            </div>

            {episodes.length === 0 ? (
              <p className="rounded-sm border border-white/[0.07] p-4 text-[11px] leading-relaxed text-bone/35">
                No published episodes yet.
              </p>
            ) : (
              <ul className="max-h-[520px] space-y-1 overflow-y-auto pr-1">
                {episodes.map((item, index) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => selectEpisode(index)}
                      className={cn(
                        'flex w-full items-start gap-3 rounded-sm border px-3 py-2.5 text-left transition',
                        index === episodeIndex
                          ? 'border-lav/40 bg-lav/[0.07]'
                          : 'border-transparent hover:border-white/10 hover:bg-white/[0.03]',
                      )}
                    >
                      <span className="mt-0.5 font-mono text-[10px] text-bone/30">
                        {String(item.number).padStart(2, '0')}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12px] text-bone/80">{item.title}</span>
                        <span className="mt-0.5 block text-[9px] uppercase tracking-[0.14em] text-bone/30">
                          {item.available ? 'available' : 'unavailable'}
                          {item.subtitles.length ? ` · ${item.subtitles.length} subs` : ''}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {anime.synopsis && (
              <p className="mt-6 border-t border-white/[0.07] pt-4 text-[11.5px] leading-relaxed text-bone/40">
                {anime.synopsis.slice(0, 320)}
                {anime.synopsis.length > 320 ? '…' : ''}
              </p>
            )}
          </aside>
        </div>

        {episode && (
          <CommentsSection
            compact
            target={{ animeId: anime.id, episodeId: episode.id }}
            title={`Episode ${episode.number} discussion`}
            subtitle="This thread is tied to the episode. Mark spoilers so late watchers can choose when to open them."
          />
        )}

        {related.length > 0 && (
          <section className="mt-16">
            <div className="mb-5 flex items-end justify-between">
              <div>
                <p className="eyebrow mb-2">After this</p>
                <h2 className="font-display text-2xl font-semibold text-bone">Related records</h2>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {related.map((item) => {
                const seed = {
                  id: item.id,
                  title: item.title,
                  coverImage: item.coverImage,
                  bannerImage: item.bannerImage ?? null,
                  episodes: item.episodes,
                  duration: null,
                  genres: [],
                  seasonYear: item.seasonYear,
                }
                return (
                  <FocusCard
                    key={item.id}
                    seed={seed}
                    href={`/anime/${item.id}`}
                    title={item.title.english || item.title.romaji}
                    cover={item.coverImage.extraLarge}
                    score={item.averageScore}
                    year={item.seasonYear}
                    format={item.format}
                    focused={focusId === String(item.id)}
                    dimmed={focusId != null && focusId !== String(item.id)}
                    onFocusChange={(value) => setFocusId(value ? String(item.id) : null)}
                  />
                )
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
