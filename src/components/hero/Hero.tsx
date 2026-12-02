import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '../../lib/cn'
import { plainText, episodeTotal, formatLabel, scoreOf } from '../../lib/format'
import { useLibrary } from '../../lib/library'
import { STATUS_META } from '../../lib/status'
import type { Anime } from '../../lib/types'
import { Button } from '../ui/Button'
import { Magnetic } from '../ui/Magnetic'
import { Star, Play, ArrowRight, Sparkle, Pause } from '../ui/Icons'
import { SaveButton } from '../ui/SaveButton'
import { SmartImage } from '../ui/SmartImage'
import { TrailerModal } from '../ui/TrailerModal'

/**
 * The original ANIORA hero artwork, pinned to the AniList id it was composed
 * for. Order in the featured rail can change without ever pairing the wrong
 * scene with the wrong title.
 */
const ART_BY_ID: Record<number, string> = {
  1735: '/art/hero-1.webp',
  16498: '/art/hero-2.webp',
  113415: '/art/hero-3.webp',
  154587: '/art/hero-4.webp',
  101922: '/art/hero-5.webp',
}

const EASE = [0.22, 1, 0.36, 1] as const
const FEATURED_HOLD = 12_000

interface HeroMedia {
  id: string
  type: 'image' | 'video'
  url: string
  label: string | null
}

function SplitTitle({ text, delay = 0 }: { text: string; delay?: number }) {
  const reduce = useReducedMotion()
  const words = text.split(' ').filter(Boolean)
  const lead = words.slice(0, -1)
  const tail = words[words.length - 1] ?? ''
  let counter = 0

  return (
    <>
      {lead.map((word, i) => {
        const order = counter++
        return (
          <span key={`${word}-${i}`} className="inline-block overflow-hidden pb-[0.06em] align-bottom">
            <motion.span
              className="inline-block pr-[0.22em]"
              initial={reduce ? { y: 0 } : { y: '112%' }}
              animate={{ y: 0 }}
              transition={{ duration: 1.05, delay: delay + order * 0.065, ease: EASE }}
            >
              {word}
            </motion.span>
          </span>
        )
      })}
      <span className="inline-block overflow-hidden pb-[0.06em] align-bottom">
        <motion.span
          className="inline-block font-serif font-normal italic tracking-[-0.02em] text-lav"
          initial={reduce ? { y: 0 } : { y: '112%' }}
          animate={{ y: 0 }}
          transition={{ duration: 1.1, delay: delay + counter * 0.065, ease: EASE }}
        >
          {tail}
        </motion.span>
      </span>
    </>
  )
}

