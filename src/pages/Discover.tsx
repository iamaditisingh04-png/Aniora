import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  fallbackList,
  getGenres,
  getList,
  searchAnime,
  type FormatFilter,
  type SortOption,
  type StatusFilter,
} from '../lib/anilist'
import { cn } from '../lib/cn'
import { episodeTotal, formatLabel, plainText, scoreOf } from '../lib/format'
import { seedFromAnime } from '../lib/library'
import type { Anime, PageInfo } from '../lib/types'
import { useAsync } from '../lib/useAsync'
import { usePageTitle } from '../lib/usePageTitle'
import { AnimeCard } from '../components/anime/AnimeCard'
import { DiscoverSection } from '../components/discover/DiscoverSection'
import { Button, ButtonLink } from '../components/ui/Button'
import {
  ChevronDown,
  Close,
  Play,
  Search,
  Sliders,
  Sparkle,
  Star,
} from '../components/ui/Icons'
import { SaveButton } from '../components/ui/SaveButton'
import { PosterSkeleton } from '../components/ui/Skeletons'
import { SmartImage } from '../components/ui/SmartImage'
import { TrailerModal } from '../components/ui/TrailerModal'

const SORTS: { key: SortOption; label: string; short: string }[] = [
  { key: 'POPULARITY_DESC', label: 'Most popular', short: 'Popular' },
  { key: 'TRENDING_DESC', label: 'Trending', short: 'Trending' },
  { key: 'SCORE_DESC', label: 'Top rated', short: 'Top rated' },
  { key: 'START_DATE_DESC', label: 'Newest', short: 'Newest' },
]

const STATUSES: { value: StatusFilter; label: string }[] = [
  { value: 'RELEASING', label: 'Airing' },
  { value: 'FINISHED', label: 'Finished' },
  { value: 'NOT_YET_RELEASED', label: 'Upcoming' },
]

const FORMATS: { value: FormatFilter; label: string }[] = [
  { value: 'TV', label: 'TV series' },
  { value: 'MOVIE', label: 'Film' },
  { value: 'OVA', label: 'OVA' },
  { value: 'ONA', label: 'ONA' },
  { value: 'SPECIAL', label: 'Special' },
]

const RATINGS = [
  { value: '90', label: '9.0 and up' },
  { value: '80', label: '8.0 and up' },
  { value: '75', label: '7.5 and up' },
  { value: '70', label: '7.0 and up' },
  { value: '60', label: '6.0 and up' },
]

const FALLBACK_GENRES = [
  'Action',
  'Adventure',
  'Comedy',
  'Drama',
  'Fantasy',
  'Horror',
  'Mecha',
  'Mystery',
  'Psychological',
  'Romance',
  'Sci-Fi',
  'Slice of Life',
  'Sports',
  'Supernatural',
  'Thriller',
]

const CURRENT_YEAR = new Date().getFullYear()
const YEARS = Array.from({ length: CURRENT_YEAR + 2 - 1990 + 1 }, (_, i) => CURRENT_YEAR + 1 - i)

const mergeUnique = (previous: Anime[], incoming: Anime[]) => {
  const seen = new Set(previous.map((item) => item.id))
  return [...previous, ...incoming.filter((item) => !seen.has(item.id))]
}

