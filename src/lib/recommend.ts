import type { Anime, LibraryEntry, MoodKey } from './types'
import { moodByKey } from './moods'
import type { Appetite, Preferences } from './preferences'

export interface Recommendation {
  anime: Anime
  /** 66-99, derived from the raw score — presentation only. */
  match: number
  reasons: string[]
  raw: number
}

export interface RecommendOptions {
  limit?: number
  moods?: MoodKey[]
  surprise?: boolean
  /** Extra genres chosen inside MoodMatch (on top of saved preferences). */
  genres?: string[]
  format?: 'any' | 'series' | 'movie'
  length?: 'any' | 'short' | 'long'
  status?: 'any' | 'finished' | 'airing'
  minScore?: number
  seedGenres?: string[]
  seedLabel?: string
  seedStudio?: string | null
  excludeIds?: number[]
  hiddenGems?: boolean
}

interface Taste {
  genres: Map<string, number>
  favorites: LibraryEntry[]
  droppedGenres: Set<string>
}

interface ScoreContext {
  taste: Taste
  moodGenres: Map<string, string>
  prefGenres: Set<string>
  seedGenres: Set<string>
  seedLabel?: string
  seedStudio?: string | null
  appetite: Appetite
  surprise: boolean
  avoidDropped: boolean
  hiddenGems: boolean
}

const EASE_BONUS = 0.6

const genresOf = (anime: Anime): string[] => (Array.isArray(anime.genres) ? anime.genres : [])
const studioOf = (anime: Anime): string | null => anime.studios?.nodes?.[0]?.name ?? null
const scoreOf = (anime: Anime): number => anime.averageScore ?? 68

function jaccard(genres: string[], target: Set<string>): number {
  if (!target.size || !genres.length) return 0
  let shared = 0
  genres.forEach((genre) => {
    if (target.has(genre)) shared += 1
  })
  const union = genres.length + target.size - shared
  return union > 0 ? shared / union : 0
}

function weightFor(entry: LibraryEntry): number {
  if (entry.status === 'dropped') return -2
  let weight = 0.5
  if (entry.status === 'completed') weight += 1.6
  if (entry.status === 'watching') weight += 0.9
  if (entry.status === 'onhold') weight += 0.2
  if (entry.favorite) weight += 2
  if (entry.rating != null) weight += (entry.rating - 5) * 0.45
  return weight
}

function buildTaste(entries: LibraryEntry[]): Taste {
  const genres = new Map<string, number>()
  const droppedGenres = new Set<string>()
  entries.forEach((entry) => {
    const weight = weightFor(entry)
    entry.genres.forEach((genre) => {
      genres.set(genre, (genres.get(genre) ?? 0) + weight)
      if (entry.status === 'dropped') droppedGenres.add(genre)
    })
  })
  return {
    genres,
    favorites: entries.filter((entry) => entry.favorite),
    droppedGenres,
  }
}

function favoriteAffinity(genres: string[], favorites: LibraryEntry[]): { value: number; title: string | null } {
  let best = 0
  let title: string | null = null
  favorites.forEach((favorite) => {
    const similarity = jaccard(genres, new Set(favorite.genres))
    const weighted = similarity * (favorite.rating != null ? 1 + (favorite.rating - 6) * 0.08 : 1)
    if (weighted > best) {
      best = weighted
      title = favorite.title
    }
  })
  return { value: best, title }
}

