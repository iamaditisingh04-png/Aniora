import { motion } from 'framer-motion'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { GENRE_FALLBACK } from '../lib/anilist'
import { cn } from '../lib/cn'
import {
  APPETITES,
  FORMAT_CHOICES,
  THEMES,
  usePreferences,
  type ProfileVisibility,
} from '../lib/preferences'
import { usePageTitle } from '../lib/usePageTitle'
import { useOnboarding } from '../onboarding/OnboardingContext'
import { ButtonLink } from '../components/ui/Button'
import { Check, Gear, RotateCcw, Sparkle } from '../components/ui/Icons'

function Panel({
  index,
  title,
  description,
  children,
}: {
  index: string
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <section className="rounded-[5px] border border-white/[0.08] bg-charcoal/30 p-5 md:p-6">
      <div className="flex items-baseline gap-3">
        <span className="font-mono text-[9px] tracking-[0.24em] text-lav-dim/60">{index}</span>
        <h2 className="font-display text-[15px] font-semibold tracking-[-0.01em] text-bone">{title}</h2>
      </div>
      <p className="mt-1.5 max-w-md text-[10.5px] leading-relaxed text-bone/35">{description}</p>
      <div className="mt-5">{children}</div>
    </section>
  )
}

function Toggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string
  description: string
  checked: boolean
  onChange: (next: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="group flex w-full items-start justify-between gap-5 border-b border-white/[0.06] py-3.5 text-left last:border-0 last:pb-0"
    >
      <span className="min-w-0">
        <span className="block text-[11.5px] text-bone/75">{label}</span>
        <span className="mt-0.5 block text-[10px] leading-relaxed text-bone/35">{description}</span>
      </span>
      <span
        className={cn(
          'relative mt-0.5 h-5 w-9 shrink-0 rounded-full border transition-colors duration-300',
          checked ? 'border-lav/50 bg-lav/25' : 'border-white/12 bg-white/[0.04]',
        )}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 500, damping: 32 }}
          className={cn(
            'absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full',
            checked ? 'right-0.5 bg-lav' : 'left-0.5 bg-bone/40',
          )}
        />
      </span>
    </button>
  )
}

const VISIBILITY: { key: ProfileVisibility; label: string; line: string }[] = [
  { key: 'private', label: 'Private', line: 'A local shelf. Nothing is shared, no account needed.' },
  { key: 'public', label: 'Public', line: 'Marks the profile as shareable — the data still lives here.' },
]