function Spotlight({ anime }: { anime: Anime | null }) {
  const [trailerOpen, setTrailerOpen] = useState(false)
  const reduce = useReducedMotion()

  if (!anime) {
    return <div className="skeleton h-[340px] w-full rounded-[6px] border border-white/[0.06]" />
  }

  const title = anime.title.english || anime.title.romaji
  const total = episodeTotal(anime)
  const studio = anime.studios?.nodes?.[0]?.name ?? null
  const seed = seedFromAnime(anime)

  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 22 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      className="relative overflow-hidden rounded-[6px] border border-white/[0.09]"
      aria-label="Spotlight anime"
    >
      <div className="absolute inset-0">
        <SmartImage
          src={anime.bannerImage ?? anime.coverImage.extraLarge}
          fallbackSrc={anime.coverImage.large}
          alt=""
          className="h-full w-full"
          imgClassName="object-cover"
          eager
        />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(7,6,10,0.97)_0%,rgba(7,6,10,0.82)_40%,rgba(7,6,10,0.28)_78%,rgba(7,6,10,0.65)_100%)]" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/45 to-transparent" />
      </div>

      <div className="relative grid gap-7 p-6 sm:p-8 md:grid-cols-[150px_minmax(0,1fr)] md:items-end lg:grid-cols-[190px_minmax(0,1fr)] lg:p-11">
        <div className="hidden md:block">
          <div className="poster-shell overflow-hidden rounded-[4px] border border-white/15 shadow-[0_30px_70px_-30px_rgba(0,0,0,0.9)]">
            <SmartImage
              src={anime.coverImage.extraLarge}
              fallbackSrc={anime.coverImage.large}
              alt={title}
              className="aspect-[2/3] w-full"
              eager
            />
          </div>
        </div>

        <div>
          <p className="eyebrow mb-3 flex items-center gap-2">
            <Sparkle size={11} />
            Spotlight · {anime.status === 'RELEASING' ? 'airing now' : 'this week'}
          </p>
          <h2 className="font-display text-[clamp(1.5rem,3.4vw,3rem)] font-extrabold uppercase leading-[0.98] tracking-[-0.03em] text-bone">
            {title}
          </h2>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] uppercase tracking-[0.18em] text-bone/50">
            {scoreOf(anime) && (
              <span className="flex items-center gap-1.5 text-[12px] font-semibold tracking-normal text-bone">
                <Star size={12} className="text-ember" /> {scoreOf(anime)}
              </span>
            )}
            {anime.seasonYear && <span>{anime.seasonYear}</span>}
            {formatLabel(anime.format) && <span>{formatLabel(anime.format)}</span>}
            {total && <span>{total} episodes</span>}
            {studio && <span className="normal-case tracking-[0.08em]">{studio}</span>}
          </div>
          <p className="mt-4 max-w-xl text-[13px] leading-relaxed text-bone/55 line-clamp-3">
            {plainText(anime.description) || 'No synopsis on record yet.'}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            <ButtonLink to={`/anime/${anime.id}`} size="sm">
              Open record
            </ButtonLink>
            <SaveButton seed={seed} withLabel />
            <button
              type="button"
              onClick={() => setTrailerOpen(true)}
              className="flex h-9 items-center gap-2 rounded-full border border-white/12 px-4 text-[9px] uppercase tracking-[0.18em] text-bone/60 transition hover:border-lav/45 hover:text-bone"
            >
              <Play size={10} /> Trailer
            </button>
          </div>
        </div>
      </div>

      <TrailerModal
        open={trailerOpen}
        onClose={() => setTrailerOpen(false)}
        trailerId={anime.trailer?.id ?? null}
        site={anime.trailer?.site ?? null}
        title={title}
      />
    </motion.section>
  )
}