function scoreCandidate(anime: Anime, ctx: ScoreContext): { raw: number; reasons: string[] } {
  const genres = genresOf(anime)
  const reasons: string[] = []
  let raw = 0

  const moodHits: { genre: string; mood: string }[] = []
  genres.forEach((genre) => {
    const mood = ctx.moodGenres.get(genre)
    if (mood) moodHits.push({ genre, mood })
  })
  if (moodHits.length) {
    raw += Math.min(9, moodHits.length * 3)
    const mood = moodHits[0].mood
    const shared = moodHits.slice(0, 2).map((hit) => hit.genre).join(' and ')
    reasons.push(`Reads as ${mood.toLowerCase()} through ${shared}`)
  }

  const prefHits = genres.filter((genre) => ctx.prefGenres.has(genre))
  if (prefHits.length) {
    raw += Math.min(6.5, prefHits.length * 2.2)
    reasons.push(`On your preferred list — ${prefHits.slice(0, 2).join(', ')}`)
  }

  const tasteScore = genres.reduce((sum, genre) => sum + (ctx.taste.genres.get(genre) ?? 0), 0)
  raw += Math.min(8, Math.max(-4, tasteScore * 0.75))

  const quality = (scoreOf(anime) - 68) / 8
  raw += quality
  if (ctx.seedGenres.size) {
    raw += jaccard(genres, ctx.seedGenres) * 7.5
    if (ctx.seedLabel) reasons.push(`Because you watched ${ctx.seedLabel}`)
  }

  if (ctx.seedStudio && studioOf(anime) === ctx.seedStudio) {
    raw += 2
    reasons.push(`Same studio as ${ctx.seedLabel ?? 'a title you watched'} — ${ctx.seedStudio}`)
  }

  const favorite = favoriteAffinity(genres, ctx.taste.favorites)
  if (favorite.value > 0) {
    raw += favorite.value * 5
    if (favorite.title && favorite.value >= 0.3) {
      reasons.push(`In the register of a favorite — ${favorite.title}`)
    }
  }

  if (ctx.avoidDropped && genres.some((genre) => ctx.taste.droppedGenres.has(genre))) {
    raw -= 2.5
  }

  if (scoreOf(anime) >= 80) {
    raw += 0.8
    reasons.push(`Holds ${(scoreOf(anime) / 10).toFixed(1)} with the archive`)
  }

  if (ctx.hiddenGems) {
    const popularity = anime.popularity ?? 0
    raw += popularity > 0 && popularity < 60_000 ? 2.2 : -0.4
    if (popularity > 0 && popularity < 60_000 && scoreOf(anime) >= 78) {
      reasons.push('Quiet following, loud reputation')
    }
  }

  if (ctx.appetite === 'safe') {
    raw += Math.log10(1 + (anime.popularity ?? 0)) * 0.9
  } else if (ctx.appetite === 'adventurous') {
    const popularity = anime.popularity ?? 0
    raw += popularity > 0 && popularity < 120_000 ? 1.4 : 0
    raw += scoreOf(anime) >= 78 ? 0.6 : 0
  }

  if (ctx.surprise) {
    raw += genres.length >= 3 ? 0.6 : 0
    if (!moodHits.length && reasons.length < 3) reasons.push('A left-field pick from the archive')
  }

  // A gentle bias toward stand-alone lengths keeps the shelf from filling with 500-episode commitments.
  if (anime.episodes && anime.episodes <= 26) raw += EASE_BONUS

  return { raw, reasons: reasons.slice(0, 3) }
}

interface GateOptions {
  minScore: number
  status: 'any' | 'finished' | 'airing'
  format: 'any' | 'series' | 'movie'
  length: 'any' | 'short' | 'long'
  formats: string[]
  hiddenGems: boolean
}

function passesGate(anime: Anime, gate: GateOptions, level: 0 | 1 | 2): boolean {
  if (level >= 2) return true
  if (gate.hiddenGems) {
    if (scoreOf(anime) < 76) return false
    if ((anime.popularity ?? 0) > 90_000) return false
  }
  if (level === 1) return true
  if (anime.averageScore != null && anime.averageScore < gate.minScore) return false
  if (gate.status === 'finished' && anime.status !== 'FINISHED') return false
  if (gate.status === 'airing' && anime.status !== 'RELEASING') return false
  if (gate.format === 'series' && anime.format === 'MOVIE') return false
  if (gate.format === 'movie' && anime.format !== 'MOVIE') return false
  if (gate.formats.length && anime.format && !gate.formats.includes(anime.format)) return false
  if (gate.length === 'short' && (!anime.episodes || anime.episodes > 14)) return false
  if (gate.length === 'long' && (!anime.episodes || anime.episodes < 20)) return false
  return true
}

/**
 * Deterministic scoring engine. Every recommendation is derived from metadata,
 * the reader's library, ratings and explicit preferences — never a random draw.
 */
