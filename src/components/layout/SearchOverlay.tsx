import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { searchAnime } from '../../lib/anilist'
import { formatLabel } from '../../lib/format'
import type { Anime } from '../../lib/types'
import { useLockBodyScroll } from '../../lib/useLockBodyScroll'
import { ArrowRight, Close, Search, Sparkle } from '../ui/Icons'
import { SmartImage } from '../ui/SmartImage'

const RECENT_KEY = 'aniora.recentSearches'

export function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Anime[]>([])
  const [loading, setLoading] = useState(false)
  const [active, setActive] = useState(0)
  const [recent, setRecent] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as string[]
    } catch {
      return []
    }
  })
  const inputRef = useRef<HTMLInputElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)
  const navigate = useNavigate()

  useLockBodyScroll(open)

  useEffect(() => {
    if (!open) return
    previousFocus.current = document.activeElement as HTMLElement | null
    setQuery('')
    setResults([])
    setActive(0)
    const timer = setTimeout(() => inputRef.current?.focus(), 120)
    return () => {
      clearTimeout(timer)
      previousFocus.current?.focus?.()
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  useEffect(() => {
    const trimmed = query.trim()
    if (trimmed.length < 2) {
      setResults([])
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    const timer = setTimeout(() => {
      searchAnime({ q: trimmed, perPage: 7 })
        .then((page) => {
          if (cancelled) return
          setResults(page.media)
          setActive(0)
        })
        .catch(() => {
          if (!cancelled) setResults([])
        })
        .finally(() => {
          if (!cancelled) setLoading(false)
        })
    }, 380)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query])

  const remember = (term: string) => {
    const next = [term, ...recent.filter((r) => r.toLowerCase() !== term.toLowerCase())].slice(0, 5)
    setRecent(next)
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next))
    } catch {
      /* ignore */
    }
  }

  const goTo = (anime: Anime) => {
    remember(anime.title.english || anime.title.romaji)
    navigate(`/anime/${anime.id}`)
    onClose()
  }

  const submitAll = () => {
    const term = query.trim()
    if (!term) return
    remember(term)
    navigate(`/discover?q=${encodeURIComponent(term)}`)
    onClose()
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((i) => Math.min(results.length - 1, i + 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((i) => Math.max(0, i - 1))
    } else if (event.key === 'Enter') {
      if (results[active]) goTo(results[active])
      else submitAll()
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex flex-col bg-ink/94 backdrop-blur-2xl"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          role="dialog"
          aria-modal="true"
          aria-label="Search anime"
        >
          <div className="shell flex h-[84px] items-center justify-end">
            <button
              onClick={onClose}
              className="flex h-10 items-center gap-2 rounded-full border border-white/12 px-4 text-[10px] uppercase tracking-[0.2em] text-secondary transition hover:border-lav/40 hover:text-bone"
            >
              Close <Close size={14} />
            </button>
          </div>

          <div className="shell w-full">
            <motion.div
              initial={{ y: 18, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="mx-auto w-full max-w-3xl"
            >
              <p className="eyebrow mb-4 flex items-center gap-2">
                <Sparkle size={12} /> Live search · AniList
              </p>
              <div className="flex items-center gap-4 rounded-2xl border border-white/30 bg-[#0d0a13] px-5 py-4 shadow-[0_18px_60px_rgba(0,0,0,0.55)] transition hover:border-lav/45 focus-within:border-lav/75 focus-within:ring-2 focus-within:ring-lav/20">
                <Search size={24} className="shrink-0 text-lav" />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={onKeyDown}
                  placeholder="Search a title, a world, a feeling…"
                  aria-label="Search anime"
                  className="w-full bg-transparent font-serif text-[clamp(1.4rem,3.4vw,2.4rem)] italic text-bone placeholder:text-tertiary focus:outline-none"
                />
                {loading && (
                  <span className="h-4 w-4 shrink-0 animate-spin rounded-full border border-lav/30 border-t-lav" />
                )}
              </div>

              <div className="mt-6 min-h-[240px]" aria-live="polite" aria-busy={loading}>
                {query.trim().length < 2 && (
                  <div className="space-y-8">
                    {recent.length > 0 && (
                      <div>
                        <p className="eyebrow mb-3">Recent</p>
                        <div className="flex flex-wrap gap-2">
                          {recent.map((term) => (
                            <button
                              key={term}
                              onClick={() => setQuery(term)}
                              className="rounded-full border border-white/20 bg-white/[0.045] px-3.5 py-1.5 text-xs text-bone transition hover:border-lav/60 hover:bg-lav/[0.10] hover:text-white"
                            >
                              {term}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    <div>
                      <p className="eyebrow mb-3">Try</p>
                      <div className="flex flex-wrap gap-2">
                        {['Frieren', 'Cyberpunk', 'Jujutsu Kaisen', 'Vinland Saga', 'Romance'].map((term) => (
                          <button
                            key={term}
                            onClick={() => setQuery(term)}
                            className="rounded-full border border-white/20 bg-white/[0.045] px-3.5 py-1.5 text-xs text-bone transition hover:border-lav/60 hover:bg-lav/[0.10] hover:text-white"
                          >
                            {term}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {query.trim().length >= 2 && !loading && results.length === 0 && (
                  <p className="py-10 text-center text-sm text-tertiary">
                    Nothing reached the archive. Try a different spelling.
                  </p>
                )}

                <ul className="space-y-1">
                  {results.map((anime, index) => (
                    <li key={anime.id}>
                      <button
                        onMouseEnter={() => setActive(index)}
                        onClick={() => goTo(anime)}
                        className={`flex w-full items-center gap-4 rounded-sm px-2 py-2.5 text-left transition-colors ${
                          index === active ? 'bg-white/[0.06]' : 'hover:bg-white/[0.04]'
                        }`}
                      >
                        <SmartImage
                          src={anime.coverImage.extraLarge}
                          alt={anime.title.english || anime.title.romaji}
                          className="h-14 w-10 shrink-0 rounded-[2px]"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-bone">
                            {anime.title.english || anime.title.romaji}
                          </span>
                          <span className="mt-0.5 block text-[10px] uppercase tracking-[0.18em] text-label">
                            {[anime.seasonYear, formatLabel(anime.format), anime.averageScore ? `${(anime.averageScore / 10).toFixed(1)} ★` : null]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        </span>
                        <ArrowRight size={15} className="shrink-0 text-label" />
                      </button>
                    </li>
                  ))}
                </ul>

                {results.length > 0 && (
                  <button
                    onClick={submitAll}
                    className="mt-4 flex w-full items-center justify-between border-t border-white/[0.08] pt-4 text-[10px] uppercase tracking-[0.22em] text-lav-dim transition hover:text-bone"
                  >
                    All results for “{query.trim()}” <ArrowRight size={14} />
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
