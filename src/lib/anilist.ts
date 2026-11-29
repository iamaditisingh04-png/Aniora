
import type { Anime, AnimeDetail, MediaPage } from './types'
import snapshot from '../data/snapshot.json'

const ENDPOINT = 'https://graphql.anilist.co'

/** Ordered hero lineup — real AniList ids. */
export const FEATURED_IDS = [1735, 16498, 113415, 154587, 101922]

const MEDIA_FIELDS = `
  id
  title { romaji english native }
  description
  coverImage { extraLarge large color }
  bannerImage
  averageScore
  meanScore
  popularity
  favourites
  episodes
  duration
  status
  format
  season
  seasonYear
  genres
  isAdult
  trailer { id site thumbnail }
  studios(isMain: true) { nodes { name } }
  nextAiringEpisode { episode timeUntilAiring }
`

const RELATION_FIELDS = `
  id
  title { romaji english native }
  coverImage { extraLarge large color }
  averageScore
  format
  seasonYear
  episodes
  bannerImage
`

const CHARACTER_FIELDS = `
  characters(sort: ROLE, page: 1, perPage: 24) {
    edges {
      id
      role
      node {
        id
        name { full native }
        image { large medium }
        description(asHtml: false)
      }
    }
  }
`

const TTL = 1000 * 60 * 15
const cache = new Map<string, { at: number; value: unknown }>()
const inFlight = new Map<string, Promise<unknown>>()

let queue: Promise<unknown> = Promise.resolve()
let lastCall = 0

function schedule<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const wait = Math.max(0, 300 - (Date.now() - lastCall))
    if (wait > 0) await new Promise((r) => setTimeout(r, wait))
    lastCall = Date.now()
    return task()
  })

  queue = run.catch(() => undefined)
  return run as Promise<T>
}

async function gql<T>(
  query: string,
  variables: Record<string, unknown> = {},
): Promise<T> {
  const key = query.replace(/\s+/g, ' ').slice(0, 400) + JSON.stringify(variables)

  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < TTL) {
    return hit.value as T
  }

  const pending = inFlight.get(key)
  if (pending) return pending as Promise<T>

  const promise = schedule(async () => {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ query, variables }),
    })

    if (!res.ok) {
      throw new Error(`AniList request failed (${res.status})`)
    }

    const json = (await res.json()) as {
      data?: T
      errors?: { message: string }[]
    }

    if (json.errors?.length) {
      throw new Error(json.errors[0].message)
    }

    if (!json.data) {
      throw new Error('Empty AniList response')
    }

    cache.set(key, { at: Date.now(), value: json.data })
    return json.data
  }).finally(() => inFlight.delete(key))

  inFlight.set(key, promise)
  return promise
}

/* ------------------------------------------------------------------ */
/* Snapshot fallback                                                   */
/* ------------------------------------------------------------------ */

type SnapshotKey =
  | 'featured'
  | 'trending'
  | 'popular'
  | 'seasonal'
  | 'recent'
  | 'topRated'
  | 'upcoming'
  | 'airing'

const snap = snapshot as unknown as Record<SnapshotKey, Anime[]>

const seasonNow = () => {
  const month = new Date().getMonth() + 1

  if (month <= 3) return 'WINTER'
  if (month <= 6) return 'SPRING'
  if (month <= 9) return 'SUMMER'

  return 'FALL'
}

export type ListKind = SnapshotKey

const LIST_QUERY: Record<ListKind, string> = {
  featured: '',
  trending: 'sort: TRENDING_DESC',
  popular: 'sort: POPULARITY_DESC',
  seasonal: `season: ${seasonNow()}, seasonYear: ${new Date().getFullYear()}, sort: POPULARITY_DESC`,
  recent: 'sort: START_DATE_DESC',
  topRated: 'sort: SCORE_DESC',
  upcoming: 'status: NOT_YET_RELEASED, sort: POPULARITY_DESC',
  airing: 'status: RELEASING, sort: TRENDING_DESC',
}

export async function getFeatured(): Promise<Anime[]> {
  try {
    const data = await gql<{ Page: { media: Anime[] } }>(
      `query {
        Page(perPage: 10) {
          media(
            type: ANIME,
            isAdult: false,
            id_in: [${FEATURED_IDS.join(',')}]
          ) {
            ${MEDIA_FIELDS}
          }
        }
      }`,
    )

    const byId = new Map(data.Page.media.map((m) => [m.id, m]))

    const ordered = FEATURED_IDS
      .map((id) => byId.get(id))
      .filter((m): m is Anime => Boolean(m))

    return ordered.length ? ordered : snap.featured
  } catch {
    return snap.featured
  }
}

