import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '../../lib/cn'
import { toCard } from '../../lib/card'
import { formatLabel } from '../../lib/format'
import type { Anime, LibraryEntry, RelatedNode } from '../../lib/types'
import { SmartImage } from '../ui/SmartImage'
import { FavoriteButton } from '../ui/FavoriteButton'
import { SaveButton } from '../ui/SaveButton'
import { Tilt } from '../ui/Tilt'
import { ArrowUpRight, Star } from '../ui/Icons'

interface AnimeCardProps {
  anime: Anime | RelatedNode | LibraryEntry
  className?: string
  eager?: boolean
  rank?: number
  showSave?: boolean
  width?: string
}

const EASE = [0.22, 1, 0.36, 1] as const

export function AnimeCard({
  anime,
  className,
  eager = false,
  rank,
  showSave = true,
  width,
}: AnimeCardProps) {
  const card = toCard(anime)
  const meta = [
    card.year ? String(card.year) : null,
    formatLabel(card.format),
    card.episodes ? `${card.episodes} eps` : null,
  ]
    .filter(Boolean)
    .join(' · ')
  const synopsis = card.synopsis.length > 200 ? `${card.synopsis.slice(0, 200)}…` : card.synopsis

  return (
    <motion.article
      className={cn('group relative', width, className)}
      initial="rest"
      whileHover="hover"
      whileFocus="hover"
      animate="rest"
    >
      <Link to={`/anime/${card.id}`} className="block focus-visible:outline-offset-4">
        <Tilt max={6} className="poster-shell rounded-[4px]">
          <div className="relative aspect-[2/3] w-full overflow-hidden">
            <SmartImage
              src={card.cover}
              fallbackSrc={card.backupCover}
              alt={card.title}
              className="h-full w-full"
              imgClassName="transition-transform duration-[1.2s] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.07]"
              eager={eager}
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-ink/10 to-transparent opacity-90" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-ink/40 via-transparent to-transparent" />

            {/* cinematic hover reveal */}
            <motion.div
              variants={{
                rest: { opacity: 0 },
                hover: { opacity: 1, transition: { duration: 0.35, ease: EASE } },
              }}
              className="pointer-events-none absolute inset-0 z-[6] hidden flex-col justify-end bg-gradient-to-t from-ink via-ink/85 to-ink/25 p-3 md:flex"
            >
              <motion.p
                variants={{
                  rest: { y: 14, opacity: 0 },
                  hover: { y: 0, opacity: 1, transition: { duration: 0.5, ease: EASE } },
                }}
                className="line-clamp-5 text-[9.5px] leading-relaxed text-bone/70"
              >
                {synopsis || 'Open the record for the full story, genres and episodes.'}
              </motion.p>
              {card.genres.length > 0 && (
                <motion.div
                  variants={{
                    rest: { y: 12, opacity: 0 },
                    hover: { y: 0, opacity: 1, transition: { duration: 0.5, delay: 0.05, ease: EASE } },
                  }}
                  className="mt-2 flex flex-wrap gap-1"
                >
                  {card.genres.slice(0, 3).map((genre) => (
                    <span
                      key={genre}
                      className="rounded-full border border-white/15 px-2 py-0.5 text-[7.5px] uppercase tracking-[0.14em] text-bone/55"
                    >
                      {genre}
                    </span>
                  ))}
                </motion.div>
              )}
              <motion.span
                variants={{
                  rest: { y: 10, opacity: 0 },
                  hover: { y: 0, opacity: 1, transition: { duration: 0.5, delay: 0.1, ease: EASE } },
                }}
                className="mt-2.5 flex items-center gap-1.5 text-[8px] font-semibold uppercase tracking-[0.2em] text-lav"
              >
                Open record <ArrowUpRight size={10} />
              </motion.span>
            </motion.div>

            {card.score && (
              <div className="absolute left-2.5 top-2.5 z-[8] flex items-center gap-1 rounded-full border border-white/12 bg-ink/55 px-2 py-1 text-[10px] font-semibold tracking-wide text-bone/90 backdrop-blur-md">
                <Star size={10} className="text-ember" />
                {(card.score / 10).toFixed(1)}
              </div>
            )}

            {rank != null && (
              <span className="pointer-events-none absolute bottom-0.5 right-2 z-[8] font-display text-[2.9rem] font-bold leading-[0.8] tracking-tighter text-bone/25 mix-blend-screen">
                {String(rank).padStart(2, '0')}
              </span>
            )}
          </div>
        </Tilt>
      </Link>

      {showSave && (
        <div className="absolute right-2.5 top-2.5 z-[9] flex flex-col items-end gap-1.5 opacity-0 transition-opacity duration-300 focus-within:opacity-100 group-hover:opacity-100 max-md:opacity-100">
          <SaveButton seed={card.seed} />
          <FavoriteButton seed={card.seed} size="sm" />
        </div>
      )}

      <div className="mt-3 flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <Link
            to={`/anime/${card.id}`}
            className="block truncate text-[12.5px] font-medium text-bone/85 transition-colors hover:text-lav"
          >
            {card.title}
          </Link>
          <p className="mt-1 flex items-center gap-1.5 truncate text-[9.5px] uppercase tracking-[0.16em] text-bone/35">
            {meta || card.genres[0] || 'Anime'}
          </p>
        </div>
        {card.score && (
          <span className="mt-0.5 hidden shrink-0 items-center gap-1 rounded-full bg-white/[0.05] px-1.5 py-0.5 text-[9px] font-medium text-bone/60 sm:flex">
            <Star size={8} className="text-ember" />
            {(card.score / 10).toFixed(1)}
          </span>
        )}
      </div>
    </motion.article>
  )
}

/** Landscape card for seasonal / continue-watching rows. */
export function WideCard({
  anime,
  className,
  footer,
  eager = false,
}: {
  anime: Anime | RelatedNode | LibraryEntry
  className?: string
  footer?: ReactNode
  eager?: boolean
}) {
  const card = toCard(anime)
  return (
    <motion.article
      className={cn(
        'group relative overflow-hidden rounded-[4px] border border-white/[0.07] bg-charcoal/60',
        className,
      )}
      whileHover={{ y: -3 }}
      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
    >
      <Link to={`/anime/${card.id}`} className="block">
        <div className="relative aspect-[16/9] w-full overflow-hidden">
          <SmartImage
            src={card.banner ?? card.cover}
            fallbackSrc={card.backupCover}
            alt={card.title}
            className="h-full w-full"
            imgClassName="opacity-90 transition-transform duration-[1.4s] group-hover:scale-[1.06]"
            eager={eager}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/55 to-ink/10" />
          <div className="absolute inset-0 bg-gradient-to-r from-ink/70 via-transparent to-transparent" />
          <div className="absolute inset-x-4 bottom-3.5">
            <p className="line-clamp-2 font-display text-[15px] font-semibold leading-tight tracking-[-0.01em] text-bone">
              {card.title}
            </p>
            <p className="mt-1 text-[9.5px] uppercase tracking-[0.22em] text-bone/45">
              {[card.year, formatLabel(card.format), card.score ? `${(card.score / 10).toFixed(1)} ★` : null]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        </div>
      </Link>
      {footer && <div className="px-4 pb-4 pt-3">{footer}</div>}
    </motion.article>
  )
}