export default function Discover() {
  usePageTitle('Discover', {
    description:
      'Search and filter thousands of anime by genre, year, format, score and status. Build a watchlist that actually reflects your taste.',
  })
  const [params, setParams] = useSearchParams()
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const reduce = useReducedMotion()

  const parsed = useMemo(() => {
    const rawYear = Number(params.get('year'))
    const rawScore = Number(params.get('score'))
    const rawStatus = params.get('status') as StatusFilter | null
    const rawFormat = params.get('format') as FormatFilter | null
    const rawSort = params.get('sort') as SortOption | null
    return {
      q: (params.get('q') ?? '').trim(),
      genre: params.get('genre') ?? '',
      year: Number.isFinite(rawYear) && rawYear > 1940 ? rawYear : null,
      minScore: [60, 70, 75, 80, 90].includes(rawScore) ? rawScore : null,
      status: rawStatus && STATUSES.some((s) => s.value === rawStatus) ? rawStatus : null,
      format: rawFormat && FORMATS.some((f) => f.value === rawFormat) ? rawFormat : null,
      sort: rawSort && SORTS.some((s) => s.key === rawSort) ? rawSort : null,
    }
  }, [params])

  const { q, genre, year, minScore, status, format, sort } = parsed
  const isSearching = Boolean(q || genre || year || minScore || status || format || sort)
  const browsing = !isSearching

  /* ------------------------------ filter state ------------------------------ */
  const [draft, setDraft] = useState(q)
  useEffect(() => setDraft(q), [q])

  useEffect(() => {
    if (draft.trim() === q) return
    const timer = setTimeout(() => {
      const next = new URLSearchParams(params)
      if (draft.trim()) next.set('q', draft.trim())
      else next.delete('q')
      setParams(next, { replace: true })
    }, 420)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft])

  const setFilter = (key: string, value: string | null) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  const applyOnly = (entries: Record<string, string>) => {
    setDraft('')
    setParams(new URLSearchParams(entries), { replace: true })
  }

  const clearAll = () => {
    setDraft('')
    setParams(new URLSearchParams(), { replace: true })
  }

  const genresQuery = useAsync(getGenres)
  const genres = genresQuery.data?.length ? genresQuery.data : FALLBACK_GENRES

  /* --------------------------- curated collections -------------------------- */
  const none: Anime[] = []
  const trendingQuery = useAsync(() => (browsing ? getList('trending') : Promise.resolve(none)), [browsing])
  const topRatedQuery = useAsync(() => (browsing ? getList('topRated') : Promise.resolve(none)), [browsing])
  const popularQuery = useAsync(() => (browsing ? getList('popular') : Promise.resolve(none)), [browsing])
  const airingQuery = useAsync(() => (browsing ? getList('airing') : Promise.resolve(none)), [browsing])
  const upcomingQuery = useAsync(() => (browsing ? getList('upcoming') : Promise.resolve(none)), [browsing])
  const seasonalQuery = useAsync(() => (browsing ? getList('seasonal') : Promise.resolve(none)), [browsing])
  const recentQuery = useAsync(() => (browsing ? getList('recent') : Promise.resolve(none)), [browsing])

  const spotlight = useMemo(() => {
    const pool = [
      ...(trendingQuery.data ?? []).slice(0, 8),
      ...(topRatedQuery.data ?? []).slice(0, 8),
    ].filter((anime) => anime.coverImage.extraLarge && anime.bannerImage)
    const strongest = [...pool].sort(
      (a, b) => (b.averageScore ?? 0) - (a.averageScore ?? 0),
    )[0]
    return (
      strongest ??
      (trendingQuery.data ?? [])[0] ??
      (browsing ? fallbackList('trending')[0] : null)
    )
  }, [trendingQuery.data, topRatedQuery.data, browsing])

  /* ------------------------------- search data ------------------------------ */
  const filterKey = [q, genre, year ?? '', minScore ?? '', status ?? '', format ?? '', sort ?? ''].join('|')
  const [page, setPage] = useState(1)
  const [results, setResults] = useState<Anime[]>([])
  const [pageInfo, setPageInfo] = useState<PageInfo | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const lastKey = useRef(filterKey)

  useEffect(() => {
    if (!isSearching) return
    let cancelled = false
    const keyChanged = lastKey.current !== filterKey
    lastKey.current = filterKey
    const targetPage = keyChanged ? 1 : page

    if (keyChanged) {
      setPage(1)
      setResults([])
      setPageInfo(null)
    }

    setLoading(true)
    setError(false)

    searchAnime({
      q: q || undefined,
      genre: genre || undefined,
      year,
      minScore,
      status,
      format,
      sort: sort ?? 'POPULARITY_DESC',
      page: targetPage,
      perPage: 24,
    })
      .then((result) => {
        if (cancelled) return
        setResults((previous) => (targetPage === 1 ? result.media : mergeUnique(previous, result.media)))
        setPageInfo(result.pageInfo)
        setLoading(false)
      })
      .catch(() => {
        if (cancelled) return
        setError(true)
        setLoading(false)
      })

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey, page, reloadKey, isSearching])

  const chips = useMemo(() => {
    const list: { key: string; label: string }[] = []
    if (q) list.push({ key: 'q', label: `“${q}”` })
    if (genre) list.push({ key: 'genre', label: genre })
    if (year) list.push({ key: 'year', label: String(year) })
    if (minScore) list.push({ key: 'score', label: `${(minScore / 10).toFixed(1)}★ and up` })
    if (status) list.push({ key: 'status', label: STATUSES.find((s) => s.value === status)?.label ?? status })
    if (format) list.push({ key: 'format', label: FORMATS.find((f) => f.value === format)?.label ?? format })
    if (sort) list.push({ key: 'sort', label: SORTS.find((s) => s.key === sort)?.short ?? sort })
    return list
  }, [q, genre, year, minScore, status, format, sort])

  const retry = () => setReloadKey((key) => key + 1)

  return (
    <div className="pt-[92px]">
      {/* ------------------------------- header ------------------------------- */}
      <header
        className={cn(
          'relative overflow-hidden transition-all duration-500',
          isSearching ? 'pb-5 pt-5' : 'pb-7 pt-10 md:pt-16',
        )}
      >
        <div className="pointer-events-none absolute right-0 top-0 h-[360px] w-[560px] rounded-full bg-purple/12 blur-[120px]" />
        <div className="shell relative">
          <motion.p
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            className={cn('eyebrow', isSearching ? 'mb-2.5' : 'mb-5')}
          >
            The index · discovery engine
          </motion.p>
          <div className={cn('flex flex-col lg:flex-row lg:justify-between', isSearching ? 'gap-5 lg:items-center' : 'gap-8 lg:items-end')}>
            <div>
              <motion.h1
                initial={reduce ? false : { opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                className={cn(
                  'font-display font-extrabold uppercase tracking-[-0.045em] text-bone transition-all duration-500',
                  isSearching
                    ? 'text-[clamp(1.5rem,2.4vw,2.1rem)] leading-tight'
                    : 'text-[clamp(1.75rem,7.4vw,4.6rem)] leading-[0.92]',
                )}
              >
                {isSearching ? (
                  <>
                    The filtered{' '}
                    <span className="font-serif font-normal normal-case italic text-lav">index</span>
                  </>
                ) : (
                  <>
                    Everything,
                    <br />
                    <span className="font-serif font-normal normal-case italic text-lav">
                      indexed
                    </span>
                  </>
                )}
              </motion.h1>
              {!isSearching && (
                <p className="mt-5 max-w-md text-sm leading-relaxed text-bone/45">
                  Seven live collections and a filter stack that actually combines. Search by
                  title, then narrow by genre, year, score, status and type.
                </p>
              )}
            </div>

            <div className="w-full max-w-md">
              <div className="flex items-center gap-3 border-b border-white/20 pb-3 transition-colors focus-within:border-lav/60">
                <Search size={18} className="text-lav/60" />
                <input
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Search the catalogue…"
                  aria-label="Search anime by title"
                  className="w-full bg-transparent text-sm text-bone placeholder:text-bone/30 focus:outline-none"
                />
                {draft && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraft('')
                      setFilter('q', null)
                    }}
                    aria-label="Clear search"
                    className="text-bone/30 transition hover:text-bone"
                  >
                    <Close size={15} />
                  </button>
                )}
              </div>
              <p className="mt-2 text-[9px] uppercase tracking-[0.22em] text-bone/25">
                {isSearching
                  ? loading
                    ? 'Searching the archive…'
                    : `${(pageInfo?.total ?? results.length).toLocaleString()} records in this view`
                  : 'Browse collections or start typing'}
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* ------------------------------- toolbar ------------------------------ */}
      <div
        data-tour="discover-filters"
        className="sticky top-[64px] z-30 border-y border-white/[0.07] bg-ink/85 backdrop-blur-xl"
      >
        <div className="shell flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFiltersOpen((open) => !open)}
              aria-expanded={filtersOpen}
              className={cn(
                'flex h-9 items-center gap-2 rounded-full border px-3.5 text-[9.5px] uppercase tracking-[0.16em] transition',
                filtersOpen || chips.length
                  ? 'border-lav/45 bg-lav/10 text-lav'
                  : 'border-white/12 text-bone/55 hover:border-white/25 hover:text-bone',
              )}
            >
              <Sliders size={13} />
              Filters
              {chips.length > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-lav px-1 text-[8px] font-bold text-ink">
                  {chips.length}
                </span>
              )}
              <ChevronDown
                size={12}
                className={cn('transition-transform duration-300', filtersOpen && 'rotate-180')}
              />
            </button>

            {chips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => {
                  setFilter(chip.key, null)
                  if (chip.key === 'q') setDraft('')
                }}
                className="group flex h-8 items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.03] px-3 text-[9px] uppercase tracking-[0.14em] text-bone/60 transition hover:border-lav/40 hover:text-bone"
              >
                {chip.label}
                <Close size={9} className="text-bone/30 transition group-hover:text-bone" />
              </button>
            ))}

            {chips.length > 0 && (
              <button
                type="button"
                onClick={clearAll}
                className="h-8 px-2 text-[9px] uppercase tracking-[0.16em] text-bone/30 transition hover:text-bone"
              >
                Clear all
              </button>
            )}
          </div>

          {isSearching && (
            <div className="no-scrollbar flex shrink-0 items-center gap-1 overflow-x-auto rounded-full border border-white/[0.09] bg-white/[0.025] p-1">
              {SORTS.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => setFilter('sort', option.key === 'POPULARITY_DESC' ? null : option.key)}
                  className={cn(
                    'relative shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-[9px] uppercase tracking-[0.14em] transition',
                    (sort ?? 'POPULARITY_DESC') === option.key
                      ? 'text-bone'
                      : 'text-bone/40 hover:text-bone/75',
                  )}
                >
                  {(sort ?? 'POPULARITY_DESC') === option.key && (
                    <motion.span
                      layoutId="discover-sort-pill"
                      className="absolute inset-0 rounded-full bg-white/[0.09]"
                      transition={{ type: 'spring', stiffness: 320, damping: 30 }}
                    />
                  )}
                  <span className="relative">{option.short}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <AnimatePresence initial={false}>
          {filtersOpen && (
            <motion.div
              key="filters"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden border-t border-white/[0.06]"
            >
              <div className="shell space-y-5 py-5">
                <div>
                  <p className="eyebrow mb-2.5">Genre</p>
                  <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 lg:flex-wrap lg:overflow-visible">
                    <button
                      type="button"
                      onClick={() => setFilter('genre', null)}
                      className={cn(
                        'shrink-0 rounded-full border px-3 py-1.5 text-[9px] uppercase tracking-[0.14em] transition',
                        !genre
                          ? 'border-lav/60 bg-lav/10 text-lav'
                          : 'border-white/10 text-bone/45 hover:border-white/25 hover:text-bone/80',
                      )}
                    >
                      All
                    </button>
                    {genres.map((name) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setFilter('genre', genre === name ? null : name)}
                        className={cn(
                          'shrink-0 rounded-full border px-3 py-1.5 text-[9px] uppercase tracking-[0.14em] transition',
                          genre === name
                            ? 'border-lav/60 bg-lav/10 text-lav'
                            : 'border-white/10 text-bone/45 hover:border-white/25 hover:text-bone/80',
                        )}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <label className="block">
                    <span className="eyebrow mb-2 block">Year</span>
                    <div className="relative">
                      <select
                        value={year ? String(year) : ''}
                        onChange={(event) => setFilter('year', event.target.value || null)}
                        className="w-full cursor-pointer appearance-none rounded-sm border border-white/12 bg-[#0c0912] px-3 py-2.5 pr-8 text-[11px] text-bone/75 transition focus:border-lav/50 focus:outline-none"
                      >
                        <option value="">Any year</option>
                        {YEARS.map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        size={12}
                        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-bone/35"
                      />
                    </div>
                  </label>

                  <label className="block">
                    <span className="eyebrow mb-2 block">Rating</span>
                    <div className="relative">
                      <select
                        value={minScore ? String(minScore) : ''}
                        onChange={(event) => setFilter('score', event.target.value || null)}
                        className="w-full cursor-pointer appearance-none rounded-sm border border-white/12 bg-[#0c0912] px-3 py-2.5 pr-8 text-[11px] text-bone/75 transition focus:border-lav/50 focus:outline-none"
                      >
                        <option value="">Any score</option>
                        {RATINGS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        size={12}
                        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-bone/35"
                      />
                    </div>
                  </label>

                  <label className="block">
                    <span className="eyebrow mb-2 block">Status</span>
                    <div className="relative">
                      <select
                        value={status ?? ''}
                        onChange={(event) => setFilter('status', event.target.value || null)}
                        className="w-full cursor-pointer appearance-none rounded-sm border border-white/12 bg-[#0c0912] px-3 py-2.5 pr-8 text-[11px] text-bone/75 transition focus:border-lav/50 focus:outline-none"
                      >
                        <option value="">Any status</option>
                        {STATUSES.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        size={12}
                        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-bone/35"
                      />
                    </div>
                  </label>

                  <label className="block">
                    <span className="eyebrow mb-2 block">Type</span>
                    <div className="relative">
                      <select
                        value={format ?? ''}
                        onChange={(event) => setFilter('format', event.target.value || null)}
                        className="w-full cursor-pointer appearance-none rounded-sm border border-white/12 bg-[#0c0912] px-3 py-2.5 pr-8 text-[11px] text-bone/75 transition focus:border-lav/50 focus:outline-none"
                      >
                        <option value="">Any type</option>
                        {FORMATS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        size={12}
                        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-bone/35"
                      />
                    </div>
                  </label>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ------------------------------- content ------------------------------ */}
      {isSearching ? (
        <div className="shell py-8">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow mb-2">Filtered index</p>
              <h2 className="font-display text-[clamp(1.5rem,2.8vw,2.2rem)] font-semibold leading-tight tracking-[-0.02em] text-bone">
                {q ? `“${q}”` : genre ? `${genre} anime` : 'The filtered'}{' '}
                <span className="font-serif italic text-lav">results</span>
              </h2>
            </div>
            <p className="text-[9px] uppercase tracking-[0.22em] text-bone/25">
              {pageInfo ? `${pageInfo.total.toLocaleString()} records` : 'querying…'}
            </p>
          </div>

          {error ? (
            <div className="rounded-sm border border-white/[0.08] bg-charcoal/40 px-6 py-16 text-center">
              <p className="font-serif text-2xl italic text-bone/70">The archive did not answer.</p>
              <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-bone/40">
                The catalogue request failed — this is usually a momentary rate limit. Cached
                results stay available, and retrying costs one request.
              </p>
              <button
                type="button"
                onClick={retry}
                className="mt-5 rounded-full border border-white/15 px-5 py-2 text-[10px] uppercase tracking-[0.2em] text-bone/70 transition hover:border-lav/50 hover:text-bone"
              >
                Retry
              </button>
            </div>
          ) : loading && results.length === 0 ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              {Array.from({ length: 12 }).map((_, i) => (
                <PosterSkeleton key={i} className="aspect-[2/3]" />
              ))}
            </div>
          ) : results.length === 0 ? (
            <div className="rounded-sm border border-white/[0.08] bg-charcoal/30 px-6 py-20 text-center">
              <Sparkle size={22} className="mx-auto text-lav/40" />
              <p className="mt-4 font-serif text-2xl italic text-bone/70">Nothing matches yet.</p>
              <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-bone/40">
                No title satisfies every filter at once. Drop the tightest one — usually the rating
                or the year — and the catalogue opens again.
              </p>
              <Button variant="outline" size="sm" className="mt-6" onClick={clearAll}>
                Reset every filter
              </Button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                {results.map((anime, index) => (
                  <AnimeCard key={`${anime.id}-${index}`} anime={anime} className="w-full" eager={index < 6} />
                ))}
              </div>

              <div className="mt-12 flex flex-col items-center gap-4 border-t border-white/[0.07] pt-8">
                {pageInfo?.hasNextPage ? (
                  <button
                    type="button"
                    onClick={() => setPage((value) => value + 1)}
                    disabled={loading}
                    className="inline-flex items-center gap-3 rounded-full border border-white/15 px-7 py-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-bone/75 transition hover:border-lav/50 hover:text-bone disabled:opacity-40"
                  >
                    {loading ? 'Loading the next shelf…' : 'Load more'}
                  </button>
                ) : (
                  <p className="text-[9px] uppercase tracking-[0.24em] text-bone/25">
                    End of the index · {results.length} records shown
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      ) : (
        <>
          <div className="shell pt-8">
            <Spotlight anime={spotlight} />
          </div>

          <DiscoverSection
            index="01"
            eyebrow="Trending this week"
            title={
              <>
                Trending <span className="font-serif italic text-lav">now</span>
              </>
            }
            description="The titles generating the most conversation across the catalogue right now."
            items={trendingQuery.data ?? []}
            loading={trendingQuery.loading}
            action={{ label: 'See all trending', onClick: () => applyOnly({ sort: 'TRENDING_DESC' }) }}
            eager
          />

          <DiscoverSection
            index="02"
            eyebrow="The long consensus"
            title={
              <>
                Top <span className="font-serif italic text-lav">rated</span>
              </>
            }
            description="Ranked by aggregate score — the titles that survive every rewatch."
            items={topRatedQuery.data ?? []}
            loading={topRatedQuery.loading}
            action={{ label: 'See all top rated', onClick: () => applyOnly({ sort: 'SCORE_DESC' }) }}
          />

          <DiscoverSection
            index="03"
            eyebrow="Popular all time"
            title={
              <>
                The <span className="font-serif italic text-lav">popular</span> canon
              </>
            }
            description="Measured by audience size rather than recency."
            items={popularQuery.data ?? []}
            loading={popularQuery.loading}
            layout="grid"
            action={{ label: 'See all popular', onClick: () => applyOnly({ sort: 'POPULARITY_DESC' }) }}
          />

          <DiscoverSection
            index="04"
            eyebrow="Currently airing"
            title={
              <>
                Airing <span className="font-serif italic text-lav">right now</span>
              </>
            }
            description="Broadcast is live — episode counts move week to week."
            items={airingQuery.data ?? []}
            loading={airingQuery.loading}
            action={{
              label: 'All airing',
              onClick: () => applyOnly({ status: 'RELEASING', sort: 'POPULARITY_DESC' }),
            }}
          />

          <DiscoverSection
            index="05"
            eyebrow="Not yet released"
            title={
              <>
                Coming <span className="font-serif italic text-lav">soon</span>
              </>
            }
            description="Announced, scheduled, and waiting for their first episode."
            items={upcomingQuery.data ?? []}
            loading={upcomingQuery.loading}
            action={{
              label: 'All upcoming',
              onClick: () => applyOnly({ status: 'NOT_YET_RELEASED', sort: 'POPULARITY_DESC' }),
            }}
          />

          <DiscoverSection
            index="06"
            eyebrow="This broadcast season"
            title={
              <>
                Seasonal <span className="font-serif italic text-lav">shelf</span>
              </>
            }
            description="Everything inside the current season window, sorted by attention."
            items={seasonalQuery.data ?? []}
            loading={seasonalQuery.loading}
            action={{
              label: 'All airing this season',
              onClick: () => applyOnly({ status: 'RELEASING', sort: 'TRENDING_DESC' }),
            }}
          />

          <DiscoverSection
            index="07"
            eyebrow="Fresh in the catalogue"
            title={
              <>
                Recently <span className="font-serif italic text-lav">added</span>
              </>
            }
            description="The newest first broadcasts to land in the index."
            items={recentQuery.data ?? []}
            loading={recentQuery.loading}
            layout="grid"
            action={{ label: 'Newest first', onClick: () => applyOnly({ sort: 'START_DATE_DESC' }) }}
          />

          <div className="shell pb-20">
            <div className="flex flex-col items-start justify-between gap-4 border-t border-white/[0.07] pt-6 sm:flex-row sm:items-center">
              <p className="max-w-md text-[11px] leading-relaxed text-bone/30">
                Catalogue, scores and artwork are served from AniList. Filters and collections are
                cached for fifteen minutes, so moving between views costs nothing.
              </p>
              <Button variant="subtle" size="sm" onClick={clearAll}>
                Start a filtered search
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