export async function getList(
  kind: Exclude<ListKind, 'featured'>,
): Promise<Anime[]> {
  try {
    const data = await gql<{ Page: { media: Anime[] } }>(
      `query {
        Page(perPage: 24) {
          media(type: ANIME, isAdult: false, ${LIST_QUERY[kind]}) {
            ${MEDIA_FIELDS}
          }
        }
      }`,
    )

    return data.Page.media.filter((m) => m.coverImage.extraLarge)
  } catch {
    return snap[kind] ?? []
  }
}

export type SortOption =
  | 'POPULARITY_DESC'
  | 'SCORE_DESC'
  | 'TRENDING_DESC'
  | 'START_DATE_DESC'

export type StatusFilter =
  | 'RELEASING'
  | 'FINISHED'
  | 'NOT_YET_RELEASED'

export type FormatFilter =
  | 'TV'
  | 'MOVIE'
  | 'OVA'
  | 'ONA'
  | 'SPECIAL'

export interface SearchParams {
  q?: string
  genre?: string
  sort?: SortOption
  year?: number | null
  minScore?: number | null
  status?: StatusFilter | null
  format?: FormatFilter | null
  page?: number
  perPage?: number
}

const clampYear = (year: number | null | undefined) =>
  year && Number.isFinite(year)
    ? Math.min(2100, Math.max(1940, Math.round(year)))
    : null

const clampScore = (score: number | null | undefined) =>
  score && Number.isFinite(score)
    ? Math.min(100, Math.max(0, Math.round(score)))
    : null

export async function searchAnime(
  params: SearchParams,
): Promise<MediaPage> {
  const {
    q,
    genre,
    sort = 'POPULARITY_DESC',
    year,
    minScore,
    status,
    format,
    page = 1,
    perPage = 24,
  } = params

  const safeYear = clampYear(year)
  const safeScore = clampScore(minScore)
  const term = q?.trim()

  const args = [
    'type: ANIME',
    'isAdult: false',
    term ? `search: ${JSON.stringify(term)}` : '',
    genre ? `genre_in: [${JSON.stringify(genre)}]` : '',
    safeYear ? `seasonYear: ${safeYear}` : '',
    safeScore ? `averageScore_greater: ${safeScore}` : '',
    status ? `status: ${status}` : '',
    format ? `format_in: [${format}]` : '',
    term ? 'sort: SEARCH_MATCH' : `sort: ${sort}`,
  ]
    .filter(Boolean)
    .join(', ')

  try {
    const data = await gql<{
      Page: {
        media: Anime[]
        pageInfo: MediaPage['pageInfo']
      }
    }>(
      `query {
        Page(page: ${page}, perPage: ${perPage}) {
          pageInfo {
            total
            currentPage
            lastPage
            hasNextPage
          }
          media(${args}) {
            ${MEDIA_FIELDS}
          }
        }
      }`,
    )

    return {
      media: data.Page.media.filter((m) => m.coverImage.extraLarge),
      pageInfo: data.Page.pageInfo,
    }
  } catch {
    // Offline fallback: filter the snapshot so search never dies.
    const pool = Object.values(snap)
      .flat()
      .filter(Boolean)

    const seen = new Set<number>()

    const filtered = pool
      .filter((m) => {
        if (seen.has(m.id)) return false
        seen.add(m.id)

        const title =
          `${m.title.english ?? ''} ${m.title.romaji}`.toLowerCase()

        return (
          (!term || title.includes(term.toLowerCase())) &&
          (!genre || m.genres.includes(genre)) &&
          (!safeYear || m.seasonYear === safeYear) &&
          (!safeScore || (m.averageScore ?? 0) >= safeScore) &&
          (!status || m.status === status) &&
          (!format || m.format === format)
        )
      })
      .slice((page - 1) * perPage, page * perPage)

    return {
      media: filtered,
      pageInfo: {
        total: filtered.length,
        currentPage: page,
        lastPage: page,
        hasNextPage: false,
      },
    }
  }
}

/* ------------------------------------------------------------------ */
/* Anime details + character data                                      */
/* ------------------------------------------------------------------ */

export async function getAnime(
  id: number,
): Promise<AnimeDetail | null> {
  try {
    const data = await gql<{ Media: AnimeDetail }>(
      `query ($id: Int) {
        Media(id: $id, type: ANIME) {
          ${MEDIA_FIELDS}

          relations {
            edges {
              relationType
              node {
                ${RELATION_FIELDS}
              }
            }
          }

          recommendations(perPage: 12, sort: RATING_DESC) {
            nodes {
              mediaRecommendation {
                ${RELATION_FIELDS}
              }
            }
          }

          streamingEpisodes {
            title
            thumbnail
            url
            site
          }

          ${CHARACTER_FIELDS}
        }
      }`,
      { id },
    )

    return data.Media
  } catch {
    const pool = Object.values(snap).flat() as Anime[]
    const base = pool.find((m) => m.id === id)

    if (!base) return null

    return {
      ...base,
      relations: null,
      recommendations: null,
      streamingEpisodes: null,
      characters: null,
    }
  }
}

