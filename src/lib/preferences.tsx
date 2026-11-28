import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { MoodKey } from './types'

const PREFS_KEY = 'aniora.prefs.v1'

export type ThemeKey = 'noir' | 'plum' | 'ember'
export type Appetite = 'safe' | 'balanced' | 'adventurous'
export type ProfileVisibility = 'public' | 'private'

export interface Preferences {
  /** Genres the reader wants more of. */
  genres: string[]
  /** Formats to allow in recommendations; empty means every format. */
  formats: string[]
  /** Minimum AniList average score (0-100). */
  minScore: number
  includeAiring: boolean
  hideMature: boolean
  /** Treat dropped genres as a negative signal. */
  avoidDropped: boolean
  appetite: Appetite
  profileVisibility: ProfileVisibility
  theme: ThemeKey
  /** Last MoodMatch selection, used by "Based on your mood". */
  moods: MoodKey[]
}

export const DEFAULT_PREFERENCES: Preferences = {
  genres: [],
  formats: [],
  minScore: 0,
  includeAiring: true,
  hideMature: true,
  avoidDropped: true,
  appetite: 'balanced',
  profileVisibility: 'private',
  theme: 'noir',
  moods: [],
}

export const THEMES: { key: ThemeKey; label: string; line: string; wash: string }[] = [
  {
    key: 'noir',
    label: 'Noir',
    line: 'The original ink-and-violet atmosphere.',
    wash: 'rgba(107,74,143,0.16)',
  },
  {
    key: 'plum',
    label: 'Plum',
    line: 'A deeper violet, closer to the screen.',
    wash: 'rgba(126,74,160,0.26)',
  },
  {
    key: 'ember',
    label: 'Ember',
    line: 'A warm amber wash for late nights.',
    wash: 'rgba(160,104,64,0.2)',
  },
]

export const FORMAT_CHOICES = [
  { key: 'TV', label: 'Series' },
  { key: 'MOVIE', label: 'Films' },
  { key: 'OVA', label: 'OVA' },
  { key: 'ONA', label: 'ONA' },
  { key: 'SPECIAL', label: 'Specials' },
]

export const APPETITES: { key: Appetite; label: string; line: string }[] = [
  { key: 'safe', label: 'Comfort zone', line: 'Proven, popular, hard to get wrong.' },
  { key: 'balanced', label: 'Balanced', line: 'A mix of consensus and discovery.' },
  { key: 'adventurous', label: 'Adventurous', line: 'Quieter titles with something to prove.' },
]

export interface PreferencesContextValue {
  prefs: Preferences
  update: (patch: Partial<Preferences>) => void
  toggleGenre: (genre: string) => void
  toggleFormat: (format: string) => void
  reset: () => void
  /** Replace state with preferences hydrated from the account database. */
  applyRemote: (remote: Partial<Preferences>) => void
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null)

function normalize(raw: Partial<Preferences> | null): Preferences {
  if (!raw) return DEFAULT_PREFERENCES
  return {
    ...DEFAULT_PREFERENCES,
    ...raw,
    genres: Array.isArray(raw.genres) ? raw.genres : [],
    formats: Array.isArray(raw.formats) ? raw.formats : [],
    moods: Array.isArray(raw.moods) ? raw.moods : [],
    minScore: Number.isFinite(raw.minScore) ? Math.min(90, Math.max(0, raw.minScore as number)) : 0,
  }
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Preferences>(() => {
    try {
      const stored = localStorage.getItem(PREFS_KEY)
      return normalize(stored ? (JSON.parse(stored) as Partial<Preferences>) : null)
    } catch {
      return DEFAULT_PREFERENCES
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
    } catch {
      /* in-memory only */
    }
  }, [prefs])

  useEffect(() => {
    document.documentElement.dataset.ambience = prefs.theme
  }, [prefs.theme])

  const update = useCallback((patch: Partial<Preferences>) => {
    setPrefs((prev) => normalize({ ...prev, ...patch }))
  }, [])

  const toggleGenre = useCallback((genre: string) => {
    setPrefs((prev) => ({
      ...prev,
      genres: prev.genres.includes(genre)
        ? prev.genres.filter((item) => item !== genre)
        : [...prev.genres, genre],
    }))
  }, [])

  const toggleFormat = useCallback((format: string) => {
    setPrefs((prev) => ({
      ...prev,
      formats: prev.formats.includes(format)
        ? prev.formats.filter((item) => item !== format)
        : [...prev.formats, format],
    }))
  }, [])

  const reset = useCallback(() => setPrefs(DEFAULT_PREFERENCES), [])
  const applyRemote = useCallback((remote: Partial<Preferences>) => {
    setPrefs(normalize(remote))
  }, [])

  const value = useMemo<PreferencesContextValue>(
    () => ({ prefs, update, toggleGenre, toggleFormat, reset, applyRemote }),
    [prefs, update, toggleGenre, toggleFormat, reset, applyRemote],
  )

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext)
  if (!ctx) throw new Error('usePreferences must be used inside PreferencesProvider')
  return ctx
}