export default function Settings() {
  usePageTitle('Personalization settings', { noindex: true })
  const { prefs, update, toggleGenre, toggleFormat, reset } = usePreferences()
  const { startTour } = useOnboarding()
  const [flash, setFlash] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const firstRun = useRef(true)

  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false
      return
    }
    setFlash(true)
    const timer = window.setTimeout(() => setFlash(false), 1800)
    return () => window.clearTimeout(timer)
  }, [prefs])

  const genreOptions = [...new Set([...GENRE_FALLBACK, ...prefs.genres])]

  return (
    <div className="pt-[104px]">
      <header className="relative overflow-hidden pb-8 pt-10 md:pt-14">
        <div className="pointer-events-none absolute -left-20 top-0 h-[300px] w-[460px] rounded-full bg-purple/12 blur-[110px]" />
        <div className="shell relative flex flex-col gap-7 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="eyebrow mb-5">Personalization · settings</p>
            <h1 className="max-w-3xl font-display text-[clamp(2rem,5.2vw,4.2rem)] font-extrabold uppercase leading-[0.94] tracking-[-0.04em] text-bone">
              Tune the
              <br />
              <span className="font-serif font-normal normal-case italic text-lav">reading</span>
            </h1>
            <p className="mt-5 max-w-lg text-sm leading-relaxed text-bone/45">
              These choices feed the recommendation engine, the personalized rows on the homepage
              and the way MoodMatch scores a night. They live on this device.
            </p>
          </div>

          <div className="flex flex-col items-start gap-3 md:items-end">
            <motion.span
              animate={flash ? { opacity: 1, y: 0 } : { opacity: 0.65, y: 0 }}
              className="flex items-center gap-2 text-[9px] uppercase tracking-[0.18em] text-bone/40"
              aria-live="polite"
            >
              {flash ? (
                <>
                  <Check size={11} className="text-lav" /> Saved on this device
                </>
              ) : (
                <>
                  <Gear size={11} /> Preferences persist automatically
                </>
              )}
            </motion.span>
            <ButtonLink to="/mood" size="sm" variant="outline" icon={<Sparkle size={12} />}>
              Try MoodMatch
            </ButtonLink>
          </div>
        </div>
      </header>

      <div className="shell pb-24">
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel
            index="01"
            title="Preferred genres"
            description="Every selected genre lifts matching titles in recommendations. Leave all off to let your library speak instead."
          >
            <div className="flex flex-wrap gap-1.5">
              {genreOptions.map((genre) => {
                const active = prefs.genres.includes(genre)
                return (
                  <button
                    key={genre}
                    type="button"
                    onClick={() => toggleGenre(genre)}
                    aria-pressed={active}
                    className={cn(
                      'rounded-full border px-3 py-1.5 text-[9px] uppercase tracking-[0.12em] transition',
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
            <p className="mt-4 text-[9px] uppercase tracking-[0.16em] text-bone/25">
              {prefs.genres.length ? `${prefs.genres.length} selected` : 'No genre bias'}
            </p>
          </Panel>

          <Panel
            index="02"
            title="Preferred formats"
            description="Narrow recommendations to the shapes you actually watch. An empty selection allows every format."
          >
            <div className="flex flex-wrap gap-1.5">
              {FORMAT_CHOICES.map((format) => {
                const active = prefs.formats.includes(format.key)
                return (
                  <button
                    key={format.key}
                    type="button"
                    onClick={() => toggleFormat(format.key)}
                    aria-pressed={active}
                    className={cn(
                      'rounded-full border px-3 py-1.5 text-[9px] uppercase tracking-[0.12em] transition',
                      active
                        ? 'border-lav/50 bg-lav/12 text-lav'
                        : 'border-white/10 text-bone/40 hover:border-white/25 hover:text-bone/70',
                    )}
                  >
                    {format.label}
                  </button>
                )
              })}
            </div>

            <div className="mt-6">
              <div className="flex items-baseline justify-between">
                <span className="text-[8.5px] uppercase tracking-[0.2em] text-bone/35">
                  Minimum rating
                </span>
                <span className="font-display text-[13px] text-bone/75">
                  {prefs.minScore ? `${(prefs.minScore / 10).toFixed(1)}+` : 'Any'}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={90}
                step={5}
                value={prefs.minScore}
                onChange={(event) => update({ minScore: Number(event.target.value) })}
                aria-label="Minimum average score for recommendations"
                className="mt-3 h-1 w-full cursor-pointer appearance-none rounded-full bg-white/15"
                style={{ accentColor: '#CBB9E8' }}
              />
            </div>

            <div className="mt-5">
              <Toggle
                label="Include currently airing"
                description="Allow unfinished seasons into the shortlist."
                checked={prefs.includeAiring}
                onChange={(next) => update({ includeAiring: next })}
              />
            </div>
          </Panel>

          <Panel
            index="03"
            title="Recommendation style"
            description="How far the engine should wander from the consensus. It always explains itself on every match."
          >
            <div className="grid gap-2 sm:grid-cols-3">
              {APPETITES.map((appetite) => {
                const active = prefs.appetite === appetite.key
                return (
                  <button
                    key={appetite.key}
                    type="button"
                    onClick={() => update({ appetite: appetite.key })}
                    aria-pressed={active}
                    className={cn(
                      'rounded-[4px] border p-3 text-left transition',
                      active
                        ? 'border-lav/50 bg-lav/[0.06]'
                        : 'border-white/[0.08] hover:border-white/20',
                    )}
                  >
                    <span className="flex items-center justify-between">
                      <span className="text-[10px] uppercase tracking-[0.12em] text-bone/75">
                        {appetite.label}
                      </span>
                      {active && <Check size={11} className="text-lav" />}
                    </span>
                    <span className="mt-1.5 block text-[9px] leading-relaxed text-bone/35">
                      {appetite.line}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="mt-5 border-t border-white/[0.07] pt-1">
              <Toggle
                label="Respect dropped genres"
                description="Genres you walked away from count against a title. Favorites and high scores count for it."
                checked={prefs.avoidDropped}
                onChange={(next) => update({ avoidDropped: next })}
              />
              <Toggle
                label="Hide mature titles"
                description="Keeps adult-flagged entries out of every list and recommendation."
                checked={prefs.hideMature}
                onChange={(next) => update({ hideMature: next })}
              />
            </div>
          </Panel>

          <div className="space-y-4">
            <Panel
              index="04"
              title="Profile visibility"
              description="ANIORA stores everything locally. This only marks how the profile is presented to you."
            >
              <div className="flex flex-col gap-2">
                {VISIBILITY.map((option) => {
                  const active = prefs.profileVisibility === option.key
                  return (
                    <button
                      key={option.key}
                      type="button"
                      onClick={() => update({ profileVisibility: option.key })}
                      aria-pressed={active}
                      className={cn(
                        'flex items-start gap-3 rounded-[4px] border p-3 text-left transition',
                        active
                          ? 'border-lav/50 bg-lav/[0.06]'
                          : 'border-white/[0.08] hover:border-white/20',
                      )}
                    >
                      <span
                        className={cn(
                          'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
                          active ? 'border-lav bg-lav text-ink' : 'border-white/20 text-transparent',
                        )}
                      >
                        <Check size={9} />
                      </span>
                      <span>
                        <span className="block text-[11px] uppercase tracking-[0.12em] text-bone/75">
                          {option.label}
                        </span>
                        <span className="mt-1 block text-[9.5px] leading-relaxed text-bone/35">
                          {option.line}
                        </span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </Panel>

            <Panel
              index="05"
              title="Ambience"
              description="A theme shifts the atmospheric wash behind the interface — typography and layout stay untouched."
            >
              <div className="grid grid-cols-3 gap-2">
                {THEMES.map((theme) => {
                  const active = prefs.theme === theme.key
                  return (
                    <button
                      key={theme.key}
                      type="button"
                      onClick={() => update({ theme: theme.key })}
                      aria-pressed={active}
                      className={cn(
                        'group overflow-hidden rounded-[4px] border text-left transition',
                        active ? 'border-lav/50' : 'border-white/[0.08] hover:border-white/20',
                      )}
                    >
                      <span
                        className="block h-12 w-full"
                        style={{
                          background: `radial-gradient(120% 110% at 70% -10%, ${theme.wash}, #0A0810 68%)`,
                        }}
                      />
                      <span className="flex items-center justify-between px-2.5 py-2">
                        <span className="text-[9px] uppercase tracking-[0.14em] text-bone/60">
                          {theme.label}
                        </span>
                        {active && <Check size={10} className="text-lav" />}
                      </span>
                    </button>
                  )
                })}
              </div>
              <p className="mt-3 text-[9px] leading-relaxed text-bone/25">
                {THEMES.find((theme) => theme.key === prefs.theme)?.line}
              </p>
            </Panel>
          </div>
        </div>

        <div className="mt-4">
          <Panel
            index="06"
            title="App tour"
            description="Eight short stops through the homepage, discovery, records, library, progress, MoodMatch and your profile. Replaying never changes your saved preferences."
          >
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => startTour({ replay: true })}
                className="inline-flex h-9 items-center gap-2 rounded-full border border-lav/35 bg-lav/[0.07] px-4 text-[9px] uppercase tracking-[0.16em] text-lav transition hover:border-lav/60 hover:text-bone"
              >
                <Sparkle size={11} /> Replay app tour
              </button>
              <p className="text-[9px] uppercase tracking-[0.14em] text-bone/25">
                Roughly 90 seconds · Esc leaves at any point
              </p>
            </div>
          </Panel>
        </div>

        <div className="mt-10 flex flex-col gap-4 border-t border-white/[0.07] pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-lg text-[9px] uppercase leading-relaxed tracking-[0.18em] text-bone/25">
            Recommendations run locally on the catalogue&rsquo;s metadata — no paid AI key, no
            external inference service.
          </p>
          {confirmReset ? (
            <div className="flex items-center gap-3">
              <span className="text-[9px] uppercase tracking-[0.16em] text-bone/50">Reset everything?</span>
              <button
                type="button"
                onClick={() => {
                  reset()
                  setConfirmReset(false)
                }}
                className="rounded-full border border-red-400/30 px-4 py-1.5 text-[9px] uppercase tracking-[0.16em] text-red-300/80 transition hover:bg-red-400/10"
              >
                Yes, reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="text-[9px] uppercase tracking-[0.16em] text-bone/40 transition hover:text-bone"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="flex items-center gap-2 text-[9px] uppercase tracking-[0.16em] text-bone/25 transition hover:text-bone/60"
            >
              <RotateCcw size={11} /> Reset preferences
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
