import { motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { cn } from '../lib/cn'
import { useLibrary } from '../lib/library'
import { STATUS_META, STATUS_ORDER } from '../lib/status'
import type { LibraryStatus } from '../lib/types'
import { usePageTitle } from '../lib/usePageTitle'
import { LibraryTile } from '../components/library/LibraryTile'
import { ButtonLink } from '../components/ui/Button'
import { Bookmark, Close, Search, Trash } from '../components/ui/Icons'

type TabKey = 'all' | 'favorites' | LibraryStatus

const TABS: { key: TabKey; label: string }[] = [
  { key: 'all', label: 'Everything' },
  ...STATUS_ORDER.map((status) => ({ key: status as TabKey, label: STATUS_META[status].label })),
  { key: 'favorites', label: 'Favorites' },
]

const SORTS = [
  { key: 'updated', label: 'Last updated' },
  { key: 'added', label: 'Date added' },
  { key: 'title', label: 'Title A–Z' },
  { key: 'progress', label: 'Furthest along' },
  { key: 'score', label: 'My score' },
] as const

type SortKey = (typeof SORTS)[number]['key']

function CompletionRing({ value }: { value: number }) {
  const radius = 32
  const circumference = 2 * Math.PI * radius
  return (
    <div className="relative h-[92px] w-[92px] shrink-0">
      <svg viewBox="0 0 92 92" className="h-full w-full -rotate-90" aria-hidden>
        <defs>
          <linearGradient id="completion-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#CBB9E8" />
            <stop offset="100%" stopColor="#8B5FB5" />
          </linearGradient>
        </defs>
        <circle cx="46" cy="46" r={radius} fill="none" stroke="rgba(243,237,247,0.08)" strokeWidth="2" />
        <motion.circle
          cx="46"
          cy="46"
          r={radius}
          fill="none"
          stroke="url(#completion-ring)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference - (circumference * value) / 100 }}
          transition={{ duration: 1.3, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-[1.4rem] font-semibold leading-none text-bone">{value}%</span>
        <span className="mt-1 text-[7px] uppercase tracking-[0.2em] text-bone/30">complete</span>
      </div>
    </div>
  )
}

export default function Library() {
  usePageTitle('My library', { noindex: true })
  const { entries, stats, resetLibrary } = useLibrary()
  const [params, setParams] = useSearchParams()
  const [sort, setSort] = useState<SortKey>('updated')
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [genre, setGenre] = useState('all')
  const [confirmClear, setConfirmClear] = useState(false)

  const rawTab = params.get('tab')
  const tab: TabKey = TABS.some((option) => option.key === rawTab) ? (rawTab as TabKey) : 'all'

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(query), 220)
    return () => window.clearTimeout(timer)
  }, [query])

  const genres = useMemo(
    () => [...new Set(entries.flatMap((entry) => entry.genres))].sort((a, b) => a.localeCompare(b)),
    [entries],
  )

  const countFor = (key: TabKey) =>
    key === 'all' ? entries.length : key === 'favorites' ? stats.favorites : stats.shelfCounts[key]

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return entries
      .filter((entry) => (tab === 'all' ? true : tab === 'favorites' ? entry.favorite : entry.status === tab))
      .filter(
        (entry) =>
          !needle ||
          entry.title.toLowerCase().includes(needle) ||
          entry.genres.some((item) => item.toLowerCase().includes(needle)),
      )
      .filter((entry) => genre === 'all' || entry.genres.includes(genre))
      .sort((a, b) => {
        if (sort === 'title') return a.title.localeCompare(b.title)
        if (sort === 'added') return b.addedAt - a.addedAt
        if (sort === 'progress') return b.progress - a.progress
        if (sort === 'score') return (b.rating ?? -1) - (a.rating ?? -1)
        return b.updatedAt - a.updatedAt
      })
  }, [entries, tab, search, genre, sort])

  const setTab = (key: TabKey) => {
    const next = new URLSearchParams(params)
    if (key === 'all') next.delete('tab')
    else next.set('tab', key)
    setParams(next, { replace: true })
  }

  const shelves = [
    ...STATUS_ORDER.map((status) => ({
      key: status as string,
      label: STATUS_META[status].label,
      count: stats.shelfCounts[status],
      dot: STATUS_META[status].dot,
    })),
    { key: 'favorites', label: 'Favorites', count: stats.favorites, dot: 'bg-lav' },
  ]

  const filtersActive = search.trim().length > 0 || genre !== 'all'

  return (
    <div className="pt-[104px]">
      <header className="relative overflow-hidden pb-8 pt-10 md:pt-14">
        <div className="pointer-events-none absolute -left-24 top-0 h-[320px] w-[520px] rounded-full bg-purple/12 blur-[120px]" />
        <div className="shell relative">
          <div className="flex flex-col gap-9 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="eyebrow mb-5">My anime library</p>
              <h1 className="font-display text-[clamp(2.4rem,6vw,4.6rem)] font-extrabold uppercase leading-[0.92] tracking-[-0.045em] text-bone">
                The shelf
                <br />
                <span className="font-serif font-normal normal-case italic text-lav">you built</span>
              </h1>
              <p className="mt-5 max-w-md text-sm leading-relaxed text-bone/45">
                Everything you save lives here with its shelf, its episode count and your score —
                stored on this device and carried between visits.
              </p>
            </div>

            <div className="flex items-end gap-7 border-l border-white/[0.09] pl-6 lg:border-l-0 lg:pl-0">
              <CompletionRing value={stats.completion} />
              <dl className="grid grid-cols-2 gap-x-8 gap-y-4">
                {[
                  { label: 'Titles', value: stats.total },
                  { label: 'Watching', value: stats.watching },
                  { label: 'Completed', value: stats.completed },
                  { label: 'Episodes', value: stats.episodes },
                ].map((stat) => (
                  <div key={stat.label}>
                    <dt className="text-[8px] uppercase tracking-[0.22em] text-bone/30">{stat.label}</dt>
                    <dd className="mt-1.5 font-display text-[1.45rem] font-semibold leading-none text-bone/90">
                      {stat.value.toLocaleString()}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          <div
            data-tour="library-statuses"
            className="mt-9 grid grid-cols-2 gap-x-7 gap-y-4 border-y border-white/[0.07] py-5 sm:grid-cols-3 lg:grid-cols-6"
          >
            {shelves.map((shelf) => {
              const share = stats.total ? Math.round((shelf.count / stats.total) * 100) : 0
              return (
                <div key={shelf.key}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[8.5px] uppercase tracking-[0.16em] text-bone/35">
                      <span className={cn('h-1 w-1 rounded-full', shelf.dot)} />
                      {shelf.label}
                    </span>
                    <span className="font-display text-[11px] text-bone/70">{shelf.count}</span>
                  </div>
                  <div className="mt-2 h-[2px] w-full overflow-hidden bg-white/[0.07]">
                    <motion.div
                      className={cn('h-full', shelf.dot)}
                      initial={{ width: 0 }}
                      animate={{ width: `${share}%` }}
                      transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </header>

      {entries.length > 0 && (
        <div
          data-tour="library-progress"
          className="sticky top-[64px] z-30 border-b border-white/[0.07] bg-ink/85 backdrop-blur-xl"
        >
          <div className="shell flex flex-col gap-2.5 py-3">
            <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
                {TABS.map((option) => {
                  const active = tab === option.key
                  return (
                    <button
                      key={option.key}
                      type="button"
                      onClick={() => setTab(option.key)}
                      className={cn(
                        'relative shrink-0 rounded-full px-3 py-1.5 text-[9px] uppercase tracking-[0.14em] transition',
                        active ? 'text-bone' : 'text-bone/40 hover:text-bone/75',
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="library-tab"
                          className="absolute inset-0 rounded-full border border-white/10 bg-white/[0.08]"
                          transition={{ type: 'spring', stiffness: 320, damping: 30 }}
                        />
                      )}
                      <span className="relative">
                        {option.label}
                        <span className="ml-1.5 text-bone/30">{countFor(option.key)}</span>
                      </span>
                    </button>
                  )
                })}
              </div>

              <div className="relative w-full lg:w-[236px]">
                <Search
                  size={13}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-bone/30"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search your library"
                  aria-label="Search your library"
                  className="h-9 w-full rounded-full border border-white/10 bg-white/[0.03] pl-8 pr-8 text-[11px] text-bone/80 placeholder:text-bone/25 focus:border-lav/45 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear library search"
                    className="absolute right-2.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-bone/35 transition hover:text-bone"
                  >
                    <Close size={11} />
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[8.5px] uppercase tracking-[0.2em] text-bone/25">
                {visible.length} {visible.length === 1 ? 'title' : 'titles'} on view
              </p>
              <div className="flex items-center gap-1.5">
                <select
                  value={genre}
                  onChange={(event) => setGenre(event.target.value)}
                  aria-label="Filter library by genre"
                  className="cursor-pointer rounded-full border border-white/10 bg-ink px-3 py-1.5 text-[8.5px] uppercase tracking-[0.12em] text-bone/55 focus:border-lav/45 focus:outline-none"
                >
                  <option value="all" className="bg-ink text-bone">
                    All genres
                  </option>
                  {genres.map((item) => (
                    <option key={item} value={item} className="bg-ink text-bone">
                      {item}
                    </option>
                  ))}
                </select>
                <select
                  value={sort}
                  onChange={(event) => setSort(event.target.value as SortKey)}
                  aria-label="Sort library"
                  className="cursor-pointer rounded-full border border-white/10 bg-ink px-3 py-1.5 text-[8.5px] uppercase tracking-[0.12em] text-bone/55 focus:border-lav/45 focus:outline-none"
                >
                  {SORTS.map((option) => (
                    <option key={option.key} value={option.key} className="bg-ink text-bone">
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="shell py-9">
        {entries.length === 0 ? (
          <div className="relative overflow-hidden rounded-sm border border-white/[0.08] bg-charcoal/30 px-6 py-20 text-center">
            <div className="pointer-events-none absolute left-1/2 top-0 h-[280px] w-[420px] -translate-x-1/2 rounded-full bg-purple/15 blur-[100px]" />
            <div className="relative">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-lav/25 text-lav/70">
                <Bookmark size={22} />
              </span>
              <h2 className="mt-6 font-display text-2xl font-semibold tracking-[-0.02em] text-bone">
                Nothing on the shelf yet.
              </h2>
              <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-bone/40">
                Save a title from anywhere in ANIORA and it will appear here with its own thread —
                episodes, score and shelf included.
              </p>
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <ButtonLink to="/discover">Discover titles</ButtonLink>
                <ButtonLink to="/mood" variant="outline">
                  Match a mood
                </ButtonLink>
              </div>
            </div>
          </div>
        ) : visible.length === 0 ? (
          <div className="rounded-sm border border-white/[0.08] px-6 py-16 text-center">
            <p className="font-serif text-2xl italic text-bone/60">Nothing matches this shelf.</p>
            <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-bone/35">
              {filtersActive
                ? `No saved title is ${genre !== 'all' ? `tagged ${genre} and ` : ''}matching “${search.trim()}”.`
                : `Nothing is filed under “${tab === 'favorites' ? 'favorites' : STATUS_META[tab as LibraryStatus]?.label}” yet.`}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-4">
              {filtersActive && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('')
                    setSearch('')
                    setGenre('all')
                  }}
                  className="rounded-full border border-white/15 px-5 py-2 text-[9.5px] uppercase tracking-[0.18em] text-bone/70 transition hover:border-lav/45 hover:text-bone"
                >
                  Clear filters
                </button>
              )}
              {tab !== 'all' && (
                <button
                  type="button"
                  onClick={() => setTab('all')}
                  className="text-[9px] uppercase tracking-[0.18em] text-lav-dim transition hover:text-bone"
                >
                  Show everything
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {visible.map((entry) => (
              <LibraryTile key={entry.id} entry={entry} />
            ))}
          </div>
        )}

        {entries.length > 0 && (
          <div className="mt-16 flex flex-col items-start gap-4 border-t border-white/[0.07] pt-7 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[9px] uppercase tracking-[0.2em] text-bone/25">
              Stored on this device · no account required
            </p>
            <div className="flex items-center gap-3">
              {confirmClear ? (
                <>
                  <span className="text-[9px] uppercase tracking-[0.16em] text-bone/50">
                    Remove every title?
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      resetLibrary()
                      setConfirmClear(false)
                    }}
                    className="rounded-full border border-red-400/30 px-4 py-1.5 text-[9px] uppercase tracking-[0.16em] text-red-300/80 transition hover:bg-red-400/10"
                  >
                    Yes, clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="text-[9px] uppercase tracking-[0.16em] text-bone/40 transition hover:text-bone"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="flex items-center gap-2 text-[9px] uppercase tracking-[0.16em] text-bone/25 transition hover:text-bone/60"
                >
                  <Trash size={11} /> Clear library
                </button>
              )}
              <Link
                to="/profile"
                className="text-[9px] uppercase tracking-[0.16em] text-lav-dim transition hover:text-bone"
              >
                View statistics
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
