import type { Mood, MoodKey } from './types'

/**
 * The MoodMatch vocabulary. Each mood is a small genre hypothesis used by the
 * recommendation engine — never a random shuffle.
 */
export const MOODS: Mood[] = [
  {
    key: 'melancholy',
    label: 'Emotional',
    prompt: 'I want something emotional.',
    line: 'Stories that ache in a beautiful way.',
    genres: ['Drama', 'Slice of Life', 'Psychological'],
    sort: 'SCORE_DESC',
  },
  {
    key: 'levity',
    label: 'Funny',
    prompt: 'I need something funny.',
    line: 'Comic timing as a survival skill.',
    genres: ['Comedy', 'Slice of Life'],
    sort: 'POPULARITY_DESC',
  },
  {
    key: 'adrenaline',
    label: 'Adrenaline rush',
    prompt: 'Give me an adrenaline rush.',
    line: 'Momentum, impact, no room to breathe.',
    genres: ['Action', 'Sports', 'Mecha'],
    sort: 'POPULARITY_DESC',
  },
  {
    key: 'awe',
    label: 'Beautiful story',
    prompt: 'I want a beautiful story.',
    line: 'Worlds built to make you feel small.',
    genres: ['Fantasy', 'Adventure', 'Sci-Fi'],
    sort: 'SCORE_DESC',
  },
  {
    key: 'mystery',
    label: 'Dark & mysterious',
    prompt: 'I want something dark and mysterious.',
    line: 'Something is always just out of frame.',
    genres: ['Mystery', 'Thriller', 'Supernatural'],
    sort: 'SCORE_DESC',
  },
  {
    key: 'romance',
    label: 'Romance',
    prompt: 'I want romance.',
    line: 'Near misses, held glances, slow burn.',
    genres: ['Romance', 'Drama'],
    sort: 'POPULARITY_DESC',
  },
  {
    key: 'uplift',
    label: 'Inspiring',
    prompt: 'I want an inspiring story.',
    line: 'The kind that makes tomorrow feel possible.',
    genres: ['Sports', 'Drama', 'Slice of Life'],
    sort: 'SCORE_DESC',
  },
  {
    key: 'cerebral',
    label: 'Mind-bending',
    prompt: 'I want something mind-bending.',
    line: 'Puzzles that keep unspooling after the credits.',
    genres: ['Psychological', 'Sci-Fi', 'Mystery'],
    sort: 'SCORE_DESC',
  },
  {
    key: 'wanderlust',
    label: 'Adventure',
    prompt: 'I want an adventure.',
    line: 'The horizon keeps asking you to follow.',
    genres: ['Adventure', 'Fantasy', 'Action'],
    sort: 'TRENDING_DESC',
  },
]

export function moodByKey(key: MoodKey | null | undefined): Mood | null {
  if (!key) return null
  return MOODS.find((mood) => mood.key === key) ?? null
}

export const MOOD_TONES: Record<MoodKey, { from: string; to: string }> = {
  melancholy: { from: 'rgba(74,63,110,0.55)', to: 'rgba(12,10,20,0.2)' },
  levity: { from: 'rgba(118,92,60,0.45)', to: 'rgba(12,10,20,0.2)' },
  adrenaline: { from: 'rgba(122,62,86,0.5)', to: 'rgba(12,10,20,0.2)' },
  awe: { from: 'rgba(83,72,140,0.55)', to: 'rgba(12,10,20,0.2)' },
  mystery: { from: 'rgba(46,58,96,0.55)', to: 'rgba(12,10,20,0.2)' },
  romance: { from: 'rgba(126,74,104,0.5)', to: 'rgba(12,10,20,0.2)' },
  uplift: { from: 'rgba(122,86,60,0.42)', to: 'rgba(12,10,20,0.2)' },
  cerebral: { from: 'rgba(58,84,112,0.5)', to: 'rgba(12,10,20,0.2)' },
  wanderlust: { from: 'rgba(70,104,110,0.45)', to: 'rgba(12,10,20,0.2)' },
}

/** Experience presets on step two — each maps to engine filters. */
export type ExperienceKey = 'sitting' | 'world' | 'weekly' | 'finished' | 'anything'

export interface Experience {
  key: ExperienceKey
  label: string
  line: string
  length: 'any' | 'short' | 'long'
  format: 'any' | 'series' | 'movie'
  status: 'any' | 'finished' | 'airing'
}

export const EXPERIENCES: Experience[] = [
  {
    key: 'sitting',
    label: 'A single sitting',
    line: 'One film, one short run — in and out before midnight.',
    length: 'short',
    format: 'any',
    status: 'any',
  },
  {
    key: 'world',
    label: 'A world to live in',
    line: 'Long, patient, built for weeks of evenings.',
    length: 'long',
    format: 'series',
    status: 'any',
  },
  {
    key: 'weekly',
    label: 'Week by week',
    line: 'Something currently airing, still becoming itself.',
    length: 'any',
    format: 'series',
    status: 'airing',
  },
  {
    key: 'finished',
    label: 'A finished story',
    line: 'Complete, no waiting for the next chapter.',
    length: 'any',
    format: 'any',
    status: 'finished',
  },
  {
    key: 'anything',
    label: 'Open to anything',
    line: 'Let the mood do the deciding.',
    length: 'any',
    format: 'any',
    status: 'any',
  },
]
