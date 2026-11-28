import { motion, useReducedMotion } from 'framer-motion'
import { useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '../../lib/cn'
import type { AnimeSeed } from '../../lib/library'
import { formatLabel } from '../../lib/format'
import { SmartImage } from '../ui/SmartImage'
import { SaveButton } from '../ui/SaveButton'
import { Star } from '../ui/Icons'

interface FocusCardProps {
  seed?: AnimeSeed
  href: string
  title: string
  cover: string | null
  score?: number | null
  year?: number | null
  format?: string | null
  genres?: string[]
  focused?: boolean
  dimmed?: boolean
  onFocusChange?: (focused: boolean) => void
  showSave?: boolean
  className?: string
}

/**
 * A poster whose whole card is the focus target: the artwork zooms, a light
 * follows the pointer, metadata reveals, and neighbouring cards recede.
 * Touch gets a first-tap focus so a horizontal rail never navigates by accident.
 */
export function FocusCard({
  seed,
  href,
  title,
  cover,
  score,
  year,
  format,
  genres = [],
  focused = false,
  dimmed = false,
  onFocusChange,
  showSave = false,
  className,
}: FocusCardProps) {
  const reduce = useReducedMotion()
  const shellRef = useRef<HTMLDivElement>(null)
  const [armed, setArmed] = useState(false)

  const handlePointer = (event: React.PointerEvent<HTMLDivElement>) => {
    if (reduce || event.pointerType === 'touch') return
    const node = shellRef.current
    if (!node) return
    const rect = node.getBoundingClientRect()
    node.style.setProperty('--focus-x', `${((event.clientX - rect.left) / rect.width) * 100}%`)
    node.style.setProperty('--focus-y', `${((event.clientY - rect.top) / rect.height) * 100}%`)
  }

  const meta = [year ? String(year) : null, formatLabel(format)].filter(Boolean).join(' · ')

  return (
    <motion.article
      className={cn('group relative', className)}
      animate={reduce ? undefined : { scale: focused ? 1.035 : dimmed ? 0.975 : 1, opacity: dimmed ? 0.58 : 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 26 }}
      onMouseEnter={() => onFocusChange?.(true)}
      onMouseLeave={() => onFocusChange?.(false)}
      onFocus={() => onFocusChange?.(true)}
      onBlur={() => onFocusChange?.(false)}
      style={{ zIndex: focused ? 5 : 1 }}
    >
      <Link
        to={href}
        aria-label={`Open ${title}`}
        className="block rounded-[5px] focus-visible:outline-offset-4"
        onClick={(event) => {
          if (window.matchMedia('(pointer: coarse)').matches && !armed) {
            event.preventDefault()
            setArmed(true)
            onFocusChange?.(true)
          }
        }}
      >
        <div
          ref={shellRef}
          onPointerMove={handlePointer}
          className={cn(
            'poster-shell relative overflow-hidden rounded-[5px] transition-shadow duration-500',
            focused
              ? 'shadow-[0_36px_70px_-32px_rgba(0,0,0,0.95),0_0_0_1px_rgba(203,185,232,0.35)]'
              : 'shadow-[0_18px_40px_-28px_rgba(0,0,0,0.9)]',
          )}
        >
          <div className="aspect-[2/3] w-full overflow-hidden">
            <SmartImage
              src={cover}
              alt={title}
              className="h-full w-full"
              imgClassName="transition-transform duration-[1.1s] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.08] group-focus-visible:scale-[1.08]"
            />
          </div>

          {/* pointer-following light */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100 group-focus-visible:opacity-100"
            style={{
              background:
                'radial-gradient(180px circle at var(--focus-x, 50%) var(--focus-y, 30%), rgba(203,185,232,0.20), transparent 70%)',
            }}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-ink/15 to-transparent opacity-90" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-ink/95 to-transparent" />

          <div className="absolute inset-x-0 bottom-0 p-3">
            {score != null && (
              <span className="mb-1.5 inline-flex items-center gap-1 rounded-full border border-white/12 bg-ink/55 px-2 py-0.5 text-[9px] text-bone/85 backdrop-blur">
                <Star size={8} className="text-ember" /> {(score / 10).toFixed(1)}
              </span>
            )}
            <p className="line-clamp-2 font-display text-[12.5px] font-semibold leading-tight text-bone">
              {title}
            </p>
            <div className="mt-1 max-h-0 overflow-hidden opacity-0 transition-all duration-500 group-hover:max-h-16 group-hover:opacity-100 group-focus-visible:max-h-16 group-focus-visible:opacity-100">
              <p className="text-[8.5px] uppercase tracking-[0.16em] text-bone/45">
                {meta || 'Anime'}
              </p>
              {genres.length > 0 && (
                <p className="mt-1 line-clamp-1 text-[8.5px] uppercase tracking-[0.14em] text-lav/65">
                  {genres.slice(0, 2).join(' · ')}
                </p>
              )}
            </div>
          </div>

          {armed && (
            <span className="absolute right-2 top-2 rounded-full border border-lav/40 bg-ink/70 px-2 py-0.5 text-[7.5px] uppercase tracking-[0.14em] text-lav backdrop-blur">
              Tap again
            </span>
          )}
        </div>
      </Link>

      {showSave && seed && (
        <div className="absolute right-2 top-2 z-10">
          <SaveButton seed={seed} />
        </div>
      )}
    </motion.article>
  )
}

/** Coordinates focus so only one card lifts while the rest recede. */
export function FocusGrid({
  children,
  className,
}: {
  children: (state: { focused: boolean; dimmed: boolean; onFocusChange: (value: boolean) => void }) => ReactNode
  className?: string
}) {
  const [activeId, setActiveId] = useState<string | null>(null)
  return (
    <div className={cn('grid gap-4', className)}>
      {children({
        focused: activeId != null,
        dimmed: false,
        onFocusChange: (value) => setActiveId(value ? 'active' : null),
      })}
    </div>
  )
}
