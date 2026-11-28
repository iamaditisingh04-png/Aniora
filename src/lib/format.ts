import type { Anime, MediaTitle } from './types'

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&quot;': '"',
  '&#039;': "'",
  '&apos;': "'",
  '&lt;': '<',
  '&gt;': '>',
  '&mdash;': '—',
  '&ndash;': '–',
  '&hellip;': '…',
  '&nbsp;': ' ',
}

export function plainText(html: string | null | undefined): string {
  if (!html) return ''
  return html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/p>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z#0-9]+;/gi, (m) => ENTITIES[m] ?? m)
    .replace(/\s+/g, ' ')
    .replace(/\s*\(Source:[^)]*\)\s*$/i, '')
    .trim()
}

export function titleOf(
  anime: { title: MediaTitle },
  prefer: 'english' | 'romaji' = 'english',
): string {
  const { english, romaji } = anime.title
  if (prefer === 'english') return english || romaji || ''
  return romaji || english || ''
}

export function nativeTitle(anime: { title: MediaTitle }): string | null {
  const native = anime.title.native
  if (!native) return null
  return native
}

export function scoreOf(anime: { averageScore?: number | null }): string | null {
  if (!anime.averageScore) return null
  return (anime.averageScore / 10).toFixed(1)
}

export function yearOf(anime: { seasonYear?: number | null }): string | null {
  return anime.seasonYear ? String(anime.seasonYear) : null
}

const FORMAT_LABELS: Record<string, string> = {
  TV: 'TV Series',
  TV_SHORT: 'TV Short',
  MOVIE: 'Film',
  SPECIAL: 'Special',
  OVA: 'OVA',
  ONA: 'ONA',
  MUSIC: 'Music',
}

export function formatLabel(format: string | null | undefined): string | null {
  if (!format) return null
  return FORMAT_LABELS[format] ?? format.replace(/_/g, ' ').toLowerCase()
}

export function statusLabel(status: string | null | undefined): string | null {
  if (!status) return null
  if (status === 'RELEASING') return 'Airing'
  if (status === 'FINISHED') return 'Complete'
  if (status === 'NOT_YET_RELEASED') return 'Upcoming'
  if (status === 'CANCELLED') return 'Cancelled'
  return status
}

export function episodeTotal(anime: {
  episodes?: number | null
  nextAiringEpisode?: { episode: number } | null
}): number | null {
  if (anime.episodes) return anime.episodes
  if (anime.nextAiringEpisode) return Math.max(0, anime.nextAiringEpisode.episode - 1)
  return null
}

export function runtimeLabel(anime: { episodes?: number | null; duration?: number | null }): string | null {
  const total = episodeTotal(anime)
  if (anime.duration && total) return `${total} × ${anime.duration} min`
  if (anime.duration) return `${anime.duration} min`
  if (total) return `${total} eps`
  return null
}

export function popularityLabel(value: number | null | undefined): string | null {
  if (!value) return null
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`
  if (value >= 1_000) return `${Math.round(value / 1_000)}K`
  return String(value)
}

export function countdown(seconds: number | null | undefined): string | null {
  if (!seconds || seconds <= 0) return null
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  if (days > 0) return `${days}d ${hours}h`
  const minutes = Math.floor((seconds % 3600) / 60)
  return `${hours}h ${minutes}m`
}

export function timeAgo(timestamp: number): string {
  const diff = Date.now() - timestamp
  const minutes = Math.floor(diff / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function hoursFromEntries(
  entries: { progress: number; duration: number | null }[],
): number {
  const minutes = entries.reduce((sum, e) => sum + e.progress * (e.duration ?? 24), 0)
  return Math.round(minutes / 60)
}

export function hueFromString(value: string): number {
  let hash = 0
  for (let i = 0; i < value.length; i += 1) hash = value.charCodeAt(i) + ((hash << 5) - hash)
  return Math.abs(hash) % 360
}

export function isAnime(value: Anime | null | undefined): value is Anime {
  return Boolean(value && value.id)
}
