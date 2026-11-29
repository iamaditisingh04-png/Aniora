
export interface MediaTitle {
  romaji: string
  english: string | null
  native: string | null
}

export interface AnimeCharacter {
  id: number
  name: {
    full: string
    native: string | null
  }
  image: {
    large: string | null
    medium: string | null
  }
  description: string | null
}

export interface CharacterEdge {
  id: number
  role: string
  node: AnimeCharacter
}

export interface CharacterConnection {
  edges: CharacterEdge[]
}

export interface MediaCover {
  extraLarge: string | null
  large: string | null
  color: string | null
}

export interface Trailer {
  id: string | null
  site: string | null
  thumbnail: string | null
}

export interface Anime {
  id: number
  title: MediaTitle
  description: string | null
  coverImage: MediaCover
  bannerImage: string | null
  averageScore: number | null
  meanScore: number | null
  popularity: number | null
  favourites: number | null
  episodes: number | null
  duration: number | null
  status: string | null
  format: string | null
  season: string | null
  seasonYear: number | null
  genres: string[]
  isAdult: boolean
  trailer: Trailer | null
  studios: { nodes: { name: string }[] } | null
  nextAiringEpisode: {
    episode: number
    timeUntilAiring: number
  } | null
}

export interface RelatedNode {
  id: number
  title: MediaTitle
  coverImage: MediaCover
  averageScore: number | null
  format: string | null
  seasonYear: number | null
  episodes: number | null
  bannerImage?: string | null
}

export interface RelationEdge {
  relationType: string
  node: RelatedNode
}

export interface RecommendationNode {
  mediaRecommendation: RelatedNode | null
}

export interface AnimeDetail extends Anime {
  relations: { edges: RelationEdge[] } | null
  recommendations: { nodes: RecommendationNode[] } | null
  streamingEpisodes: {
    title: string
    thumbnail: string
    url: string
    site: string
  }[] | null
  characters: CharacterConnection | null
}

export interface PageInfo {
  total: number
  currentPage: number
  lastPage: number
  hasNextPage: boolean
}

export interface MediaPage {
  media: Anime[]
  pageInfo: PageInfo
}

export type LibraryStatus =
  | 'watching'
  | 'completed'
  | 'planned'
  | 'onhold'
  | 'dropped'

export interface LibraryEntry {
  id: number
  title: string
  cover: string
  banner: string | null
  color: string | null
  episodes: number | null
  duration: number | null
  progress: number
  status: LibraryStatus
  favorite: boolean
  rating: number | null
  genres: string[]
  year: number | null
  addedAt: number
  updatedAt: number
  /** When the episode count last moved, used for "last watched" ordering. */
  lastEpisodeAt: number | null
}

export interface Profile {
  name: string
  handle: string
  tagline: string
  since: number
  /** Index into the avatar gradient palette. */
  avatar?: number
}

export type MoodKey =
  | 'melancholy'
  | 'levity'
  | 'adrenaline'
  | 'awe'
  | 'mystery'
  | 'romance'
  | 'uplift'
  | 'cerebral'
  | 'wanderlust'

export interface Mood {
  key: MoodKey
  /** Short shelf name. */
  label: string
  /** First-person prompt shown on the mood card. */
  prompt: string
  line: string
  genres: string[]
  sort: 'SCORE_DESC' | 'POPULARITY_DESC' | 'TRENDING_DESC'
}
