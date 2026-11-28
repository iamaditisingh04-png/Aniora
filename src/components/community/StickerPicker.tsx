import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { cn } from '../../lib/cn'
import { communityApi, type Sticker } from '../../lib/communityApi'
import { Close, Sparkle, Star } from '../ui/Icons'

const STICKER_CATEGORIES = ['Funny', 'Emotional', 'Hype', 'Shocked', 'Sad', 'Legendary'] as const

/** Original glyph artwork — no third-party character art is used anywhere. */
export function StickerGlyph({
  sticker,
  size = 'md',
  className,
}: {
  sticker: Pick<Sticker, 'glyph' | 'name' | 'color'>
  size?: 'sm' | 'md' | 'lg'
  className?: string
}) {
  return (
    <span
      role="img"
      aria-label={sticker.name}
      title={sticker.name}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full border border-white/15 bg-gradient-to-br font-display leading-none text-bone shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]',
        sticker.color,
        size === 'sm' && 'h-7 w-7 text-[13px]',
        size === 'md' && 'h-10 w-10 text-lg',
        size === 'lg' && 'h-14 w-14 text-2xl',
        className,
      )}
    >
      {sticker.glyph}
    </span>
  )
}

export function StickerPicker({
  open,
  onClose,
  onPick,
  title = 'Send a sticker',
}: {
  open: boolean
  onClose: () => void
  onPick: (sticker: Sticker) => void
  title?: string
}) {
  const [stickers, setStickers] = useState<Sticker[]>([])
  const [favorites, setFavorites] = useState<string[]>([])
  const [category, setCategory] = useState<string>('Hype')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open) return
    setLoading(true)
    communityApi
      .stickers()
      .then((payload) => {
        setStickers(payload.stickers)
        setFavorites(payload.favorites)
      })
      .catch(() => setStickers([]))
      .finally(() => setLoading(false))
  }, [open])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    if (open) window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const visible = useMemo(
    () => stickers.filter((sticker) => sticker.category === category),
    [stickers, category],
  )

  const toggleFavorite = async (sticker: Sticker) => {
    setFavorites((current) =>
      current.includes(sticker.id) ? current.filter((id) => id !== sticker.id) : [...current, sticker.id],
    )
    await communityApi.favoriteSticker(sticker.id).catch(() => undefined)
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/75 p-3 backdrop-blur-md sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          role="presentation"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            onClick={(event) => event.stopPropagation()}
            initial={{ y: 28, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 18, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="glass w-full max-w-lg rounded-[8px] p-4 sm:p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">ANIORA reactions</p>
                <h2 className="mt-1.5 font-display text-xl font-semibold text-bone">{title}</h2>
                <p className="mt-1 text-[10.5px] leading-relaxed text-bone/35">
                  Original in-house sticker art. Favorites are saved to your account.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close sticker picker"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/12 text-bone/55 hover:text-bone"
              >
                <Close size={14} />
              </button>
            </div>

            <div className="no-scrollbar mt-4 flex gap-1 overflow-x-auto pb-1">
              {STICKER_CATEGORIES.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setCategory(item)}
                  className={cn(
                    'shrink-0 rounded-full border px-3 py-1.5 text-[9px] uppercase tracking-[0.16em] transition',
                    category === item
                      ? 'border-lav/45 bg-lav/10 text-lav'
                      : 'border-white/10 text-bone/40 hover:text-bone/75',
                  )}
                >
                  {item}
                </button>
              ))}
            </div>

            {loading ? (
              <p className="flex items-center gap-2 py-10 text-[11px] text-bone/35">
                <Sparkle size={12} className="animate-spin text-lav/60" /> Loading the sticker book…
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-6">
                {visible.map((sticker) => (
                  <div key={sticker.id} className="group relative">
                    <button
                      type="button"
                      onClick={() => {
                        onPick(sticker)
                        onClose()
                      }}
                      className="flex w-full flex-col items-center gap-1.5 rounded-sm border border-white/[0.07] p-2 transition hover:border-lav/35 hover:bg-white/[0.04]"
                    >
                      <StickerGlyph sticker={sticker} size="lg" className="transition group-hover:scale-105" />
                      <span className="line-clamp-1 text-center text-[8px] uppercase tracking-[0.1em] text-bone/40">
                        {sticker.name}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={favorites.includes(sticker.id) ? 'Remove from favorites' : 'Add to favorites'}
                      onClick={() => void toggleFavorite(sticker)}
                      className={cn(
                        'absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-ink/70 transition',
                        favorites.includes(sticker.id) ? 'text-ember' : 'text-bone/20 hover:text-bone/60',
                      )}
                    >
                      <Star size={9} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
