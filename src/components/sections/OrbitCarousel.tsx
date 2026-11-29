import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { cn } from '../../lib/cn'
import { plainText, formatLabel, scoreOf, episodeTotal } from '../../lib/format'
import { useLibrary } from '../../lib/library'
import type { Anime } from '../../lib/types'
import { ButtonLink } from '../ui/Button'
import { ArrowLeft, ArrowRight, Play, Star } from '../ui/Icons'
import { SaveButton } from '../ui/SaveButton'
import { SmartImage } from '../ui/SmartImage'
import { TrailerModal } from '../ui/TrailerModal'
import { SectionHeading } from '../ui/SectionHeading'

const EASE = [0.22, 1, 0.36, 1] as const

export function OrbitCarousel({ items }: { items: Anime[] }) {
  const list = items.slice(0, 10)
  const reduce = useReducedMotion()
  const [index, setIndex] = useState(0)
  const [spin, setSpin] = useState(0)
  const [width, setWidth] = useState(900)
  const [trailerOpen, setTrailerOpen] = useState(false)
  const stageRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const pointerStart = useRef<number | null>(null)
  const { isSaved } = useLibrary()

  const count = list.length
  const angle = count > 0 ? 360 / count : 36

  const posterW = Math.round(Math.min(238, Math.max(136, width * 0.235)))
  const posterH = Math.round(posterW * 1.5)
  const radius = Math.round(posterW * 1.86)
  const stageHeight = Math.max(380, Math.round(posterH * 1.46))

  useEffect(() => {
    const node = stageRef.current
    if (!node) return
    const observer = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width
      if (w) setWidth(w)
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const goTo = (next: number) => {
    if (!count) return
    const wrapped = ((next % count) + count) % count
    const current = Math.round(-spin / angle)
    let delta = wrapped - current
    while (delta > count / 2) delta -= count
    while (delta < -count / 2) delta += count
    setSpin((s) => s - delta * angle)
    setIndex(wrapped)
  }

  const active = list[index]

  const distanceOf = (i: number) => {
    let d = i - index
    while (d > count / 2) d -= count
    while (d < -count / 2) d += count
    return d
  }

  if (!active) return null

  return (
    <section id="orbit" className="relative overflow-hidden py-20 md:py-28">
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[560px] w-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-purple/10 blur-[140px]" />
      <div className="pointer-events-none absolute inset-x-0 top-1/2 -z-0 flex -translate-y-1/2 justify-center">
        <span className="select-none font-display text-[26vw] font-extrabold uppercase leading-none tracking-[-0.06em] text-white/[0.018]">
          Orbit
        </span>
      </div>

      <div className="shell relative">
        <SectionHeading
          index="02"
          eyebrow="The signature orbit"
          title={
            <>
              Choose your <span className="font-serif italic text-lav">world</span>
            </>
          }
          description="A cylinder of covers, turning on a single axis. Drag, swipe or click a poster to bring it into focus."
          action={{ label: 'All genres', to: '/discover' }}
        />

        <div className="mt-10 grid items-center gap-10 lg:mt-14 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]">
          {/* ---------- stage ---------- */}
          <div className="relative">
            <div
              ref={stageRef}
              className="relative w-full select-none [touch-action:pan-y]"
              style={{ height: stageHeight, perspective: 1600, perspectiveOrigin: '50% 45%' }}
              onPointerDown={(event) => {
                pointerStart.current = event.clientX
              }}
              onPointerUp={(event) => {
                if (pointerStart.current == null) return
                const delta = event.clientX - pointerStart.current
                pointerStart.current = null
                if (Math.abs(delta) > 42) goTo(index + (delta < 0 ? 1 : -1))
              }}
              onPointerCancel={() => {
                pointerStart.current = null
              }}
              onKeyDown={(event) => {
                if (event.key === 'ArrowRight') {
                  event.preventDefault()
                  goTo(index + 1)
                }
                if (event.key === 'ArrowLeft') {
                  event.preventDefault()
                  goTo(index - 1)
                }
              }}
              tabIndex={0}
              role="listbox"
              aria-label="3D anime carousel"
              aria-activedescendant={`orbit-${active.id}`}
            >
              {/* cylinder floor glow */}
              <div
                className="pointer-events-none absolute bottom-2 left-1/2 h-[80px] w-[72%] -translate-x-1/2 rounded-[50%] bg-purple/25 blur-[45px]"
                aria-hidden
              />
              <div
                className="pointer-events-none absolute left-1/2 top-[52%] h-[70%] w-[70%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.05]"
                aria-hidden
              />

              <motion.div
                className="absolute left-1/2 top-[46%] h-0 w-0"
                style={{ transformStyle: 'preserve-3d' }}
                animate={{ rotateY: spin }}
                transition={reduce ? { duration: 0 } : { duration: 1, ease: EASE }}
              >
                {list.map((anime, i) => {
                  const distance = distanceOf(i)
                  const isActive = i === index
                  const dim = Math.min(1, Math.abs(distance) * 0.34)
                  return (
                    <div
                      key={anime.id}
                      className="absolute"
                      style={{
                        width: posterW,
                        height: posterH,
                        left: -posterW / 2,
                        top: -posterH / 2,
                        transform: `rotateY(${i * angle}deg) translateZ(${radius}px)`,
                        transformStyle: 'preserve-3d',
                        opacity: Math.abs(distance) > 1.5 ? 0 : 1,
                        transition: 'opacity 600ms ease',
                        pointerEvents: Math.abs(distance) > 1.5 ? 'none' : 'auto',
                      }}
                    >
                      <button
                        id={`orbit-${anime.id}`}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        aria-label={anime.title.english || anime.title.romaji}
                        onClick={() => (isActive ? navigate(`/anime/${anime.id}`) : goTo(i))}
                        tabIndex={isActive ? 0 : -1}
                        className={cn(
                          'group/poster relative block h-full w-full text-left transition-transform duration-700',
                          isActive ? 'cursor-default' : 'cursor-pointer',
                        )}
                      >
                        <div
                          className={cn(
                            'poster-shell h-full w-full rounded-[4px] transition-shadow duration-700',
                            isActive ? 'shadow-[0_50px_90px_-40px_rgba(139,95,181,0.65)]' : '',
                          )}
                          style={{
                            boxShadow: isActive
                              ? '0 0 0 1px rgba(203,185,232,0.35), 0 45px 90px -35px rgba(0,0,0,0.95)'
                              : '0 30px 60px -40px rgba(0,0,0,0.9)',
                          }}
                        >
                          <SmartImage
                            src={anime.coverImage.extraLarge}
                            alt={anime.title.english || anime.title.romaji}
                            className="h-full w-full"
                            eager={Math.abs(distance) <= 2}
                          />
                          <div
                            className="pointer-events-none absolute inset-0 bg-ink transition-opacity duration-700"
                            style={{ opacity: isActive ? 0 : 0.35 + dim * 0.35 }}
                          />

                        </div>
                      </button>
                    </div>
                  )
                })}
              </motion.div>
            </div>

            {/* controls */}
            <div className="mt-2 flex items-center justify-between gap-4">
              <div className="flex items-center gap-1.5">
                {list.map((anime, i) => (
                  <button
                    key={anime.id}
                    type="button"
                    onClick={() => goTo(i)}
                    aria-label={`Select ${anime.title.english || anime.title.romaji}`}
                    aria-current={i === index}
                    className="group/dot relative flex h-6 w-4 items-center justify-center"
                  >
                    <span
                      className={cn(
                        'block h-[3px] rounded-full transition-all duration-500',
                        i === index ? 'w-4 bg-lav' : 'w-[3px] bg-white/25 group-hover/dot:bg-white/50',
                      )}
                    />
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <span className="mr-1 font-mono text-[10px] tracking-[0.2em] text-label">
                  {String(index + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  onClick={() => goTo(index - 1)}
                  aria-label="Previous anime"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/12 text-secondary transition hover:border-lav/45 hover:text-bone"
                >
                  <ArrowLeft size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => goTo(index + 1)}
                  aria-label="Next anime"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/12 text-secondary transition hover:border-lav/45 hover:text-bone"
                >
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </div>

          {/* ---------- info panel ---------- */}
          <div className="relative lg:pl-2">
            <AnimatePresence mode="wait">
              <motion.div
                key={active.id}
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12 }}
                transition={{ duration: 0.5, ease: EASE }}
                className="flex flex-col"
              >
                <div className="mb-4 flex items-center gap-3">
                  <span className="h-px w-8 bg-lav/40" />
                  <span className="eyebrow">Now centred</span>
                </div>
                <h3 className="font-display text-[clamp(1.6rem,2.4vw,2.15rem)] font-semibold leading-[1.02] tracking-[-0.02em] text-bone">
                  {active.title.english || active.title.romaji}
                </h3>
                {active.title.native && (
                  <p className="mt-2 font-serif text-sm italic text-tertiary">{active.title.native}</p>
                )}

                <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] uppercase tracking-[0.2em] text-tertiary">
                  {scoreOf(active) && (
                    <span className="flex items-center gap-1.5 text-bone">
                      <Star size={11} className="text-ember" /> {scoreOf(active)}
                    </span>
                  )}
                  {active.seasonYear && <span>{active.seasonYear}</span>}
                  {formatLabel(active.format) && <span>{formatLabel(active.format)}</span>}
                  {episodeTotal(active) && <span>{episodeTotal(active)} eps</span>}
                </div>

                <p className="mt-5 line-clamp-4 text-[12.5px] leading-relaxed text-tertiary">
                  {plainText(active.description) || 'No synopsis on record.'}
                </p>

                <div className="mt-5 flex flex-wrap gap-1.5">
                  {active.genres.slice(0, 3).map((genre) => (
                    <Link
                      key={genre}
                      to={`/discover?genre=${encodeURIComponent(genre)}`}
                      className="rounded-full border border-white/10 px-2.5 py-1 text-[8.5px] uppercase tracking-[0.18em] text-tertiary transition hover:border-lav/45 hover:text-bone"
                    >
                      {genre}
                    </Link>
                  ))}
                </div>

                <div className="mt-7 flex flex-wrap items-center gap-2.5">
                  <ButtonLink to={`/anime/${active.id}`} size="sm" icon={<ArrowRight size={13} />}>
                    Open record
                  </ButtonLink>
                  <SaveButton
                    withLabel
                    seed={{
                      id: active.id,
                      title: active.title,
                      coverImage: active.coverImage,
                      bannerImage: active.bannerImage,
                      episodes: active.episodes,
                      duration: active.duration,
                      genres: active.genres,
                      seasonYear: active.seasonYear,
                    }}
                    className={cn('h-9', isSaved(active.id) && 'border-lav/60')}
                  />
                  <button
                    type="button"
                    onClick={() => setTrailerOpen(true)}
                    className="flex h-9 items-center gap-2 rounded-full border border-white/12 px-4 text-[9px] uppercase tracking-[0.18em] text-secondary transition hover:border-lav/45 hover:text-bone"
                  >
                    <Play size={10} /> Trailer
                  </button>
                </div>
              </motion.div>
            </AnimatePresence>

            <p className="mt-8 flex items-center gap-2 border-t border-white/[0.07] pt-4 text-[9px] uppercase tracking-[0.24em] text-label">
              <span className="inline-block h-1 w-1 animate-pulse rounded-full bg-lav/60" />
              Drag sideways to rotate the cylinder
            </p>
          </div>
        </div>
      </div>

      <TrailerModal
        open={trailerOpen}
        onClose={() => setTrailerOpen(false)}
        trailerId={active.trailer?.id ?? null}
        site={active.trailer?.site ?? null}
        title={active.title.english || active.title.romaji}
      />
    </section>
  )
}
