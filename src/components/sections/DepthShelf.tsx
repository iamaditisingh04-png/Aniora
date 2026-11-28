import { useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { Link } from 'react-router-dom'
import type { Anime } from '../../lib/types'
import { ArrowUpRight, Star } from '../ui/Icons'
import { SmartImage } from '../ui/SmartImage'
import { formatLabel, scoreOf } from '../../lib/format'

/**
 * Scroll storytelling for one shelf: three posters travel at different depths
 * as the section passes, and the centre record stays legible. No sticky
 * hijacking, so normal reading and mobile scrolling are untouched.
 */
export function DepthShelf({ items }: { items: Anime[] }) {
  const ref = useRef<HTMLElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
    layoutEffect: false,
  })

  const backY = useTransform(scrollYProgress, [0, 1], [60, -60])
  const leftY = useTransform(scrollYProgress, [0, 1], [110, -90])
  const rightY = useTransform(scrollYProgress, [0, 1], [90, -120])
  const backScale = useTransform(scrollYProgress, [0, 0.5, 1], [0.92, 1, 0.96])

  const list = items.slice(0, 3)
  if (list.length < 3) return null

  const [left, center, right] = list
  const title = center.title.english || center.title.romaji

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
              style={reduce ? undefined : { y: backY, scale: backScale }}
              className="absolute left-1/2 top-1/2 h-[78%] w-[62%] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[6px] border border-white/10 opacity-40 blur-[1px]"
            >
              <SmartImage
                src={center.bannerImage ?? center.coverImage.extraLarge}
                alt=""
                className="h-full w-full"
                imgClassName="object-cover"
              />
              <div className="absolute inset-0 bg-ink/45" />
            </motion.div>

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

            <motion.div
              initial={reduce ? false : { opacity: 0, y: 30, rotate: 2 }}
              whileInView={{ opacity: 1, y: 0, rotate: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
              className="absolute left-1/2 top-1/2 z-10 w-[48%] -translate-x-1/2 -translate-y-1/2 sm:w-[44%]"
            >
              <Link
                to={`/anime/${center.id}`}
                className="poster-shell group block overflow-hidden rounded-[6px] border border-lav/25 shadow-[0_50px_110px_-45px_rgba(0,0,0,1),0_0_60px_-30px_rgba(139,95,181,0.65)]"
              >
                <SmartImage
                  src={center.coverImage.extraLarge}
                  alt={title}
                  className="aspect-[2/3] w-full"
                  imgClassName="transition-transform duration-[1.2s] group-hover:scale-[1.05]"
                />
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
          <p className="mt-4 max-w-md text-sm leading-relaxed text-bone/45">
            The shelf moves in layers as you scroll — background, neighbours, then the record you
            came for. Reduced-motion readers get the same shelf standing still.
          </p>

          <div className="mt-6 border-t border-white/[0.08] pt-5">
            <p className="text-[9px] uppercase tracking-[0.22em] text-bone/30">Now in the light</p>
            <p className="mt-2 font-display text-lg font-semibold text-bone">{title}</p>
            <p className="mt-1 flex items-center gap-3 text-[9px] uppercase tracking-[0.18em] text-bone/40">
              {scoreOf(center) && (
                <span className="flex items-center gap-1">
                  <Star size={9} className="text-ember" /> {scoreOf(center)}
                </span>
              )}
              {center.seasonYear && <span>{center.seasonYear}</span>}
              {formatLabel(center.format) && <span>{formatLabel(center.format)}</span>}
            </p>
            <Link
              to={`/anime/${center.id}`}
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
