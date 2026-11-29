
import { motion, useReducedMotion } from 'framer-motion'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { cn } from '../../lib/cn'
import { useLibrary, type AnimeSeed } from '../../lib/library'
import { useAuth } from '../../lib/auth'
import { Heart, HeartFilled } from './Icons'

interface FavoriteButtonProps {
  seed: AnimeSeed
  className?: string
  withLabel?: boolean
  tone?: 'dark' | 'light'
  size?: 'sm' | 'md'
}

const SPARKS = [0, 1, 2, 3, 4]

/** Animated favorite toggle — available only to signed-in users. */
export function FavoriteButton({
  seed,
  className,
  withLabel = false,
  tone = 'dark',
  size = 'md',
}: FavoriteButtonProps) {
  const { isFavorite, toggleFavorite } = useLibrary()
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const active = isFavorite(seed.id)
  const [burst, setBurst] = useState(0)
  const reduce = useReducedMotion()

  const handleFavorite = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()

    if (loading) return

    if (!user) {
      navigate('/login')
      return
    }

    const next = toggleFavorite(seed)
    if (next) setBurst((value) => value + 1)
  }

  return (
    <motion.button
      type="button"
      onClick={handleFavorite}
      whileTap={reduce ? undefined : { scale: 0.86 }}
      aria-pressed={active}
      aria-label={
        active
          ? `Remove ${seed.title.romaji} from favorites`
          : 'Sign in to add to favorites'
      }
      className={cn(
        'group/fav relative inline-flex shrink-0 items-center gap-2 rounded-full border text-[9.5px] font-semibold uppercase tracking-[0.16em] backdrop-blur-md transition-colors duration-300',
        size === 'sm'
          ? 'h-7 w-7 justify-center'
          : withLabel
            ? 'h-9 px-3.5'
            : 'h-9 w-9 justify-center',
        active
          ? 'border-lav/45 bg-lav/12 text-lav'
          : tone === 'dark'
            ? 'border-white/15 bg-ink/45 text-secondary hover:border-lav/45 hover:text-bone'
            : 'border-ink/20 bg-bone/85 text-ink/70 hover:bg-bone hover:text-ink',
        className,
      )}
      disabled={loading}
    >
      <motion.span
        key={active ? 'on' : 'off'}
        initial={reduce ? false : { scale: 0.55 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 460, damping: 17 }}
        className="relative flex items-center justify-center"
      >
        {active
          ? <HeartFilled size={size === 'sm' ? 12 : 14} />
          : <Heart size={size === 'sm' ? 12 : 14} />}

        {active && burst > 0 && !reduce && (
          <span key={burst} aria-hidden className="pointer-events-none absolute inset-0">
            {SPARKS.map((index) => {
              const angle = (index / SPARKS.length) * Math.PI * 2
              return (
                <motion.span
                  key={index}
                  className="absolute left-1/2 top-1/2 h-[2.5px] w-[2.5px] rounded-full bg-lav"
                  initial={{ x: 0, y: 0, opacity: 0.9, scale: 1 }}
                  animate={{
                    x: Math.cos(angle) * 15,
                    y: Math.sin(angle) * 15,
                    opacity: 0,
                    scale: 0.4,
                  }}
                  transition={{ duration: 0.55, ease: 'easeOut' }}
                />
              )
            })}
          </span>
        )}
      </motion.span>

      {withLabel && (
        <span>
          {active ? 'Favorited' : 'Favorite'}
        </span>
      )}
    </motion.button>
  )
}