export function recommend(
  pool: Anime[],
  prefs: Preferences,
  entries: LibraryEntry[],
  options: RecommendOptions = {},
): Recommendation[] {
  const limit = Math.max(1, options.limit ?? 10)
  const savedIds = new Set(entries.map((entry) => entry.id))
  const excluded = new Set(options.excludeIds ?? [])

  const moodGenres = new Map<string, string>()
  ;(options.moods ?? []).forEach((key) => {
    const mood = moodByKey(key)
    mood?.genres.forEach((genre) => {
      if (!moodGenres.has(genre)) moodGenres.set(genre, mood.label)
    })
  })

  const seen = new Set<number>()
  const base = pool.filter((anime) => {
    if (!anime || !anime.coverImage?.extraLarge) return false
    if (seen.has(anime.id)) return false
    seen.add(anime.id)
    if (savedIds.has(anime.id)) return false
    if (excluded.has(anime.id)) return false
    if (prefs.hideMature && anime.isAdult) return false
    if (!prefs.includeAiring && anime.status === 'RELEASING') return false
    return true
  })

  const gate: GateOptions = {
    minScore: options.minScore ?? 0,
    status: options.status ?? 'any',
    format: options.format ?? 'any',
    length: options.length ?? 'any',
    formats: prefs.formats,
    hiddenGems: Boolean(options.hiddenGems),
  }

  let candidates = base.filter((anime) => passesGate(anime, gate, 0))
  if (candidates.length < limit) candidates = base.filter((anime) => passesGate(anime, gate, 1))
  if (candidates.length < limit) candidates = base

  const context: ScoreContext = {
    taste: buildTaste(entries),
    moodGenres,
    prefGenres: new Set([...prefs.genres, ...(options.genres ?? [])]),
    seedGenres: new Set(options.seedGenres ?? []),
    seedLabel: options.seedLabel,
    seedStudio: options.seedStudio ?? null,
    appetite: prefs.appetite,
    surprise: Boolean(options.surprise),
    avoidDropped: prefs.avoidDropped,
    hiddenGems: Boolean(options.hiddenGems),
  }

  const scored = candidates
    .map((anime) => {
      const { raw, reasons } = scoreCandidate(anime, context)
      return { anime, raw, reasons }
    })
    .sort(
      (a, b) =>
        b.raw - a.raw ||
        (b.anime.averageScore ?? 0) - (a.anime.averageScore ?? 0) ||
        a.anime.id - b.anime.id,
    )

  const cap = options.seedGenres?.length ? 99 : 3
  const picked: typeof scored = []
  const genreCount = new Map<string, number>()
  for (const item of scored) {
    if (picked.length >= limit) break
    const primary = genresOf(item.anime)[0] ?? '—'
    if ((genreCount.get(primary) ?? 0) >= cap) continue
    picked.push(item)
    genreCount.set(primary, (genreCount.get(primary) ?? 0) + 1)
  }
  if (picked.length < limit) {
    const pickedIds = new Set(picked.map((item) => item.anime.id))
    for (const item of scored) {
      if (picked.length >= limit) break
      if (pickedIds.has(item.anime.id)) continue
      picked.push(item)
    }
  }

  // Present the score as a relative match across this shortlist so a strong
  // set still reads as a spread rather than eight identical percentages.
  const bestRaw = picked[0]?.raw ?? 0
  const worstRaw = picked[picked.length - 1]?.raw ?? 0
  const spread = Math.max(0.001, bestRaw - worstRaw)

  return picked.map((item) => ({
    anime: item.anime,
    raw: item.raw,
    match: Math.max(70, Math.min(96, Math.round(94 - ((bestRaw - item.raw) / spread) * 22))),
    reasons: item.reasons.length ? item.reasons : ['Aligned with the shape of your library'],
  }))
}

/** The most recently finished title, else the one still in progress. */
export function pickSeed(entries: LibraryEntry[]): LibraryEntry | null {
  const byRecent = (a: LibraryEntry, b: LibraryEntry) =>
    (b.lastEpisodeAt ?? b.updatedAt) - (a.lastEpisodeAt ?? a.updatedAt)
  const completed = entries.filter((entry) => entry.status === 'completed').sort(byRecent)
  if (completed.length) return completed[0]
  const watching = entries.filter((entry) => entry.status === 'watching').sort(byRecent)
  if (watching.length) return watching[0]
  const other = entries.filter((entry) => entry.status !== 'dropped').sort(byRecent)
  return other[0] ?? null
}

export function recommendForYou(
  pool: Anime[],
  prefs: Preferences,
  entries: LibraryEntry[],
  limit = 10,
): Recommendation[] {
  return recommend(pool, prefs, entries, { limit })
}

export function becauseYouWatched(
  pool: Anime[],
  prefs: Preferences,
  entries: LibraryEntry[],
  limit = 10,
): { seed: LibraryEntry | null; items: Recommendation[] } {
  const seed = pickSeed(entries)
  if (!seed) return { seed: null, items: [] }
  const seedAnime = pool.find((anime) => anime.id === seed.id) ?? null
  const items = recommend(pool, prefs, entries, {
    limit,
    seedGenres: seed.genres,
    seedLabel: seed.title,
    seedStudio: seedAnime ? studioOf(seedAnime) : null,
    excludeIds: [seed.id],
  })
  return { seed, items }
}

export function similarToFavorites(
  pool: Anime[],
  prefs: Preferences,
  entries: LibraryEntry[],
  limit = 10,
): { seeds: LibraryEntry[]; items: Recommendation[] } {
  const seeds = entries.filter((entry) => entry.favorite)
  if (!seeds.length) return { seeds: [], items: [] }
  const seedGenres = [...new Set(seeds.flatMap((entry) => entry.genres))]
  const items = recommend(pool, prefs, entries, {
    limit,
    seedGenres,
    seedLabel: seeds[0].title,
  })
  return { seeds, items }
}

export function nextBinge(
  pool: Anime[],
  prefs: Preferences,
  entries: LibraryEntry[],
  limit = 10,
): Recommendation[] {
  return recommend(pool, prefs, entries, { limit, length: 'long', minScore: 72 })
}

export function hiddenGems(
  pool: Anime[],
  prefs: Preferences,
  entries: LibraryEntry[],
  limit = 10,
): Recommendation[] {
  return recommend(pool, prefs, entries, { limit, hiddenGems: true, minScore: 74 })
}

export function basedOnMood(
  pool: Anime[],
  prefs: Preferences,
  entries: LibraryEntry[],
  limit = 10,
): Recommendation[] {
  if (!prefs.moods.length) return []
  return recommend(pool, prefs, entries, { limit, moods: prefs.moods })
}
