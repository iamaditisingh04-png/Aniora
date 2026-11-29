import { useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { Link } from 'react-router-dom'
import type { Anime } from '../../lib/types'
import { ArrowUpRight, Star } from '../ui/Icons'
import { SmartImage } from '../ui/SmartImage'
import { formatLabel, scoreOf } from '../../lib/format'

/**
 * Scroll storytelling for one shelf: two posters travel at different depths
 * as the section passes. No sticky hijacking, so normal reading and mobile
 * scrolling are untouched.
 */
export function DepthShelf({ items }: { items: Anime[] }) {
  const ref = useRef<HTMLElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
    layoutEffect: false,
  })

  const leftY = useTransform(scrollYProgress, [0, 1], [110, -90])
  const rightY = useTransform(scrollYProgress, [0, 1], [90, -120])

  // Two posters only. The large foreground card that used to overlap its
  // neighbours is intentionally gone, and the artwork that was pulled in as
  // that overlay (Fool Night's train-interior cover) is excluded from this
  // shelf entirely rather than merely hidden.
  const SHELF_EXCLUDED_IDS = new Set([213457])
  const list = items.filter((anime) => !SHELF_EXCLUDED_IDS.has(anime.id)).slice(0, 2)
  if (list.length < 2) return null

  const [left, right] = list
  const feature = right
  const title = feature.title.english || feature.title.romaji

  return (
    <section
      ref={ref}
      className="relative overflow-hidden py-16 md:py-24"
      aria-labelledby="depth-shelf-heading"
    >
      <div className="shell grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="relative mx-auto h-[340px] w-full max-w-[560px] sm:h-[420px] lg:max-w-none">
          <div className="absolute inset-0 [perspective:1200px]">
            <motion.div
              style={reduce ? undefined : { y: leftY }}
              className="absolute left-0 top-12 w-[42%] -rotate-6 sm:top-10"
            >
              <Link
                to={`/anime/${left.id}`}
                className="poster-shell block overflow-hidden rounded-[5px] border border-white/10 shadow-[0_30px_60px_-35px_rgba(0,0,0,0.95)]"
              >
                <SmartImage
                  src={left.coverImage.extraLarge}
                  alt={left.title.english || left.title.romaji}
                  className="aspect-[2/3] w-full"
                />
                <span className="pointer-events-none absolute inset-0 bg-ink/25" />
              </Link>
            </motion.div>

            <motion.div
              style={reduce ? undefined : { y: rightY }}
              className="absolute right-0 top-20 w-[44%] rotate-[5deg]"
            >
              <Link
                to={`/anime/${right.id}`}
                className="poster-shell block overflow-hidden rounded-[5px] border border-white/10 shadow-[0_30px_60px_-35px_rgba(0,0,0,0.95)]"
              >
                <SmartImage
                  src={right.coverImage.extraLarge}
                  alt={right.title.english || right.title.romaji}
                  className="aspect-[2/3] w-full"
                />
                <span className="pointer-events-none absolute inset-0 bg-ink/35" />
              </Link>
            </motion.div>

          </div>
        </div>

        <div>
          <p className="eyebrow mb-3">Depth · a shelf in motion</p>
          <h2
            id="depth-shelf-heading"
            className="font-display text-[clamp(1.8rem,3.2vw,2.8rem)] font-semibold leading-[1.02] tracking-[-0.02em] text-bone"
          >
            Stories with <span className="font-serif italic text-lav">weight</span>
          </h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-tertiary">
            The shelf moves in layers as you scroll — neighbours at two depths, then the record you
            came for. Reduced-motion readers get the same shelf standing still.
          </p>

          <div className="mt-6 border-t border-white/[0.08] pt-5">
            <p className="text-[9px] uppercase tracking-[0.22em] text-label">Now in the light</p>
            <p className="mt-2 font-display text-lg font-semibold text-bone">{title}</p>
            <p className="mt-1 flex items-center gap-3 text-[9px] uppercase tracking-[0.18em] text-tertiary">
              {scoreOf(feature) && (
                <span className="flex items-center gap-1">
                  <Star size={9} className="text-ember" /> {scoreOf(feature)}
                </span>
              )}
              {feature.seasonYear && <span>{feature.seasonYear}</span>}
              {formatLabel(feature.format) && <span>{formatLabel(feature.format)}</span>}
            </p>
            <Link
              to={`/anime/${feature.id}`}
              className="mt-5 inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-lav transition hover:text-bone"
            >
              Open the record <ArrowUpRight size={13} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