/* ------------------------------------------------------------------ */
/* Genres                                                               */
/* ------------------------------------------------------------------ */

export const GENRE_FALLBACK = [
  'Action',
  'Adventure',
  'Comedy',
  'Drama',
  'Fantasy',
  'Horror',
  'Mahou Shoujo',
  'Mecha',
  'Music',
  'Mystery',
  'Psychological',
  'Romance',
  'Sci-Fi',
  'Slice of Life',
  'Sports',
  'Supernatural',
  'Thriller',
]

export async function getGenres(): Promise<string[]> {
  try {
    const data = await gql<{ GenreCollection: string[] }>(
      'query { GenreCollection }',
    )

    return data.GenreCollection.filter(Boolean)
  } catch {
    return GENRE_FALLBACK
  }
}

export type MoodSort =
  | 'SCORE_DESC'
  | 'POPULARITY_DESC'
  | 'TRENDING_DESC'

/* ------------------------------------------------------------------ */
/* MoodMatch                                                            */
/* ------------------------------------------------------------------ */

export async function getMoodPicks(
  genres: string[],
  sort: MoodSort,
  limit = 8,
): Promise<Anime[]> {
  const genreList = genres.map((g) => JSON.stringify(g)).join(', ')

  try {
    const data = await gql<{ Page: { media: Anime[] } }>(
      `query {
        Page(perPage: ${limit}) {
          media(
            type: ANIME,
            isAdult: false,
            genre_in: [${genreList}],
            sort: ${sort}
          ) {
            ${MEDIA_FIELDS}
          }
        }
      }`,
    )

    return data.Page.media.filter((m) => m.coverImage.extraLarge)
  } catch {
    const pool = Object.values(snap)
      .flat()
      .filter((m) => m && m.genres?.some((g) => genres.includes(g)))

    const seen = new Set<number>()

    return pool
      .filter((m) => {
        if (seen.has(m.id)) return false
        seen.add(m.id)
        return true
      })
      .slice(0, limit)
  }
}

/* ------------------------------------------------------------------ */
/* Recommendation engine                                                */
/* ------------------------------------------------------------------ */

export interface PoolParams {
  genres?: string[]
  format?: FormatFilter | null
  status?: StatusFilter | null
  minScore?: number | null
  limit?: number
  sort?: SortOption
}

export async function getRecommendationPool(
  params: PoolParams = {},
): Promise<Anime[]> {
  const {
    genres = [],
    format,
    status,
    minScore,
    limit = 40,
    sort = 'SCORE_DESC',
  } = params

  const safeScore = clampScore(minScore)
  const genreList = genres
    .slice(0, 4)
    .map((genre) => JSON.stringify(genre))
    .join(', ')

  const args = [
    'type: ANIME',
    'isAdult: false',
    genreList ? `genre_in: [${genreList}]` : '',
    format ? `format_in: [${format}]` : '',
    status ? `status: ${status}` : '',
    safeScore ? `averageScore_greater: ${safeScore}` : '',
    `sort: ${sort}`,
  ]
    .filter(Boolean)
    .join(', ')

  try {
    const data = await gql<{ Page: { media: Anime[] } }>(
      `query {
        Page(perPage: ${Math.min(50, Math.max(10, limit))}) {
          media(${args}) {
            ${MEDIA_FIELDS}
          }
        }
      }`,
    )

    return data.Page.media.filter((media) => media.coverImage.extraLarge)
  } catch {
    const genreSet = new Set(genres)

    return snapshotPool().filter((media) => {
      if (
        genreSet.size &&
        !media.genres.some((genre) => genreSet.has(genre))
      ) {
        return false
      }

      if (safeScore && (media.averageScore ?? 0) < safeScore) return false
      if (format && media.format !== format) return false
      if (status && media.status !== status) return false

      return true
    })
  }
}

/* ------------------------------------------------------------------ */
/* Snapshot helpers                                                     */
/* ------------------------------------------------------------------ */

export function fallbackList(kind: SnapshotKey): Anime[] {
  return snap[kind] ?? []
}

export function snapshotPool(): Anime[] {
  const seen = new Set<number>()

  return Object.values(snap)
    .flat()
    .filter((m) => {
      if (!m || seen.has(m.id)) return false
      seen.add(m.id)
      return Boolean(m.coverImage?.extraLarge)
    })
}

export function getEditorsPick(): Anime {
  return snap.featured[0]
}
