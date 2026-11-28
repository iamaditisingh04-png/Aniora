import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { formatLabel, plainText, scoreOf, statusLabel } from '../../lib/format'
import { seedFromAnime } from '../../lib/library'
import type { Recommendation } from '../../lib/recommend'
import { ArrowRight, Check, Star } from '../ui/Icons'
import { SaveButton } from '../ui/SaveButton'
import { SmartImage } from '../ui/SmartImage'
import { Tilt } from '../ui/Tilt'

const EASE = [0.22, 1, 0.36, 1] as const

/** A single match: the evidence, not just a poster. */
export function MoodResultCard({ rec, index }: { rec: Recommendation; index: number }) {
  const anime = rec.anime
  const title = anime.title.english || anime.title.romaji
  const synopsis = plainText(anime.description)
  const meta = [
    scoreOf(anime) ? `${scoreOf(anime)} / 10` : null,
    anime.seasonYear ? String(anime.seasonYear) : null,
    formatLabel(anime.format),
    anime.episodes ? `${anime.episodes} eps` : null,
    statusLabel(anime.status),
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <motion.article
      variants={{
        hidden: { opacity: 0, y: 22, scale: 0.985 },
        show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.6, ease: EASE } },
      }}
      className="group relative grid gap-4 rounded-[5px] border border-white/[0.08] bg-charcoal/40 p-3 transition-colors duration-500 hover:border-lav/25 sm:grid-cols-[128px_minmax(0,1fr)]"
    >
      <Link to={`/anime/${anime.id}`} className="block">
        <Tilt max={6} className="poster-shell overflow-hidden rounded-[3px]">
          <div className="relative aspect-[2/3] w-full overflow-hidden">
            <SmartImage
              src={anime.coverImage.extraLarge}
              fallbackSrc={anime.coverImage.large}
              alt={title}
              className="h-full w-full"
              imgClassName="transition-transform duration-[1.2s] group-hover:scale-[1.06]"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/80 via-transparent to-transparent" />
            <span className="absolute left-2 top-2 flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-ink/55 font-display text-[11px] font-semibold text-bone/90 backdrop-blur-md">
              {String(index + 1).padStart(2, '0')}
            </span>
          </div>
        </Tilt>
      </Link>

      <div className="flex min-w-0 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[8px] uppercase tracking-[0.24em] text-lav-dim">
              <span className="h-1 w-1 rounded-full bg-lav" /> {rec.match}% match
            </p>
            <Link
              to={`/anime/${anime.id}`}
              className="mt-1.5 block font-display text-[15px] font-semibold leading-tight tracking-[-0.01em] text-bone transition hover:text-lav"
            >
              {title}
            </Link>
            <p className="mt-1 flex items-center gap-1.5 text-[9px] uppercase tracking-[0.16em] text-bone/35">
              {scoreOf(anime) && <Star size={9} className="text-ember" />}
              {meta}
            </p>
          </div>
          <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-lav/25 bg-lav/[0.06]">
            <svg viewBox="0 0 44 44" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden>
              <circle cx="22" cy="22" r="19" fill="none" stroke="rgba(243,237,247,0.1)" strokeWidth="1.5" />
              <motion.circle
                cx="22"
                cy="22"
                r="19"
                fill="none"
                stroke="#CBB9E8"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 19}
                initial={{ strokeDashoffset: 2 * Math.PI * 19 }}
                whileInView={{ strokeDashoffset: 2 * Math.PI * 19 * (1 - rec.match / 100) }}
                viewport={{ once: true }}
                transition={{ duration: 1.1, delay: 0.15, ease: EASE }}
              />
            </svg>
            <span className="font-display text-[11px] font-semibold text-lav">{rec.match}</span>
          </div>
        </div>

        {anime.genres.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {anime.genres.slice(0, 4).map((genre) => (
              <span
                key={genre}
                className="rounded-full border border-white/10 px-2 py-0.5 text-[7.5px] uppercase tracking-[0.14em] text-bone/45"
              >
                {genre}
              </span>
            ))}
          </div>
        )}

        <p className="mt-2.5 line-clamp-3 text-[10.5px] leading-relaxed text-bone/45">
          {synopsis || 'The archive holds this one without a synopsis — open the record for the full story.'}
        </p>

        <div className="mt-3 space-y-1 border-t border-white/[0.07] pt-2.5">
          <p className="text-[7.5px] uppercase tracking-[0.22em] text-lav-dim">Why this matches</p>
          {rec.reasons.map((reason) => (
            <p key={reason} className="flex gap-1.5 text-[10px] leading-snug text-bone/50">
              <Check size={9} className="mt-0.5 shrink-0 text-lav/70" />
              {reason}
            </p>
          ))}
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-2 pt-3.5">
          <SaveButton seed={seedFromAnime(anime)} withLabel />
          <Link
            to={`/anime/${anime.id}`}
            className="group/btn inline-flex h-9 items-center gap-2 rounded-full px-3 text-[9px] uppercase tracking-[0.18em] text-bone/55 transition hover:text-bone"
          >
            View details
            <ArrowRight size={11} className="transition-transform duration-300 group-hover/btn:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </motion.article>
  )
}
