import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Anime, LibraryEntry, LibraryStatus, Profile } from './types'
import { clamp, hoursFromEntries } from './format'
import { STATUS_META } from './status'

const LIBRARY_KEY = 'aniora.library.v2'
const PROFILE_KEY = 'aniora.profile.v2'

export interface AnimeSeed {
  id: number
  title: { romaji: string; english: string | null; native?: string | null }
  coverImage: { extraLarge: string | null; large?: string | null; color?: string | null }
  bannerImage?: string | null
  episodes?: number | null
  duration?: number | null
  genres?: string[]
  seasonYear?: number | null
}

const DEFAULT_PROFILE: Profile = {
  name: 'Aurora Vane',
  handle: 'aurora',
  tagline: 'Chasing stories that feel like weather.',
  since: Date.now(),
}

export type NoticeKind =
  | 'added'
  | 'status'
  | 'favorite'
  | 'unfavorite'
  | 'removed'
  | 'progress'
  | 'reset'

export interface LibraryNotice {
  id: number
  kind: NoticeKind
  message: string
  title: string
  cover: string
}

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function writeJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage may be unavailable — the app still works in-memory */
  }
}

/** Older saved entries predate favorites and last-episode stamps. */
function normalize(raw: LibraryEntry[]): LibraryEntry[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((entry) => entry && typeof entry.id === 'number')
    .map((entry) => ({
      ...entry,
      progress: Number.isFinite(entry.progress) ? entry.progress : 0,
      favorite: Boolean(entry.favorite),
      lastEpisodeAt: entry.lastEpisodeAt ?? null,
      genres: Array.isArray(entry.genres) ? entry.genres : [],
    }))
}

function entryFrom(seed: AnimeSeed, previous?: LibraryEntry): LibraryEntry {
  return {
    id: seed.id,
    title: seed.title.english || seed.title.romaji,
    cover: seed.coverImage.extraLarge || seed.coverImage.large || '',
    banner: seed.bannerImage ?? null,
    color: seed.coverImage.color ?? null,
    episodes: seed.episodes ?? null,
    duration: seed.duration ?? null,
    progress: previous?.progress ?? 0,
    status: previous?.status ?? 'planned',
    favorite: previous?.favorite ?? false,
    rating: previous?.rating ?? null,
    genres: seed.genres ?? previous?.genres ?? [],
    year: seed.seasonYear ?? previous?.year ?? null,
    addedAt: previous?.addedAt ?? Date.now(),
    updatedAt: Date.now(),
    lastEpisodeAt: previous?.lastEpisodeAt ?? null,
  }
}

/** Status changes carry their own progress rules: completed fills the run, resuming reopens it. */
function withStatus(entry: LibraryEntry, status: LibraryStatus): LibraryEntry {
  const total = entry.episodes
  let progress = entry.progress
  if (status === 'completed' && total) progress = total
  if (status === 'watching' && total && progress >= total) progress = Math.max(0, total - 1)
  return {
    ...entry,
    status,
    progress,
    updatedAt: Date.now(),
    lastEpisodeAt: progress !== entry.progress ? Date.now() : entry.lastEpisodeAt,
  }
}

export interface Stats {
  total: number
  watching: number
  completed: number
  planned: number
  onhold: number
  dropped: number
  favorites: number
  episodes: number
  hours: number
  completion: number
  shelfCounts: Record<LibraryStatus, number>
  topGenres: { genre: string; count: number }[]
  rated: number
  meanRating: number | null
}

interface LibraryContextValue {
  entries: LibraryEntry[]
  profile: Profile
  notice: LibraryNotice | null
  dismissNotice: () => void
  isSaved: (id: number) => boolean
  isFavorite: (id: number) => boolean
  getEntry: (id: number) => LibraryEntry | undefined
  toggle: (seed: AnimeSeed) => boolean
  add: (seed: AnimeSeed, status?: LibraryStatus) => void
  remove: (id: number) => void
  setProgress: (seed: AnimeSeed, progress: number) => void
  stepProgress: (seed: AnimeSeed, delta: number) => void
  resetProgress: (seed: AnimeSeed) => void
  setStatus: (seed: AnimeSeed, status: LibraryStatus) => void
  setRating: (seed: AnimeSeed, rating: number | null) => void
  toggleFavorite: (seed: AnimeSeed) => boolean
  continueWatching: LibraryEntry[]
  favorites: LibraryEntry[]
  stats: Stats
  updateProfile: (patch: Partial<Profile>) => void
  resetLibrary: () => void
  /** Replace the shelf with entries merged from the account database. */
  importEntries: (entries: LibraryEntry[]) => void
}

