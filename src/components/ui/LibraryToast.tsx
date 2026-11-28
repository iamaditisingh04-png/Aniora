import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useLibrary } from '../../lib/library'
import { Bookmark, Close, HeartFilled, RotateCcw, Trash } from './Icons'
import { SmartImage } from './SmartImage'

const ICONS = {
  added: Bookmark,
  status: Bookmark,
  favorite: HeartFilled,
  unfavorite: HeartFilled,
  removed: Trash,
  progress: Bookmark,
  reset: RotateCcw,
} as const

/** The quiet confirmation that follows every library action. */
export function LibraryToast() {
  const { notice, dismissNotice } = useLibrary()
  const reduce = useReducedMotion()
  const Icon = notice ? ICONS[notice.kind] : Bookmark

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[95] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-6 sm:items-end">
      <AnimatePresence mode="wait">
        {notice && (
          <motion.div
            key={notice.id}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 340, damping: 28 }}
            className="pointer-events-auto flex w-full max-w-[336px] items-center gap-3 rounded-[5px] border border-white/12 bg-[#0C0A12]/95 p-2.5 pr-2 shadow-[0_26px_60px_-26px_rgba(0,0,0,0.95)] backdrop-blur-xl"
            role="status"
            aria-live="polite"
          >
            <span className="relative h-11 w-8 shrink-0 overflow-hidden rounded-[2px]">
              <SmartImage src={notice.cover} alt="" className="h-full w-full" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-[8px] uppercase tracking-[0.2em] text-lav/80">
                <Icon size={9} /> {notice.message}
              </span>
              <span className="mt-1 block truncate text-[11.5px] text-bone/80">{notice.title}</span>
            </span>
            <button
              type="button"
              onClick={dismissNotice}
              aria-label="Dismiss notification"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-bone/30 transition hover:text-bone/80"
            >
              <Close size={12} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
