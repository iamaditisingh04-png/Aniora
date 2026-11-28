import type { AnimeSeed } from './library'
import { plainText } from './format'
import type { Anime, LibraryEntry, RelatedNode } from './types'

export interface CardModel {
  id: number
  title: string
  native: string | null
  cover: string
  /** Smaller CDN variant used only if the primary image fails. */
  backupCover: string | null
  banner: string | null
  synopsis: string
  score: number | null
  year: number | null
  format: string | null
  episodes: number | null
  genres: string[]
  seed: AnimeSeed
  progress?: { current: number; total: number | null; status: string }
}

type Input = Anime | RelatedNode | LibraryEntry

function isEntry(value: Input): value is LibraryEntry {
  return typeof (value as LibraryEntry).title === 'string'
}

export function toCard(value: Input): CardModel {
  if (isEntry(value)) {
    return {
      id: value.id,
      title: value.title,
      native: null,
      cover: value.cover,
      backupCover: null,
      banner: value.banner,
      synopsis: '',
      score: null,
      year: value.year,
      format: null,
      episodes: value.episodes,
      genres: value.genres,
      progress: { current: value.progress, total: value.episodes, status: value.status },
      seed: {
        id: value.id,
        title: { romaji: value.title, english: value.title, native: null },
        coverImage: { extraLarge: value.cover, large: value.cover, color: value.color },
        bannerImage: value.banner,
        episodes: value.episodes,
        duration: value.duration,
        genres: value.genres,
        seasonYear: value.year,
      },
    }
  }

  const anime = value as Anime & RelatedNode
  return {
    id: anime.id,
    title: anime.title.english || anime.title.romaji,
    native: anime.title.native ?? null,
    cover: anime.coverImage.extraLarge || anime.coverImage.large || '',
    backupCover: anime.coverImage.large ?? null,
    banner: anime.bannerImage ?? null,
    synopsis: plainText(anime.description ?? ''),
    score: anime.averageScore ?? null,
    year: anime.seasonYear ?? null,
    format: anime.format ?? null,
    episodes: anime.episodes ?? null,
    genres: 'genres' in anime && Array.isArray(anime.genres) ? anime.genres : [],
    seed: {
      id: anime.id,
      title: anime.title,
      coverImage: anime.coverImage,
      bannerImage: anime.bannerImage ?? null,
      episodes: anime.episodes ?? null,
      duration: (anime as Anime).duration ?? null,
      genres: 'genres' in anime && Array.isArray(anime.genres) ? anime.genres : [],
      seasonYear: anime.seasonYear ?? null,
    },
  }
}
