import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { cn } from '../../lib/cn'
import { formatLabel, plainText, scoreOf } from '../../lib/format'
import { seedFromAnime } from '../../lib/library'
import type { Anime } from '../../lib/types'
import { ArrowLeft, ArrowRight, ArrowUpRight, Star } from '../ui/Icons'
import { SaveButton } from '../ui/SaveButton'
import { SmartImage } from '../ui/SmartImage'

const SPRING = { type: 'spring' as const, stiffness: 190, damping: 24, mass: 0.8 }

export function CascadeStack({ items }: { items: Anime[] }) {
  const list = useMemo(() => items.slice(0, 7), [items])
  const reduce = useReducedMotion()
  const navigate = useNavigate()
  const [index, setIndex] = useState(0)
  const [width, setWidth] = useState(900)
  const stageRef = useRef<HTMLDivElement>(null)
  const dragStart = useRef<number | null>(null)
  const dragged = useRef(false)

  useEffect(() => {
    const node = stageRef.current
    if (!node) return
    const observer = new ResizeObserver((entries) => {
      const next = entries[0]?.contentRect.width
      if (next) setWidth(next)
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  if (list.length === 0) return null

  const count = list.length
  const active = list[index]
  const cardWidth = Math.round(Math.min(250, Math.max(150, width * 0.26)))
  const cardHeight = Math.round(cardWidth * 1.48)
  const spacing = Math.max(52, Math.round(cardWidth * 0.44))

  const step = (delta: number) => setIndex((current) => (current + delta + count) % count)

  const go = (next: number) => {
    if (!count) return
    setIndex(((next % count) + count) % count)
  }

  const offsetOf = (i: number) => {
    let offset = i - index
    while (offset > count / 2) offset -= count
    while (offset < -count / 2) offset += count
    return offset
  }

  return (
    <div className="relative">
      <div
        ref={stageRef}
        role="listbox"
        aria-label="Cascading anime posters"
        aria-activedescendant={`cascade-${active.id}`}
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
            event.preventDefault()
            step(1)
          }
          if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
            event.preventDefault()
            step(-1)
          }
          if (event.key === 'Home') {
            event.preventDefault()
            go(0)
          }
          if (event.key === 'End') {
            event.preventDefault()
            go(count - 1)
          }
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            navigate(`/anime/${active.id}`)
          }
        }}
        onPointerDown={(event) => {
          dragStart.current = event.clientX
          dragged.current = false
        }}
        onPointerMove={(event) => {
          if (dragStart.current == null) return
          if (Math.abs(event.clientX - dragStart.current) > 8) dragged.current = true
        }}
        onPointerUp={(event) => {
          if (dragStart.current == null) return
          const delta = event.clientX - dragStart.current
          dragStart.current = null
          if (Math.abs(delta) > 44) step(delta < 0 ? 1 : -1)
        }}
        onPointerCancel={() => {
          dragStart.current = null
        }}
        className="relative mx-auto w-full select-none overflow-hidden [touch-action:pan-y]"
        style={{
          height: cardHeight + 90,
          perspective: 1500,
          perspectiveOrigin: '50% 40%',
        }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-1/2 h-[70%] w-[80%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-purple/15 blur-[90px]"
        />
        <div className="absolute left-1/2 top-1/2 h-0 w-0 [transform-style:preserve-3d]">
          {list.map((anime, i) => {
            const offset = offsetOf(i)
            const distance = Math.abs(offset)
            const isActive = offset === 0
            const title = anime.title.english || anime.title.romaji
            return (
              <motion.div
                key={anime.id}
                id={`cascade-${anime.id}`}
                className="absolute"
                role="option"
                aria-selected={isActive}
                style={{
                  width: cardWidth,
                  height: cardHeight,
                  left: -cardWidth / 2,
                  top: -cardHeight / 2,
                  zIndex: 20 - distance,
                  pointerEvents: distance > 3 ? 'none' : 'auto',
                }}
                initial={false}
                animate={
                  reduce
                    ? {
                        x: offset * spacing,
                        opacity: distance > 3 ? 0 : 1,
                        rotateY: 0,
                        scale: isActive ? 1 : 0.86,
                      }
                    : {
                        x: offset * spacing,
                        y: distance * 14,
                        z: isActive ? 120 : -distance * 55,
                        rotateY: offset * -15,
                        rotateZ: offset * 1.4,
                        scale: isActive ? 1.03 : Math.max(0.72, 1 - distance * 0.09),
                        opacity: distance > 3 ? 0 : 1,
                        filter: isActive ? 'brightness(1)' : `brightness(${Math.max(0.45, 1 - distance * 0.13)})`,
                      }
                }
                transition={reduce ? { duration: 0 } : SPRING}
              >
                <button
                  type="button"
                  onClick={(event) => {
                    if (dragged.current) {
                      event.preventDefault()
                      return
                    }
                    if (!isActive) {
                      go(i)
                      return
                    }
                    navigate(`/anime/${anime.id}`)
                  }}
                  aria-label={
                    isActive
                      ? `${title} — open record`
                      : `Bring ${title} forward`
                  }
                  className={cn(
                    'poster-shell group/poster relative block h-full w-full overflow-hidden rounded-[6px] text-left transition-shadow duration-500',
                    isActive
                      ? 'shadow-[0_50px_100px_-45px_rgba(0,0,0,0.95),0_0_0_1px_rgba(203,185,232,0.42)]'
                      : 'shadow-[0_30px_60px_-40px_rgba(0,0,0,0.95)]',
                  )}
                >
                  <SmartImage
                    src={anime.coverImage.extraLarge}
                    fallbackSrc={anime.coverImage.large}
                    alt={title}
                    className="h-full w-full"
                    imgClassName={cn(
                      'transition-transform duration-700',
                      isActive ? 'scale-100' : 'scale-105',
                    )}
                    eager={distance <= 2}
                  />
                  <div
                    className={cn(
                      'pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/85 via-transparent to-transparent transition-opacity duration-500',
                      isActive ? 'opacity-70' : 'opacity-100',
                    )}
                  />
                  {isActive && (
                    <span className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-lav/30" />
                  )}
                  {distance === 2 && (
                    <span className="pointer-events-none absolute inset-0 bg-ink/35" />
                  )}
                </button>
              </motion.div>
            )
          })}
        </div>
      </div>

      <div className="mt-2 flex flex-col items-center gap-5">
        <div className="flex items-center gap-2" aria-hidden={false}>
          <button
            type="button"
            onClick={() => step(-1)}
            aria-label="Previous poster in the cascade"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/12 text-secondary transition hover:border-lav/45 hover:text-bone"
          >
            <ArrowLeft size={15} />
          </button>
          <div className="flex items-center gap-1.5">
            {list.map((anime, i) => (
              <button
                key={anime.id}
                type="button"
                onClick={() => go(i)}
                aria-label={`Select ${anime.title.english || anime.title.romaji}`}
                aria-current={i === index}
                className="group/dot flex h-6 w-4 items-center justify-center"
              >
                <span
                  className={cn(
                    'block h-[3px] rounded-full transition-all duration-500',
                    i === index ? 'w-4 bg-lav' : 'w-[3px] bg-white/25 hover:bg-white/50',
                  )}
                />
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => step(1)}
            aria-label="Next poster in the cascade"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/12 text-secondary transition hover:border-lav/45 hover:text-bone"
          >
            <ArrowRight size={15} />
          </button>
        </div>

        <motion.div
          key={active.id}
          initial={reduce ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-xl text-center"
        >
          <p className="flex items-center justify-center gap-2 text-[9px] uppercase tracking-[0.2em] text-tertiary">
            {scoreOf(active) && (
              <span className="flex items-center gap-1 text-bone">
                <Star size={9} className="text-ember" /> {scoreOf(active)}
              </span>
            )}
            {active.seasonYear && <span>{active.seasonYear}</span>}
            {formatLabel(active.format) && <span>{formatLabel(active.format)}</span>}
          </p>
          <h3 className="mt-1.5 font-display text-xl font-semibold leading-tight text-bone">
            {active.title.english || active.title.romaji}
          </h3>
          <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-relaxed text-tertiary">
            {plainText(active.description) || 'No synopsis on record.'}
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <Link
              to={`/anime/${active.id}`}
              className="flex h-9 items-center gap-2 rounded-full bg-bone px-4 text-[9px] font-semibold uppercase tracking-[0.16em] text-ink transition hover:bg-white"
            >
              Open record <ArrowUpRight size={11} />
            </Link>
            <SaveButton seed={seedFromAnime(active)} withLabel className="h-9" />
          </div>
        </motion.div>
      </div>
    </div>
  )
}