const LibraryContext = createContext<LibraryContextValue | null>(null)

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<LibraryEntry[]>(() =>
    normalize(readJSON<LibraryEntry[]>(LIBRARY_KEY, [])),
  )
  const [profile, setProfile] = useState<Profile>(() => readJSON<Profile>(PROFILE_KEY, DEFAULT_PROFILE))
  const [notice, setNotice] = useState<LibraryNotice | null>(null)

  useEffect(() => writeJSON(LIBRARY_KEY, entries), [entries])
  useEffect(() => writeJSON(PROFILE_KEY, profile), [profile])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 3000)
    return () => window.clearTimeout(timer)
  }, [notice])

  const notify = useCallback((kind: NoticeKind, seed: AnimeSeed, message: string) => {
    setNotice({
      id: Date.now() + Math.random(),
      kind,
      message,
      title: seed.title.english || seed.title.romaji,
      cover: seed.coverImage.extraLarge || seed.coverImage.large || '',
    })
  }, [])

  const dismissNotice = useCallback(() => setNotice(null), [])

  const upsert = useCallback((seed: AnimeSeed, mutate: (entry: LibraryEntry) => LibraryEntry) => {
    setEntries((prev) => {
      const existing = prev.find((entry) => entry.id === seed.id)
      const base = existing ?? entryFrom(seed)
      const next = mutate({ ...base })
      const rest = prev.filter((entry) => entry.id !== seed.id)
      return [next, ...rest]
    })
  }, [])

  const add = useCallback(
    (seed: AnimeSeed, status: LibraryStatus = 'planned') => {
      const existing = entries.find((entry) => entry.id === seed.id)
      upsert(seed, (entry) => withStatus(entry, status))
      notify(
        existing ? 'status' : 'added',
        seed,
        existing ? `Moved to ${STATUS_META[status].label}` : `Added to ${STATUS_META[status].label}`,
      )
    },
    [entries, upsert, notify],
  )

  const remove = useCallback(
    (id: number) => {
      const existing = entries.find((entry) => entry.id === id)
      setEntries((prev) => prev.filter((entry) => entry.id !== id))
      if (existing) {
        notify('removed', { id: existing.id, title: { romaji: existing.title, english: existing.title }, coverImage: { extraLarge: existing.cover, large: existing.cover } }, 'Removed from library')
      }
    },
    [entries, notify],
  )

  const toggle = useCallback(
    (seed: AnimeSeed) => {
      const exists = entries.some((entry) => entry.id === seed.id)
      if (exists) remove(seed.id)
      else add(seed, 'planned')
      return !exists
    },
    [entries, add, remove],
  )

  const setProgress = useCallback(
    (seed: AnimeSeed, progress: number) => {
      const before = entries.find((entry) => entry.id === seed.id)
      const total = seed.episodes ?? before?.episodes ?? null
      const next = Math.round(clamp(progress, 0, total ?? 9999))
      upsert(seed, (entry) => {
        let status = entry.status
        if (total && next >= total) status = 'completed'
        else if (status === 'planned' && next > 0) status = 'watching'
        return {
          ...entry,
          progress: next,
          status,
          updatedAt: Date.now(),
          lastEpisodeAt: next !== entry.progress ? Date.now() : entry.lastEpisodeAt,
        }
      })
      if (total && next >= total && before?.progress !== total) {
        notify('status', seed, `Completed — ${total} / ${total} episodes`)
      }
    },
    [entries, upsert, notify],
  )

  const stepProgress = useCallback(
    (seed: AnimeSeed, delta: number) => {
      const current = entries.find((entry) => entry.id === seed.id)?.progress ?? 0
      setProgress(seed, current + delta)
    },
    [entries, setProgress],
  )

  const resetProgress = useCallback(
    (seed: AnimeSeed) => {
      upsert(seed, (entry) => ({
        ...entry,
        progress: 0,
        status: entry.status === 'completed' ? 'watching' : entry.status,
        lastEpisodeAt: null,
        updatedAt: Date.now(),
      }))
      notify('reset', seed, 'Progress reset')
    },
    [upsert, notify],
  )

  const setStatus = useCallback(
    (seed: AnimeSeed, status: LibraryStatus) => {
      upsert(seed, (entry) => withStatus(entry, status))
      notify('status', seed, `Moved to ${STATUS_META[status].label}`)
    },
    [upsert, notify],
  )

  const setRating = useCallback(
    (seed: AnimeSeed, rating: number | null) => {
      upsert(seed, (entry) => ({ ...entry, rating, updatedAt: Date.now() }))
    },
    [upsert],
  )

  const toggleFavorite = useCallback(
    (seed: AnimeSeed) => {
      const existing = entries.find((entry) => entry.id === seed.id)
      const next = !existing?.favorite
      upsert(seed, (entry) => ({ ...entry, favorite: next, updatedAt: Date.now() }))
      notify(next ? 'favorite' : 'unfavorite', seed, next ? 'Added to favorites' : 'Removed from favorites')
      return next
    },
    [entries, upsert, notify],
  )

  const updateProfile = useCallback((patch: Partial<Profile>) => {
    setProfile((prev) => ({ ...prev, ...patch }))
  }, [])

  const resetLibrary = useCallback(() => setEntries([]), [])

  const importEntries = useCallback((next: LibraryEntry[]) => {
    setEntries((previous) => {
      const byId = new Map<number, LibraryEntry>()
      previous.forEach((entry) => byId.set(entry.id, entry))
      next.forEach((entry) => byId.set(entry.id, entry))
      return [...byId.values()].sort((a, b) => b.updatedAt - a.updatedAt)
    })
  }, [])

  const isSaved = useCallback((id: number) => entries.some((entry) => entry.id === id), [entries])
  const getEntry = useCallback((id: number) => entries.find((entry) => entry.id === id), [entries])
  const isFavorite = useCallback(
    (id: number) => Boolean(entries.find((entry) => entry.id === id)?.favorite),
    [entries],
  )

  const continueWatching = useMemo(
    () =>
      entries
        .filter(
          (entry) => entry.status === 'watching' && (!entry.episodes || entry.progress < entry.episodes),
        )
        .sort((a, b) => (b.lastEpisodeAt ?? b.updatedAt) - (a.lastEpisodeAt ?? a.updatedAt)),
    [entries],
  )

  const favorites = useMemo(
    () =>
      entries
        .filter((entry) => entry.favorite)
        .sort((a, b) => b.updatedAt - a.updatedAt),
    [entries],
  )

  const stats = useMemo<Stats>(() => {
    const genreCount = new Map<string, number>()
    entries.forEach((entry) =>
      entry.genres.forEach((genre) => genreCount.set(genre, (genreCount.get(genre) ?? 0) + 1)),
    )
    const ratings = entries.filter((entry) => entry.rating != null).map((entry) => entry.rating as number)
    const shelfCounts: Record<LibraryStatus, number> = {
      watching: 0,
      completed: 0,
      planned: 0,
      onhold: 0,
      dropped: 0,
    }
    entries.forEach((entry) => {
      shelfCounts[entry.status] += 1
    })
    return {
      total: entries.length,
      watching: shelfCounts.watching,
      completed: shelfCounts.completed,
      planned: shelfCounts.planned,
      onhold: shelfCounts.onhold,
      dropped: shelfCounts.dropped,
      favorites: entries.filter((entry) => entry.favorite).length,
      episodes: entries.reduce((sum, entry) => sum + entry.progress, 0),
      hours: hoursFromEntries(entries),
      completion: entries.length ? Math.round((shelfCounts.completed / entries.length) * 100) : 0,
      shelfCounts,
      topGenres: [...genreCount.entries()]
        .map(([genre, count]) => ({ genre, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 6),
      rated: ratings.length,
      meanRating: ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null,
    }
  }, [entries])

  const value = useMemo<LibraryContextValue>(
    () => ({
      entries,
      profile,
      notice,
      dismissNotice,
      isSaved,
      isFavorite,
      getEntry,
      toggle,
      add,
      remove,
      setProgress,
      stepProgress,
      resetProgress,
      setStatus,
      setRating,
      toggleFavorite,
      continueWatching,
      favorites,
      stats,
      updateProfile,
      resetLibrary,
      importEntries,
    }),
    [
      entries,
      profile,
      notice,
      dismissNotice,
      isSaved,
      isFavorite,
      getEntry,
      toggle,
      add,
      remove,
      setProgress,
      stepProgress,
      resetProgress,
      setStatus,
      setRating,
      toggleFavorite,
      continueWatching,
      favorites,
      stats,
      updateProfile,
      resetLibrary,
      importEntries,
    ],
  )

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>
}

export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext)
  if (!ctx) throw new Error('useLibrary must be used inside LibraryProvider')
  return ctx
}

/** Convenience: seeds the library from a full Anime object. */
export function seedFromAnime(anime: Anime): AnimeSeed {
  return {
    id: anime.id,
    title: anime.title,
    coverImage: anime.coverImage,
    bannerImage: anime.bannerImage,
    episodes: anime.episodes,
    duration: anime.duration,
    genres: anime.genres,
    seasonYear: anime.seasonYear,
  }
}
