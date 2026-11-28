import { motion, useReducedMotion } from 'framer-motion'
import { useCallback, useMemo, useState } from 'react'
import { getRecommendationPool, snapshotPool } from '../lib/anilist'
import { cn } from '../lib/cn'
import { useLibrary } from '../lib/library'
import { EXPERIENCES, MOODS, MOOD_TONES, moodByKey, type Experience } from '../lib/moods'
import { usePreferences } from '../lib/preferences'
import { recommend, type Recommendation } from '../lib/recommend'
import type { Anime, MoodKey } from '../lib/types'
import { usePageTitle } from '../lib/usePageTitle'
import { MoodResultCard } from '../components/mood/MoodResultCard'
import { Button } from '../components/ui/Button'
import { ArrowLeft, ArrowRight, Check, Sparkle } from '../components/ui/Icons'
import { PosterSkeleton } from '../components/ui/Skeletons'

const STEPS = [
  { key: 'feeling', label: 'Feeling', line: 'How the evening sits' },
  { key: 'experience', label: 'Experience', line: 'The shape of the watch' },
  { key: 'refine', label: 'Fine-tune', line: 'Optional boundaries' },
  { key: 'matches', label: 'Matches', line: 'The shortlist' },
]

const GENRE_OPTIONS = [
  'Action',
  'Adventure',
  'Comedy',
  'Drama',
  'Fantasy',
  'Horror',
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

type FormatChoice = 'any' | 'series' | 'movie'
type LengthChoice = 'any' | 'short' | 'long'
type StatusChoice = 'any' | 'finished' | 'airing'

const FORMATS: { key: FormatChoice; label: string }[] = [
  { key: 'any', label: 'Any' },
  { key: 'series', label: 'Series' },
  { key: 'movie', label: 'Film' },
]

const LENGTHS: { key: LengthChoice; label: string }[] = [
  { key: 'any', label: 'Any' },
  { key: 'short', label: 'Short · ≤14' },
  { key: 'long', label: 'Long · 20+' },
]

const STATUSES: { key: StatusChoice; label: string }[] = [
  { key: 'any', label: 'Any' },
  { key: 'finished', label: 'Finished' },
  { key: 'airing', label: 'Airing' },
]

const EASE = [0.22, 1, 0.36, 1] as const

const merge = (items: Anime[]): Anime[] => {
  const seen = new Set<number>()
  return items.filter((item) => {
    if (!item || !item.coverImage?.extraLarge || seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
}

export default function Mood() {
  usePageTitle('MoodMatch')
  const reduce = useReducedMotion()
  const { entries } = useLibrary()
  const { prefs, update } = usePreferences()

  const [step, setStep] = useState(0)
  const [direction, setDirection] = useState(1)
  const [moods, setMoods] = useState<MoodKey[]>(() =>
    prefs.moods.filter((key) => MOODS.some((mood) => mood.key === key)),
  )
  const [surprise, setSurprise] = useState(false)
  const [experience, setExperience] = useState<Experience['key']>('anything')
  const [format, setFormat] = useState<FormatChoice>('any')
  const [length, setLength] = useState<LengthChoice>('any')
  const [status, setStatus] = useState<StatusChoice>('any')
  const [genres, setGenres] = useState<string[]>([])
  const [minRating, setMinRating] = useState(0)
  const [results, setResults] = useState<Recommendation[]>([])
  const [shownIds, setShownIds] = useState<number[]>([])
  const [generating, setGenerating] = useState(false)
  const [poolSource, setPoolSource] = useState<'live' | 'cached'>('cached')
  const [exhausted, setExhausted] = useState(false)

  const basePool = useMemo(() => snapshotPool(), [])
  const activeMoods = moods.map((key) => moodByKey(key)).filter((mood) => mood !== null)
  const ready = moods.length > 0 || surprise

  const go = (next: number) => {
    setDirection(next > step ? 1 : -1)
    setStep(next)
  }

  const toggleMood = (key: MoodKey) => {
    setMoods((prev) => (prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]))
  }

  const applyExperience = (item: Experience) => {
    setExperience(item.key)
    setLength(item.length)
    setFormat(item.format)
    setStatus(item.status)
  }

  const toggleGenre = (genre: string) => {
    setGenres((prev) => (prev.includes(genre) ? prev.filter((item) => item !== genre) : [...prev, genre]))
  }

  const runMatch = useCallback(
    async (append = false, relaxed = false) => {
      setGenerating(true)
      setExhausted(false)
      go(3)

      const moodGenres = moods.flatMap((key) => moodByKey(key)?.genres ?? [])
      const genreSeeds = [...new Set([...genres, ...moodGenres])]
      const effective = {
        format: relaxed ? ('any' as FormatChoice) : format,
        length: relaxed ? ('any' as LengthChoice) : length,
        status: relaxed ? ('any' as StatusChoice) : status,
        minScore: relaxed ? 0 : minRating * 10,
      }

      let pool = basePool
      let source: 'live' | 'cached' = 'cached'
      try {
        const live = await getRecommendationPool({
          genres: genreSeeds.slice(0, 4),
          minScore: effective.minScore || null,
          limit: 50,
        })
        if (live.length) {
          pool = merge([...live, ...basePool])
          source = 'live'
        }
      } catch {
        /* the cached catalogue still answers */
      }

      const exclusions = append ? shownIds : []
      let recs = recommend(pool, prefs, entries, {
        limit: 8,
        moods,
        surprise,
        genres,
        format: effective.format,
        length: effective.length,
        status: effective.status,
        minScore: effective.minScore,
        excludeIds: exclusions,
      })

      if (!recs.length && !relaxed) {
        recs = recommend(pool, prefs, entries, {
          limit: 8,
          moods,
          surprise,
          genres,
          excludeIds: exclusions,
        })
      }

      setPoolSource(source)
      setGenerating(false)
      setResults((prev) => (append ? [...prev, ...recs] : recs))
      setShownIds((prev) =>
        append ? [...new Set([...prev, ...recs.map((rec) => rec.anime.id)])] : recs.map((rec) => rec.anime.id),
      )
      if (moods.length) update({ moods })
      if (append && !recs.length) setExhausted(true)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [moods, surprise, genres, format, length, status, minRating, entries, prefs, shownIds, update, basePool],
  )

  const variants = reduce
    ? {
        enter: { opacity: 0 },
        center: { opacity: 1 },
        exit: { opacity: 0 },
      }
    : {
        enter: (dir: number) => ({ opacity: 0, x: dir > 0 ? 44 : -44 }),
        center: { opacity: 1, x: 0 },
        exit: (dir: number) => ({ opacity: 0, x: dir > 0 ? -44 : 44 }),
      }

  const scoreFilters = [
    activeMoods.length ? activeMoods.map((mood) => mood!.label).join(' + ') : surprise ? 'Surprise' : null,
    experience !== 'anything' ? EXPERIENCES.find((item) => item.key === experience)?.label : null,
    format !== 'any' ? FORMATS.find((item) => item.key === format)?.label : null,
    length !== 'any' ? LENGTHS.find((item) => item.key === length)?.label : null,
    status !== 'any' ? STATUSES.find((item) => item.key === status)?.label : null,
    minRating ? `${minRating}.0+ rating` : null,
    ...genres.slice(0, 2),
  ].filter(Boolean) as string[]

  return (
    <div className="pt-[104px]">
      <header
        data-tour="mood-intro"
        className="relative overflow-hidden pb-8 pt-10 md:pt-14"
      >
        <div className="pointer-events-none absolute left-1/2 top-0 h-[380px] w-[840px] -translate-x-1/2 rounded-full bg-purple/15 blur-[130px]" />
        <div className="shell relative">
          <motion.p
            initial={reduce ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="eyebrow mb-5"
          >
            MoodMatch · a reading of the evening
          </motion.p>
          <motion.h1
            initial={reduce ? false : { opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.05, ease: EASE }}
            className="max-w-4xl font-display text-[clamp(1.9rem,5.4vw,4.6rem)] font-extrabold uppercase leading-[0.94] tracking-[-0.04em] text-bone"
          >
            Tell us your mood.
            <br />
            <span className="font-serif font-normal normal-case italic text-lav">
              We&rsquo;ll find your next obsession.
            </span>
          </motion.h1>
          <motion.p
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.15 }}
            className="mt-6 max-w-xl text-sm leading-relaxed text-bone/45"
          >
            Four steps — feeling, shape, boundaries, shortlist. Every match is scored from real
            catalogue metadata and the titles already on your shelf, and every card tells you why
            it belongs.
          </motion.p>
        </div>
      </header>

      <div className="shell pb-24">
        <div className="mx-auto max-w-5xl">
          {/* step rail */}
          <div className="grid grid-cols-4 gap-2 border-y border-white/[0.07] py-4">
            {STEPS.map((item, index) => {
              const done = index < step
              const active = index === step
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => index < step && go(index)}
                  disabled={index > step}
                  aria-current={active ? 'step' : undefined}
                  className={cn(
                    'group relative flex flex-col items-start gap-1 text-left transition',
                    index > step && 'cursor-default opacity-40',
                  )}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className={cn(
                        'flex h-5 w-5 items-center justify-center rounded-full border font-mono text-[8px] tracking-[0.08em]',
                        active
                          ? 'border-lav/60 bg-lav/15 text-lav'
                          : done
                            ? 'border-lav/30 text-lav/60'
                            : 'border-white/12 text-bone/30',
                      )}
                    >
                      {done ? <Check size={9} /> : String(index + 1).padStart(2, '0')}
                    </span>
                    <span
                      className={cn(
                        'text-[8.5px] uppercase tracking-[0.18em]',
                        active ? 'text-bone/85' : 'text-bone/35',
                      )}
                    >
                      {item.label}
                    </span>
                  </span>
                  <span className="hidden text-[8.5px] text-bone/25 sm:block">{item.line}</span>
                  {active && (
                    <motion.span
                      layoutId="mood-step"
                      className="absolute -bottom-4 left-0 h-px w-full bg-gradient-to-r from-lav/70 to-transparent"
                      transition={{ type: 'spring', stiffness: 320, damping: 32 }}
                    />
                  )}
                </button>
              )
            })}
          </div>

          <motion.div
            key={step}
            custom={direction}
            variants={variants}
            initial="enter"
            animate="center"
            transition={{ duration: reduce ? 0.2 : 0.45, ease: EASE }}
            className="mt-7"
          >
              {/* ---------------- step 1: feeling ---------------- */}
              {step === 0 && (
                <div>
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <p className="eyebrow mb-2">Step one</p>
                      <h2 className="font-display text-[clamp(1.4rem,2.6vw,2rem)] font-semibold tracking-[-0.02em] text-bone">
                        How are you feeling tonight?
                      </h2>
                    </div>
                    <p className="max-w-xs text-[11px] leading-relaxed text-bone/35">
                      Choose as many as fit. The engine reads them together — genres, tone and the
                      titles you already finish.
                    </p>
                  </div>

                  <div className="mt-6 grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-5">
                    {MOODS.map((mood, index) => {
                      const selected = moods.includes(mood.key)
                      return (
                        <motion.button
                          key={mood.key}
                          type="button"
                          onClick={() => toggleMood(mood.key)}
                          whileHover={reduce ? undefined : { y: -3 }}
                          whileTap={{ scale: 0.985 }}
                          aria-pressed={selected}
                          className={cn(
                            'group relative flex min-h-[132px] flex-col justify-between overflow-hidden rounded-[4px] border p-3.5 text-left transition-colors duration-400',
                            selected
                              ? 'border-lav/60 shadow-[0_0_44px_-18px_rgba(203,185,232,0.55)]'
                              : 'border-white/[0.08] hover:border-white/25',
                          )}
                          style={{
                            background: `linear-gradient(155deg, ${MOOD_TONES[mood.key].from}, ${MOOD_TONES[mood.key].to})`,
                          }}
                        >
                          <span className="flex items-start justify-between gap-2">
                            <span className="font-mono text-[8px] tracking-[0.22em] text-bone/25">
                              {String(index + 1).padStart(2, '0')}
                            </span>
                            <span
                              className={cn(
                                'flex h-4 w-4 items-center justify-center rounded-full border transition',
                                selected ? 'border-lav bg-lav text-ink' : 'border-white/20 text-transparent',
                              )}
                            >
                              <Check size={9} />
                            </span>
                          </span>
                          <span className="mt-3 block">
                            <span className="block font-display text-[12.5px] font-semibold leading-tight text-bone/90">
                              {mood.prompt}
                            </span>
                            <span className="mt-1.5 block text-[9px] leading-snug text-bone/35">
                              {mood.line}
                            </span>
                          </span>
                        </motion.button>
                      )
                    })}

                    <motion.button
                      type="button"
                      onClick={() => setSurprise((value) => !value)}
                      whileHover={reduce ? undefined : { y: -3 }}
                      whileTap={{ scale: 0.985 }}
                      aria-pressed={surprise}
                      className={cn(
                        'group relative flex min-h-[132px] flex-col justify-between overflow-hidden rounded-[4px] border border-dashed p-3.5 text-left transition-colors duration-400',
                        surprise
                          ? 'border-ember/60 bg-ember/[0.08] shadow-[0_0_44px_-18px_rgba(224,170,132,0.5)]'
                          : 'border-white/15 hover:border-ember/40',
                      )}
                    >
                      <span className="flex items-start justify-between">
                        <Sparkle size={13} className={surprise ? 'text-ember' : 'text-bone/30'} />
                        <span
                          className={cn(
                            'flex h-4 w-4 items-center justify-center rounded-full border',
                            surprise ? 'border-ember bg-ember text-ink' : 'border-white/20 text-transparent',
                          )}
                        >
                          <Check size={9} />
                        </span>
                      </span>
                      <span className="mt-3 block">
                        <span className="block font-display text-[12.5px] font-semibold leading-tight text-bone/90">
                          Surprise me!
                        </span>
                        <span className="mt-1.5 block text-[9px] leading-snug text-bone/35">
                          No register — just the archive&rsquo;s least obvious corner.
                        </span>
                      </span>
                    </motion.button>
                  </div>

                  <div className="mt-7 flex items-center justify-between gap-4 border-t border-white/[0.07] pt-5">
                    <p className="text-[9px] uppercase tracking-[0.18em] text-bone/30">
                      {moods.length
                        ? `${moods.length} feeling${moods.length > 1 ? 's' : ''} selected`
                        : surprise
                          ? 'Surprise mode armed'
                          : 'Select at least one'}
                    </p>
                    <Button onClick={() => go(1)} disabled={!ready} icon={<ArrowRight size={13} />}>
                      Set the experience
                    </Button>
                  </div>
                </div>
              )}

              {/* ---------------- step 2: experience ---------------- */}
              {step === 1 && (
                <div>
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <p className="eyebrow mb-2">Step two</p>
                      <h2 className="font-display text-[clamp(1.4rem,2.6vw,2rem)] font-semibold tracking-[-0.02em] text-bone">
                        What kind of watch is this?
                      </h2>
                    </div>
                    <p className="max-w-xs text-[11px] leading-relaxed text-bone/35">
                      Not a genre — a shape. It narrows format, length and broadcast status before a
                      single title is scored.
                    </p>
                  </div>

                  <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
                    {EXPERIENCES.map((item, index) => {
                      const active = experience === item.key
                      return (
                        <motion.button
                          key={item.key}
                          type="button"
                          onClick={() => applyExperience(item)}
                          whileHover={reduce ? undefined : { y: -2 }}
                          whileTap={{ scale: 0.99 }}
                          aria-pressed={active}
                          className={cn(
                            'group relative flex items-start gap-3.5 rounded-[4px] border p-4 text-left transition-colors duration-400',
                            active
                              ? 'border-lav/55 bg-lav/[0.06]'
                              : 'border-white/[0.08] hover:border-white/25',
                          )}
                        >
                          <span
                            className={cn(
                              'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border font-mono text-[9px]',
                              active ? 'border-lav/60 text-lav' : 'border-white/12 text-bone/30',
                            )}
                          >
                            {active ? <Check size={11} /> : String(index + 1).padStart(2, '0')}
                          </span>
                          <span>
                            <span className="block font-display text-[13.5px] font-semibold text-bone/90">
                              {item.label}
                            </span>
                            <span className="mt-1 block text-[10.5px] leading-relaxed text-bone/40">
                              {item.line}
                            </span>
                            <span className="mt-2 flex flex-wrap gap-1">
                              {[
                                item.format !== 'any' ? (item.format === 'movie' ? 'Film' : 'Series') : null,
                                item.length !== 'any' ? (item.length === 'short' ? 'Short' : 'Long') : null,
                                item.status !== 'any'
                                  ? item.status === 'airing'
                                    ? 'Airing'
                                    : 'Finished'
                                  : null,
                              ]
                                .filter(Boolean)
                                .map((tag) => (
                                  <span
                                    key={tag}
                                    className="rounded-full border border-white/10 px-2 py-0.5 text-[7.5px] uppercase tracking-[0.14em] text-bone/40"
                                  >
                                    {tag}
                                  </span>
                                ))}
                            </span>
                          </span>
                        </motion.button>
                      )
                    })}
                  </div>

                  <div className="mt-7 flex items-center justify-between gap-4 border-t border-white/[0.07] pt-5">
                    <button
                      type="button"
                      onClick={() => go(0)}
                      className="flex items-center gap-2 text-[9.5px] uppercase tracking-[0.18em] text-bone/40 transition hover:text-bone"
                    >
                      <ArrowLeft size={12} /> Back
                    </button>
                    <Button onClick={() => go(2)} icon={<ArrowRight size={13} />}>
                      Fine-tune
                    </Button>
                  </div>
                </div>
              )}

              {/* ---------------- step 3: refine ---------------- */}
              {step === 2 && (
                <div>
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <p className="eyebrow mb-2">Step three</p>
                      <h2 className="font-display text-[clamp(1.4rem,2.6vw,2rem)] font-semibold tracking-[-0.02em] text-bone">
                        Set the boundaries <span className="font-serif italic text-lav">— or don&rsquo;t.</span>
                      </h2>
                    </div>
                    <p className="max-w-xs text-[11px] leading-relaxed text-bone/35">
                      Everything here is optional. These are filters on the catalogue, not votes on
                      your taste.
                    </p>
                  </div>

                  <div className="mt-6 grid gap-7 rounded-[5px] border border-white/[0.08] bg-charcoal/30 p-5 md:p-7">
                    <div className="grid gap-6 sm:grid-cols-3">
                      <ChoiceGroup label="Format" options={FORMATS} value={format} onChange={setFormat} />
                      <ChoiceGroup label="Length" options={LENGTHS} value={length} onChange={setLength} />
                      <ChoiceGroup label="Status" options={STATUSES} value={status} onChange={setStatus} />
                    </div>

                    <div>
                      <div className="flex items-baseline justify-between">
                        <p className="text-[8.5px] uppercase tracking-[0.24em] text-bone/35">Minimum rating</p>
                        <span className="font-display text-[13px] text-bone/75">
                          {minRating ? `${minRating}.0+` : 'Any'}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={9}
                        step={1}
                        value={minRating}
                        onChange={(event) => setMinRating(Number(event.target.value))}
                        aria-label="Minimum rating out of ten"
                        className="mt-3 h-1 w-full cursor-pointer appearance-none rounded-full bg-white/15"
                        style={{ accentColor: '#CBB9E8' }}
                      />
                      <div className="mt-2 flex justify-between text-[8px] uppercase tracking-[0.16em] text-bone/25">
                        <span>Any</span>
                        <span>9.0</span>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-baseline justify-between">
                        <p className="text-[8.5px] uppercase tracking-[0.24em] text-bone/35">
                          Lean into genres
                        </p>
                        {genres.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setGenres([])}
                            className="text-[8px] uppercase tracking-[0.16em] text-bone/30 transition hover:text-bone"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {GENRE_OPTIONS.map((genre) => {
                          const active = genres.includes(genre)
                          return (
                            <button
                              key={genre}
                              type="button"
                              onClick={() => toggleGenre(genre)}
                              aria-pressed={active}
                              className={cn(
                                'rounded-full border px-3 py-1.5 text-[9px] uppercase tracking-[0.14em] transition',
                                active
                                  ? 'border-lav/50 bg-lav/12 text-lav'
                                  : 'border-white/10 text-bone/40 hover:border-white/25 hover:text-bone/70',
                              )}
                            >
                              {genre}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.07] pt-5">
                    <button
                      type="button"
                      onClick={() => go(1)}
                      className="flex items-center gap-2 text-[9.5px] uppercase tracking-[0.18em] text-bone/40 transition hover:text-bone"
                    >
                      <ArrowLeft size={12} /> Back
                    </button>
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => runMatch(false, true)}
                        className="text-[9px] uppercase tracking-[0.16em] text-bone/30 transition hover:text-bone/70"
                      >
                        Skip preferences
                      </button>
                      <Button onClick={() => runMatch(false)} icon={<Sparkle size={13} />}>
                        Find my matches
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {/* ---------------- step 4: matches ---------------- */}
              {step === 3 && (
                <div>
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <p className="eyebrow mb-2">Step four</p>
                      <h2 className="font-display text-[clamp(1.4rem,2.6vw,2rem)] font-semibold tracking-[-0.02em] text-bone">
                        {generating ? (
                          <>
                            Reading the <span className="font-serif italic text-lav">catalogue…</span>
                          </>
                        ) : (
                          <>
                            Chosen for <span className="font-serif italic text-lav">this mood</span>
                          </>
                        )}
                      </h2>
                      {!generating && results.length > 0 && (
                        <p className="mt-2 text-[11px] text-bone/35">
                          {results.length} matches · scored from genres, ratings, status and your
                          library · {poolSource === 'live' ? 'live catalogue' : 'cached catalogue'}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => go(2)}
                        className="flex h-9 items-center gap-2 rounded-full border border-white/12 px-4 text-[9px] uppercase tracking-[0.16em] text-bone/55 transition hover:border-lav/40 hover:text-bone"
                      >
                        <ArrowLeft size={11} /> Adjust
                      </button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => runMatch(false)}
                        disabled={generating}
                        icon={<Sparkle size={12} />}
                      >
                        Fresh set
                      </Button>
                    </div>
                  </div>

                  {scoreFilters.length > 0 && !generating && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {scoreFilters.map((filter) => (
                        <span
                          key={filter}
                          className="rounded-full border border-lav/25 bg-lav/[0.06] px-2.5 py-1 text-[8px] uppercase tracking-[0.16em] text-lav/80"
                        >
                          {filter}
                        </span>
                      ))}
                    </div>
                  )}

                  {generating ? (
                    <div className="mt-7 grid gap-4 xl:grid-cols-2">
                      {Array.from({ length: 4 }).map((_, index) => (
                        <div
                          key={index}
                          className="grid gap-4 rounded-[5px] border border-white/[0.07] bg-charcoal/30 p-3 sm:grid-cols-[128px_minmax(0,1fr)]"
                        >
                          <PosterSkeleton className="aspect-[2/3]" />
                          <div className="space-y-3 py-2">
                            <div className="skeleton h-2.5 w-1/3 rounded-full" />
                            <div className="skeleton h-4 w-3/4 rounded-full" />
                            <div className="skeleton h-2 w-full rounded-full" />
                            <div className="skeleton h-2 w-11/12 rounded-full" />
                            <div className="skeleton h-2 w-2/3 rounded-full" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : results.length === 0 ? (
                    <div className="mt-7 rounded-[5px] border border-dashed border-white/12 px-6 py-16 text-center">
                      <Sparkle size={20} className="mx-auto text-lav/45" />
                      <p className="mt-4 font-serif text-xl italic text-bone/60">
                        Nothing cleared the filters.
                      </p>
                      <p className="mx-auto mt-2 max-w-sm text-[11px] leading-relaxed text-bone/35">
                        The catalogue may be thinner than the boundaries. Try a wider net, or change
                        the mood.
                      </p>
                      <div className="mt-6 flex flex-wrap justify-center gap-3">
                        <Button size="sm" onClick={() => runMatch(false, true)}>
                          Try a wider net
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => go(0)}>
                          Change the mood
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <motion.div
                        initial="hidden"
                        animate="show"
                        variants={{ hidden: {}, show: { transition: { staggerChildren: 0.07 } } }}
                        className="mt-7 grid gap-4 xl:grid-cols-2"
                      >
                        {results.map((rec, index) => (
                          <MoodResultCard key={rec.anime.id} rec={rec} index={index} />
                        ))}
                      </motion.div>

                      {exhausted && (
                        <p className="mt-5 text-center text-[10px] uppercase tracking-[0.18em] text-bone/30">
                          That&rsquo;s every match at this setting.
                        </p>
                      )}

                      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.07] pt-5">
                        <p className="max-w-md text-[9px] uppercase leading-relaxed tracking-[0.18em] text-bone/25">
                          Scored locally · no AI key required · library titles excluded
                        </p>
                        <Button
                          variant="subtle"
                          size="sm"
                          onClick={() => runMatch(true)}
                          disabled={generating}
                          icon={<ArrowRight size={12} />}
                        >
                          More matches
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              )}
          </motion.div>
        </div>
      </div>
    </div>
  )
}

function ChoiceGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { key: T; label: string }[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div>
      <p className="text-[8.5px] uppercase tracking-[0.24em] text-bone/35">{label}</p>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {options.map((option) => {
          const active = option.key === value
          return (
            <button
              key={option.key}
              type="button"
              onClick={() => onChange(option.key)}
              aria-pressed={active}
              className={cn(
                'rounded-full border px-3 py-1.5 text-[9px] uppercase tracking-[0.12em] transition',
                active
                  ? 'border-lav/50 bg-lav/12 text-lav'
                  : 'border-white/10 text-bone/40 hover:border-white/25 hover:text-bone/70',
              )}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
