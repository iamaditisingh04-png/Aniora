import { motion, useReducedMotion } from 'framer-motion'
import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '../../lib/cn'
import { plainText, episodeTotal, scoreOf, statusLabel } from '../../lib/format'
import { seedFromAnime, type AnimeSeed } from '../../lib/library'
import type { Anime } from '../../lib/types'
import { SaveButton } from '../ui/SaveButton'
import { ArrowRight, RotateCcw, Star } from '../ui/Icons'

interface SpinCardProps {
  anime: Anime
  className?: string
  year?: number | null
  studio?: string | null
}

/**
 * A collectible card that physically spins on its Y axis. Both faces are real
 * content, neither is mirrored, and the whole interaction is a labelled button
 * so it works with a keyboard and screen reader.
 */
export function SpinCard({ anime, className, year, studio }: SpinCardProps) {
  const reduce = useReducedMotion()
  const [flipped, setFlipped] = useState(false)
  const id = useId()
  const title = anime.title.english || anime.title.romaji
  const seed: AnimeSeed = seedFromAnime(anime)
  const synopsis = plainText(anime.description)
  const total = episodeTotal(anime)

  return (
    <div
      className={cn('relative [perspective:1400px]', className)}
      onPointerLeave={() => setFlipped(false)}
    >
      <motion.div
        className="relative h-full w-full [transform-style:preserve-3d]"
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={
          reduce ? { duration: 0 } : { type: 'spring', stiffness: 150, damping: 19, mass: 0.9 }
        }
      >
        {/* front */}
        <div
          className="poster-shell relative overflow-hidden rounded-[8px] border border-white/12 shadow-[0_30px_70px_-40px_rgba(0,0,0,0.95)] [backface-visibility:hidden]"
          aria-hidden={flipped}
        >
          <div className="aspect-[2/3] w-full">
            {anime.coverImage.extraLarge ? (
              <img
                src={anime.coverImage.extraLarge}
                alt={title}
                loading="lazy"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-plum text-lav/40">
                No artwork
              </div>
            )}
          </div>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-ink/20 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-4">
            <p className="line-clamp-2 font-display text-lg font-semibold leading-tight text-bone">
              {title}
            </p>
            <p className="mt-1.5 flex items-center gap-3 text-[9px] uppercase tracking-[0.16em] text-bone/45">
              {scoreOf(anime) && (
                <span className="flex items-center gap-1 text-bone/80">
                  <Star size={9} className="text-ember" /> {scoreOf(anime)}
                </span>
              )}
              {formatLabel(anime.format) && <span>{formatLabel(anime.format)}</span>}
            </p>
            <div className="mt-2 flex flex-wrap gap-1">
              {anime.genres.slice(0, 2).map((genre) => (
                <span
                  key={genre}
                  className="rounded-full border border-white/15 px-2 py-0.5 text-[8px] uppercase tracking-[0.14em] text-bone/55"
                >
                  {genre}
                </span>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setFlipped(true)}
            aria-label={`Spin ${title} to read its details`}
            aria-expanded={flipped}
            aria-controls={`spin-${id}`}
            className="absolute right-3 top-3 flex h-9 items-center gap-1.5 rounded-full border border-white/20 bg-ink/60 px-3 text-[8px] uppercase tracking-[0.16em] text-bone/80 backdrop-blur transition hover:border-lav/60 hover:text-bone"
          >
            <RotateCcw size={11} /> Spin
          </button>
        </div>

        {/* back */}
        <div
          id={`spin-${id}`}
          aria-hidden={!flipped}
          className="absolute inset-0 flex flex-col overflow-hidden rounded-[8px] border border-lav/25 bg-[linear-gradient(160deg,#1b1427_0%,#0b0910_60%)] p-4 shadow-[0_30px_80px_-40px_rgba(0,0,0,1)] [backface-visibility:hidden] [transform:rotateY(180deg)]"
        >
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-purple/25 blur-2xl" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[8px] uppercase tracking-[0.24em] text-lav/60">Collectible record</p>
              <p className="mt-1 line-clamp-2 font-display text-[15px] font-semibold leading-tight text-bone">
                {title}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setFlipped(false)}
              aria-label={`Return ${title} to the front`}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 text-bone/70 transition hover:border-lav/50 hover:text-bone"
            >
              <RotateCcw size={12} />
            </button>
          </div>

          <p className="mt-3 line-clamp-5 text-[10.5px] leading-relaxed text-bone/55">
            {synopsis || 'No synopsis on record.'}
          </p>

          <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-y border-white/[0.08] py-2.5 text-[9px]">
            <div>
              <dt className="uppercase tracking-[0.16em] text-bone/30">Released</dt>
              <dd className="mt-0.5 text-bone/75">{year ?? anime.seasonYear ?? '—'}</dd>
            </div>
            <div>
              <dt className="uppercase tracking-[0.16em] text-bone/30">Episodes</dt>
              <dd className="mt-0.5 text-bone/75">{total ?? '—'}</dd>
            </div>
            <div>
              <dt className="uppercase tracking-[0.16em] text-bone/30">Studio</dt>
              <dd className="mt-0.5 truncate text-bone/75">
                {studio ?? anime.studios?.nodes?.[0]?.name ?? '—'}
              </dd>
            </div>
            <div>
              <dt className="uppercase tracking-[0.16em] text-bone/30">Status</dt>
              <dd className="mt-0.5 text-bone/75">{statusLabel(anime.status) ?? '—'}</dd>
            </div>
          </dl>

          <div className="mt-auto flex flex-wrap items-center gap-2 pt-3">
            <Link
              to={`/anime/${anime.id}`}
              className="flex h-8 items-center gap-1.5 rounded-full bg-bone px-3.5 text-[8.5px] font-semibold uppercase tracking-[0.14em] text-ink transition hover:bg-white"
            >
              View details <ArrowRight size={10} />
            </Link>
            <SaveButton seed={seed} withLabel className="h-8 text-[8.5px]" />
          </div>
        </div>
      </motion.div>
    </div>
  )
}

function formatLabel(format: string | null | undefined) {
  if (!format) return null
  return format === 'MOVIE' ? 'Film' : format === 'TV' ? 'TV Series' : format
}
