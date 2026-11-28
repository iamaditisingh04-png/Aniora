import { motion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { useLockBodyScroll } from '../../lib/useLockBodyScroll'
import { ArrowUpRight, Close, Play } from './Icons'

interface TrailerModalProps {
  open: boolean
  onClose: () => void
  trailerId: string | null
  site: string | null
  title: string
}

export function TrailerModal({ open, onClose, trailerId, site, title }: TrailerModalProps) {
  useLockBodyScroll(open)
  const dialogRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    const previouslyFocused = document.activeElement as HTMLElement | null
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
        return
      }
      if (event.key !== 'Tab' || !dialogRef.current) return
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])',
      )
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    dialogRef.current?.querySelector<HTMLElement>('button[aria-label="Close"]')?.focus()
    return () => {
      window.removeEventListener('keydown', onKey)
      previouslyFocused?.focus?.()
    }
  }, [open, onClose])

  const isYouTube = site === 'youtube' && trailerId
  const embed = isYouTube
    ? `https://www.youtube-nocookie.com/embed/${trailerId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`
    : null
  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} trailer`)}`

  if (!open) return null

  return (
    <motion.div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 sm:p-8"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="dialog"
      aria-modal="true"
      aria-label={`${title} trailer`}
    >
      <motion.button
        aria-label="Close trailer"
        className="absolute inset-0 cursor-default bg-ink/85 backdrop-blur-xl"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
      />

      <motion.div
        ref={dialogRef}
        className="relative z-10 w-full max-w-5xl overflow-hidden rounded-md border border-white/[0.1] bg-[#0c0912] p-4 shadow-[0_60px_140px_-50px_rgba(0,0,0,0.95)] md:p-6"
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.98 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="mb-4 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="eyebrow mb-1.5">Trailer</p>
            <h3 className="truncate font-serif text-xl italic text-bone/90 sm:text-2xl">{title}</h3>
          </div>
          <button
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 text-bone/70 transition hover:border-lav/50 hover:text-bone"
            aria-label="Close"
          >
            <Close size={16} />
          </button>
        </div>

        <div className="relative aspect-video w-full overflow-hidden rounded-sm border border-white/[0.08] bg-black">
          {embed ? (
            <iframe
              src={embed}
              title={`${title} trailer`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="absolute inset-0 h-full w-full"
            />
          ) : (
            <div
              className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center"
              style={{
                background:
                  'radial-gradient(90% 110% at 50% 0%, rgba(107,74,143,0.28), #0a0810 70%)',
              }}
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 text-lav/70">
                <Play size={16} />
              </span>
              <div>
                <p className="font-serif text-2xl italic text-bone/85">No trailer on record.</p>
                <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-bone/40">
                  AniList does not list a preview video for {title}. The official trailer still
                  exists out there.
                </p>
              </div>
              <a
                href={searchUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex h-10 items-center gap-2 rounded-full bg-bone px-5 text-[10px] font-semibold uppercase tracking-[0.18em] text-ink transition hover:bg-white"
              >
                Find it on YouTube <ArrowUpRight size={13} />
              </a>
            </div>
          )}
        </div>

        <p className="mt-3 text-[9px] uppercase tracking-[0.2em] text-bone/25">
          Preview hosted by YouTube · {isYouTube ? 'official AniList trailer' : 'search fallback'}
        </p>
      </motion.div>
    </motion.div>
  )
}