function FadeLine({
  children,
  delay,
  className,
}: {
  children: React.ReactNode
  delay: number
  className?: string
}) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.9, delay, ease: EASE }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function Hero({ featured }: { featured: Anime[] }) {
  const [index, setIndex] = useState(0)
  const [trailerOpen, setTrailerOpen] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [media, setMedia] = useState<Record<string, HeroMedia>>({})
  const [videoPlaying, setVideoPlaying] = useState(true)
  const [videoFailed, setVideoFailed] = useState(false)
  const [imageFailed, setImageFailed] = useState(false)
  const reduce = useReducedMotion()
  const { getEntry } = useLibrary()
  const sectionRef = useRef<HTMLElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)

  const active = featured[index] ?? featured[0]
  const featuredIds = featured.map((item) => item.id).join(',')

  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const bgX = useSpring(mx, { stiffness: 60, damping: 20, mass: 0.9 })
  const bgY = useSpring(my, { stiffness: 60, damping: 20, mass: 0.9 })
  const posterX = useSpring(mx, { stiffness: 90, damping: 18 })
  const posterY = useSpring(my, { stiffness: 90, damping: 18 })

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
    layoutEffect: false,
  })
  const artScrollY = useTransform(scrollYProgress, [0, 1], ['0%', '14%'])
  const contentScrollY = useTransform(scrollYProgress, [0, 1], [0, -46])

  const next = useCallback(() => {
    setIndex((i) => (i + 1) % featured.length)
  }, [featured.length])

  const goDiscover = useCallback(() => {
    document.getElementById('orbit')?.scrollIntoView({
      behavior: reduce ? 'auto' : 'smooth',
      block: 'start',
    })
  }, [reduce])

  const ownerMedia = active ? media[String(active.id)] : undefined
  const fallbackArt =
    active?.id != null
      ? ART_BY_ID[active.id] ?? active.bannerImage ?? active.coverImage.extraLarge ?? '/art/hero-1.webp'
      : '/art/hero-1.webp'
  const ownerImage = ownerMedia?.type === 'image' ? ownerMedia.url : null
  const showVideo = ownerMedia?.type === 'video' && !videoFailed

  /* Owner media is fetched in one batch so switching never waits on a request. */
  useEffect(() => {
    if (!featuredIds) return
    const controller = new AbortController()
    fetch(`/api/hero-media?ids=${encodeURIComponent(featuredIds)}`, {
      signal: controller.signal,
      credentials: 'same-origin',
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: { media?: Record<string, HeroMedia> } | null) => {
        if (payload?.media) setMedia(payload.media)
      })
      .catch(() => {
        /* The anime-specific local/banner fallback remains in place. */
      })
    return () => controller.abort()
  }, [featuredIds])

  useEffect(() => {
    if (hidden || reduce || featured.length < 2) return
    const timer = setInterval(next, FEATURED_HOLD)
    return () => clearInterval(timer)
  }, [next, hidden, reduce, featured.length, index])

  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden)
    onVisibility()
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  useEffect(() => {
    setVideoFailed(false)
    setImageFailed(false)
    setVideoPlaying(true)
  }, [active?.id, ownerMedia?.id])

  useEffect(() => {
    if (reduce) setVideoPlaying(false)
  }, [reduce])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    if (!videoPlaying || hidden || reduce || videoFailed) {
      video.pause()
      return
    }
    const request = video.play()
    if (request) request.catch(() => setVideoPlaying(false))
  }, [videoPlaying, hidden, reduce, videoFailed, active?.id, ownerMedia?.id, showVideo])

  /* Preload the next featured title's artwork, plus the current owner image. */
  useEffect(() => {
    const nextFeatured = featured[(index + 1) % Math.max(1, featured.length)]
    const sources = [
      ownerImage,
      nextFeatured
        ? ART_BY_ID[nextFeatured.id] ?? nextFeatured.bannerImage ?? nextFeatured.coverImage.extraLarge
        : null,
      nextFeatured ? media[String(nextFeatured.id)]?.type === 'image' ? media[String(nextFeatured.id)]?.url : null : null,
    ].filter((source): source is string => Boolean(source))
    for (const source of sources) {
      const image = new Image()
      image.decoding = 'async'
      image.src = source
    }
  }, [ownerImage, featured, index, media])

  if (!active) return <div className="min-h-[60vh]" />

  const total = episodeTotal(active)
  const score = scoreOf(active)
  const synopsis = plainText(active.description)
  const displayTitle = active.title.english || active.title.romaji
  const originalTitle = [active.title.romaji !== displayTitle ? active.title.romaji : null, active.title.native]
    .filter(Boolean)
    .join(' · ')
  const libraryEntry = getEntry(active.id)
  const trailerAvailable = Boolean(active.trailer?.id)

  return (
    <section
      ref={sectionRef}
      data-tour="home-hero"
      className="relative isolate min-h-[100svh] w-full overflow-hidden md:h-[100svh] md:max-h-[1080px] md:min-h-[680px]"
      onPointerMove={(event) => {
        if (reduce || event.pointerType !== 'mouse') return
        const rect = event.currentTarget.getBoundingClientRect()
        const relX = (event.clientX - rect.left) / rect.width - 0.5
        const relY = (event.clientY - rect.top) / rect.height - 0.5
        mx.set(relX * -26)
        my.set(relY * -18)
      }}
      onPointerLeave={() => {
        mx.set(0)
        my.set(0)
      }}
      aria-label="Featured anime"
    >
      {/* ---------------- anime-specific artwork layers ---------------- */}
      <motion.div className="absolute inset-0 z-0" style={{ y: artScrollY }}>
        <motion.div
          key={active.id}
          className="absolute inset-0"
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.95, ease: EASE }}
        >
          <motion.img
            src={fallbackArt}
            alt=""
            aria-hidden
            decoding="async"
            style={{ x: bgX, y: bgY, scale: 1.06 }}
            className="h-full w-full object-cover object-center"
          />

          {ownerImage && !imageFailed && (
            <motion.img
              key={ownerImage}
              src={ownerImage}
              alt=""
              aria-hidden
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1.1, ease: EASE }}
              onError={() => setImageFailed(true)}
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
          )}

          {showVideo && ownerMedia && (
            <video
              ref={videoRef}
              key={ownerMedia.id}
              src={ownerMedia.url}
              poster={fallbackArt}
              muted
              loop
              playsInline
              preload="metadata"
              aria-hidden
              onError={() => setVideoFailed(true)}
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
          )}
        </motion.div>

        {/* colour grade + cinematic falloff */}
        <div className="absolute inset-0 bg-[linear-gradient(90deg,#07060A_0%,rgba(7,6,10,0.92)_26%,rgba(7,6,10,0.6)_50%,rgba(7,6,10,0.18)_74%,rgba(7,6,10,0.82)_100%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(7,6,10,0.82)_0%,rgba(7,6,10,0.15)_32%,rgba(7,6,10,0.05)_55%,#07060A_100%)]" />
        <div className="absolute inset-0 bg-gradient-to-r from-plum/25 via-transparent to-purple/15 mix-blend-color" />
        <div className="absolute inset-0 opacity-[0.07] grain" />
      </motion.div>

      {/* ---------------- foreground ---------------- */}
      {!reduce && (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-[5] bg-ink"
          initial={{ scaleX: 1 }}
          animate={{ scaleX: 0 }}
          transition={{ duration: 1.35, delay: 0.05, ease: EASE }}
          style={{ originX: 1 }}
        />
      )}

      {ownerMedia?.type === 'video' && !videoFailed && !reduce && (
        <div className="absolute right-5 top-24 z-20 md:right-8">
          <button
            type="button"
            onClick={() => setVideoPlaying((value) => !value)}
            aria-label={videoPlaying ? 'Pause background video' : 'Play background video'}
            title={videoPlaying ? 'Pause background video' : 'Play background video'}
            className="flex h-9 items-center gap-2 rounded-full border border-white/15 bg-ink/40 px-3 text-[9px] uppercase tracking-[0.18em] text-secondary backdrop-blur transition hover:border-lav/45 hover:text-bone"
          >
            {videoPlaying ? <Pause size={11} /> : <Play size={10} />}
            <span className="hidden sm:inline">{videoPlaying ? 'Pause scene' : 'Play scene'}</span>
          </button>
        </div>
      )}

      <motion.div
        style={reduce ? undefined : { y: contentScrollY }}
        className="shell relative z-10 flex min-h-[100svh] flex-col justify-between pb-8 pt-28 md:h-full md:min-h-0 md:pb-10"
      >
        <div className="my-auto grid items-end gap-12 pt-10 xl:grid-cols-[minmax(0,1fr)_auto]">
          <div className="max-w-[780px]">
            <motion.div
              key={active.id}
              initial={reduce ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: EASE }}
              className="min-h-[clamp(300px,38vh,430px)]"
            >
                <FadeLine delay={0.05} className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-widest2 text-lav">
                    <Sparkle size={11} /> Featured orbit
                  </span>
                  <span className="h-px w-8 bg-white/20" />
                  <span className="font-mono text-[10px] tracking-[0.22em] text-label">
                    {String(index + 1).padStart(2, '0')} / {String(featured.length).padStart(2, '0')}
                  </span>
                  {active.seasonYear && (
                    <span className="text-[10px] uppercase tracking-[0.22em] text-label">
                      {active.seasonYear}
                    </span>
                  )}
                </FadeLine>

                <h1
                  aria-label={displayTitle}
                  className="text-shadow-cinematic font-display text-[clamp(1.75rem,8vw,6.4rem)] font-extrabold uppercase leading-[0.88] tracking-[-0.045em] text-bone"
                >
                  <span aria-hidden>
                    <SplitTitle text={displayTitle} delay={0.12} />
                  </span>
                </h1>

                {originalTitle && (
                  <FadeLine delay={0.5} className="mt-4">
                    <p className="font-serif text-sm italic tracking-[0.08em] text-label">
                      {originalTitle}
                      {active.studios?.nodes?.[0] ? ` — ${active.studios.nodes[0].name}` : ''}
                    </p>
                  </FadeLine>
                )}

                <FadeLine delay={0.56} className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
                  {score && (
                    <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-bone">
                      <Star size={12} className="text-ember" /> {score}
                      <span className="font-normal text-label">/ 10</span>
                    </span>
                  )}
                  {[
                    formatLabel(active.format),
                    total ? `${total} episodes` : null,
                    active.seasonYear ? String(active.seasonYear) : null,
                    active.status === 'RELEASING' ? 'Airing now' : null,
                  ]
                    .filter(Boolean)
                    .map((item) => (
                      <span
                        key={String(item)}
                        className="flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-tertiary"
                      >
                        <span className="h-1 w-1 rounded-full bg-lav/40" />
                        {item}
                      </span>
                    ))}
                  {libraryEntry && (
                    <span className="flex items-center gap-2 rounded-full border border-lav/20 bg-lav/[0.09] px-3 py-1 text-[9px] uppercase tracking-[0.16em] text-lav">
                      <span className={cn('h-1 w-1 rounded-full', STATUS_META[libraryEntry.status].dot)} />
                      {STATUS_META[libraryEntry.status].short}
                      {libraryEntry.progress > 0
                        ? ` · ep ${libraryEntry.progress}${total ? ` / ${total}` : ''}`
                        : ''}
                    </span>
                  )}
                </FadeLine>

                <FadeLine delay={0.63}>
                  <p className="mt-5 max-w-[520px] text-[13.5px] leading-relaxed text-secondary line-clamp-3">
                    {synopsis || 'A story still being written. Open the archive for the full record.'}
                  </p>
                </FadeLine>

                <FadeLine delay={0.71} className="mt-6 flex flex-wrap items-center gap-3">
                  <Magnetic strength={8}>
                    <Button
                      size="lg"
                      variant="primary"
                      onClick={() => (trailerAvailable ? setTrailerOpen(true) : goDiscover())}
                      className="min-w-[190px]"
                      icon={trailerAvailable ? <Play size={12} /> : <ArrowRight size={13} />}
                    >
                      {trailerAvailable ? 'Watch trailer' : 'Explore anime'}
                    </Button>
                  </Magnetic>
                  <SaveButton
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
                    withLabel
                    className={cn('h-[52px] px-6 text-[10px]', libraryEntry && 'border-lav/60')}
                  />
                  {trailerAvailable && (
                    <button
                      type="button"
                      onClick={goDiscover}
                      className="group ml-1 inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-tertiary transition hover:text-bone"
                    >
                      Explore anime
                      <ArrowRight size={14} className="transition-transform duration-300 group-hover:translate-x-1" />
                    </button>
                  )}
                  <Link
                    to={`/anime/${active.id}`}
                    className="group inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-tertiary transition hover:text-bone"
                  >
                    View details
                    <ArrowRight size={14} className="transition-transform duration-300 group-hover:translate-x-1" />
                  </Link>
                </FadeLine>

                <FadeLine delay={0.78} className="mt-6 flex flex-wrap gap-2">
                  {active.genres.slice(0, 4).map((genre) => (
                    <Link
                      key={genre}
                      to={`/discover?genre=${encodeURIComponent(genre)}`}
                      className="rounded-full border border-white/[0.12] px-3 py-1 text-[9px] uppercase tracking-[0.2em] text-tertiary transition hover:border-lav/45 hover:text-bone"
                    >
                      {genre}
                    </Link>
                  ))}
                </FadeLine>
            </motion.div>
          </div>

          {/* floating poster */}
          <motion.div
            className="relative hidden w-[292px] shrink-0 xl:block"
            style={reduce ? undefined : { x: posterX, y: posterY }}
            initial={reduce ? false : { opacity: 0, y: 40, rotate: 8 }}
            animate={{ opacity: 1, y: 0, rotate: -4 }}
            transition={{ duration: 1.4, delay: 0.35, ease: EASE }}
          >
            <div className="absolute -inset-10 -z-10 rounded-full bg-purple/25 blur-[70px]" />
            <div className="absolute -left-5 top-6 h-full w-full rounded-[6px] border border-white/[0.06] bg-plum-deep/40" />
            <Link
              to={`/anime/${active.id}`}
              className="group relative block overflow-hidden rounded-[5px] border border-white/12 shadow-[0_40px_90px_-40px_rgba(0,0,0,0.95)]"
            >
              <motion.div
                key={active.id}
                initial={reduce ? false : { opacity: 0, scale: 1.04 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.7, ease: EASE }}
              >
                <SmartImage
                  src={active.coverImage.extraLarge}
                  alt={displayTitle}
                  className="aspect-[2/3] w-full"
                  imgClassName="transition-transform duration-[1.6s] group-hover:scale-105"
                  eager
                />
              </motion.div>
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/85 via-transparent to-transparent" />
              <div className="absolute inset-x-4 bottom-4 flex items-end justify-between">
                <div>
                  <p className="text-[9px] uppercase tracking-[0.26em] text-tertiary">Now featuring</p>
                  <p className="mt-1 font-serif text-lg italic leading-tight text-bone">
                    {active.title.romaji}
                  </p>
                </div>
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-ink/40 text-bone backdrop-blur">
                  <ArrowRight size={14} />
                </span>
              </div>
            </Link>
            <div className="mt-4 flex items-start gap-3 border-l border-white/12 pl-3">
              <p className="text-[9px] uppercase leading-relaxed tracking-[0.2em] text-label">
                Curated by ANIORA
                <br />
                <span className="text-tertiary">{active.genres.slice(0, 2).join(' · ')}</span>
              </p>
            </div>
          </motion.div>
        </div>

        {/* featured switcher */}
        <div className="mt-10 flex flex-col gap-5 border-t border-white/[0.1] pt-5 md:flex-row md:items-end md:justify-between">
          <div className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto md:gap-2">
            {featured.map((anime, i) => {
              const isActive = i === index
              return (
                <button
                  key={anime.id}
                  type="button"
                  onMouseEnter={() => setIndex(i)}
                  onFocus={() => setIndex(i)}
                  onClick={() => setIndex(i)}
                  aria-label={`Feature ${anime.title.english || anime.title.romaji}`}
                  aria-current={isActive}
                  className={cn(
                    'group relative flex min-w-[132px] shrink-0 flex-col gap-2.5 px-3 pb-2 pt-1 text-left transition-colors',
                    isActive ? 'text-bone' : 'text-tertiary hover:text-secondary',
                  )}
                >
                  <span className="flex items-baseline gap-2">
                    <span className="font-mono text-[9px] tracking-[0.2em] text-lav">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="max-w-[124px] truncate text-[10px] font-medium uppercase tracking-[0.14em]">
                      {(anime.title.english || anime.title.romaji).replace(/^Naruto: /, 'Naruto ')}
                    </span>
                  </span>
                  <span className="relative block h-[2px] w-full overflow-hidden bg-white/12">
                    <span
                      className={cn(
                        'absolute inset-y-0 left-0 bg-lav/40 transition-opacity',
                        isActive ? 'opacity-0' : 'w-full opacity-100',
                      )}
                    />
                    {isActive && (
                      <motion.span
                        key={`${anime.id}-${index}`}
                        className="absolute inset-y-0 left-0 bg-lav"
                        initial={{ width: reduce ? '100%' : '0%' }}
                        animate={{ width: '100%' }}
                        transition={{ duration: reduce ? 0 : FEATURED_HOLD / 1000, ease: 'linear' }}
                      />
                    )}
                  </span>
                </button>
              )
            })}
          </div>

          <button
            type="button"
            onClick={goDiscover}
            className="group flex items-center gap-3 self-start pb-2 text-[9px] uppercase tracking-[0.26em] text-tertiary transition hover:text-bone md:self-auto"
          >
            Enter the universe
            <span className="relative block h-8 w-px overflow-hidden bg-white/15">
              <motion.span
                className="absolute inset-x-0 top-0 h-3 bg-lav/70"
                animate={reduce ? undefined : { y: ['-100%', '300%'] }}
                transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
              />
            </span>
          </button>
        </div>
      </motion.div>

      <TrailerModal
        open={trailerOpen}
        onClose={() => setTrailerOpen(false)}
        trailerId={active.trailer?.id ?? null}
        site={active.trailer?.site ?? null}
        title={displayTitle}
      />
    </section>
  )
}
