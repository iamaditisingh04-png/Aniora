import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { useRef, useState } from 'react'
import { episodeTotal, formatLabel, plainText, scoreOf } from '../../lib/format'
import { useLibrary } from '../../lib/library'
import type { Anime } from '../../lib/types'
import { ButtonLink } from '../ui/Button'
import { ArrowUpRight, Play, Quote, Star } from '../ui/Icons'
import { SaveButton } from '../ui/SaveButton'
import { SmartImage } from '../ui/SmartImage'
import { TrailerModal } from '../ui/TrailerModal'
import { BlockSkeleton, LineSkeleton } from '../ui/Skeletons'

export function EditorsPick({ anime, loading }: { anime: Anime | null; loading: boolean }) {
  const sectionRef = useRef<HTMLElement>(null)
  const reduce = useReducedMotion()
  const [trailerOpen, setTrailerOpen] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
    layoutEffect: false,
  })
  const posterY = useTransform(scrollYProgress, [0, 1], ['-4%', '6%'])
  const { isSaved, add } = useLibrary()

  if (loading || !anime) {
    return (
      <section className="relative py-24">
        <div className="shell grid gap-12 lg:grid-cols-[400px_1fr]">
          <BlockSkeleton className="aspect-[3/4] w-full" />
          <div className="space-y-5">
            <LineSkeleton className="w-32" />
            <LineSkeleton className="h-10 w-3/4" />
            <LineSkeleton className="w-full" />
            <LineSkeleton className="w-5/6" />
          </div>
        </div>
      </section>
    )
  }

  const total = episodeTotal(anime)
  const studio = anime.studios?.nodes?.[0]?.name ?? 'Studio unlisted'
  const synopsis = plainText(anime.description)
  const short = synopsis.length > 320 ? `${synopsis.slice(0, 320)}…` : synopsis
  const title = anime.title.english || anime.title.romaji
  const seed = {
    id: anime.id,
    title: anime.title,
    coverImage: anime.coverImage,
    bannerImage: anime.bannerImage,
    episodes: anime.episodes,
    duration: anime.duration,
    genres: anime.genres,
    seasonYear: anime.seasonYear,
  }

  return (
    <section ref={sectionRef} className="relative overflow-hidden py-20 md:py-28">
      <div className="absolute inset-0 -z-10">
        <SmartImage
          src={anime.bannerImage ?? anime.coverImage.extraLarge}
          alt=""
          className="h-full w-full opacity-[0.22]"
          imgClassName="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/92 to-ink/70" />
        <div className="absolute inset-0 bg-gradient-to-b from-ink via-transparent to-ink" />
      </div>

      <div className="shell grid items-center gap-12 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:gap-20">
        {/* artwork */}
        <motion.div
          className="relative mx-auto w-full max-w-[360px] lg:mx-0 lg:max-w-none"
          initial={reduce ? false : { opacity: 0, y: 34, rotate: 3 }}
          whileInView={{ opacity: 1, y: 0, rotate: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="absolute -inset-6 -z-10 rounded-full bg-purple/25 blur-[80px]" />
          <div className="poster-shell relative overflow-hidden rounded-[6px] border border-white/12 shadow-[0_60px_120px_-50px_rgba(0,0,0,0.95)]">
            <motion.div style={reduce ? undefined : { y: posterY }}>
              <SmartImage
                src={anime.coverImage.extraLarge}
                alt={title}
                className="aspect-[3/4] w-full"
                eager
              />
            </motion.div>
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/90 via-transparent to-transparent" />
            <div className="absolute inset-x-5 bottom-5 flex items-center justify-between">
              <div>
                <p className="text-[8.5px] uppercase tracking-[0.28em] text-bone/45">Editor's pick</p>
                <p className="mt-1 font-serif text-lg italic text-bone/90">{anime.title.romaji}</p>
              </div>
              <button
                type="button"
                onClick={() => setTrailerOpen(true)}
                aria-label={`Play ${title} trailer`}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-ink/40 text-bone backdrop-blur transition hover:scale-105 hover:border-lav"
              >
                <Play size={13} />
              </button>
            </div>
          </div>

          <div className="absolute -right-3 -top-3 rounded-full border border-lav/30 bg-ink/80 px-3.5 py-1.5 text-[8.5px] uppercase tracking-[0.24em] text-lav backdrop-blur">
            Selection 001
          </div>
        </motion.div>

        {/* editorial */}
        <div>
          <div className="mb-5 flex items-center gap-4">
            <span className="font-mono text-[10px] tracking-[0.3em] text-lav-dim/70">03</span>
            <span className="eyebrow">Editor's pick · the long haul</span>
          </div>

          <h2 className="font-display text-[clamp(2.1rem,5vw,4.2rem)] font-extrabold uppercase leading-[0.92] tracking-[-0.04em] text-bone">
            Naruto
            <br />
            <span className="font-serif font-normal normal-case italic tracking-[-0.01em] text-lav">
              Shippuden
            </span>
          </h2>

          <div className="mt-6 flex items-start gap-4 border-l border-lav/25 pl-5">
            <Quote size={20} className="mt-1 shrink-0 text-lav/35" />
            <p className="max-w-lg font-serif text-lg italic leading-snug text-bone/75">
              A boy who refuses to become a footnote. Five hundred episodes of proof that the
              loudest promise in the room can be kept.
            </p>
          </div>

          <p className="mt-6 max-w-xl text-[13px] leading-relaxed text-bone/50">
            {expanded ? synopsis : short}
          </p>
          {synopsis.length > 320 && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="mt-2 text-[10px] uppercase tracking-[0.2em] text-lav-dim underline decoration-lav/30 underline-offset-4 transition hover:text-bone"
            >
              {expanded ? 'Show less' : 'Read the synopsis'}
            </button>
          )}

          <dl className="mt-8 grid max-w-xl grid-cols-2 gap-x-6 gap-y-5 border-y border-white/[0.08] py-6 sm:grid-cols-4">
            {[
              { label: 'Score', value: scoreOf(anime) ?? '—', icon: <Star size={11} className="text-ember" /> },
              { label: 'Episodes', value: total ? String(total) : '—' },
              { label: 'Studio', value: studio },
              { label: 'Format', value: formatLabel(anime.format) ?? 'TV' },
            ].map((stat) => (
              <div key={stat.label}>
                <dt className="text-[8.5px] uppercase tracking-[0.24em] text-bone/30">{stat.label}</dt>
                <dd className="mt-1.5 flex items-center gap-1.5 font-display text-[15px] font-semibold text-bone/85">
                  {stat.icon}
                  <span className="truncate">{stat.value}</span>
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <ButtonLink to={`/anime/${anime.id}`} size="md" icon={<ArrowUpRight size={13} />}>
              Enter the record
            </ButtonLink>
            <SaveButton
              seed={seed}
              withLabel
              className={isSaved(anime.id) ? 'border-lav/60' : ''}
            />
            <button
              type="button"
              onClick={() => {
                if (!isSaved(anime.id)) add(seed, 'watching')
              }}
              className="text-[10px] uppercase tracking-[0.2em] text-bone/40 transition hover:text-bone"
            >
              {isSaved(anime.id) ? 'In your library' : 'Start watching'}
            </button>
          </div>
        </div>
      </div>

      <TrailerModal
        open={trailerOpen}
        onClose={() => setTrailerOpen(false)}
        trailerId={anime.trailer?.id ?? null}
        site={anime.trailer?.site ?? null}
        title={title}
      />
    </section>
  )
}
