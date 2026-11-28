import { motion } from 'framer-motion'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '../../lib/cn'
import { useLibrary, type AnimeSeed } from '../../lib/library'
import { STATUS_META, STATUS_ORDER } from '../../lib/status'
import type { LibraryStatus } from '../../lib/types'
import { Bookmark, BookmarkFilled, Check, ChevronDown, Close, Heart, HeartFilled, Trash } from './Icons'

interface SaveButtonProps {
  seed: AnimeSeed
  className?: string
  withLabel?: boolean
  tone?: 'dark' | 'light'
}

interface Placement {
  left: number
  width: number
  above: boolean
  anchor: number
}

const PANEL_WIDTH = 268

/**
 * Library control: opens a shelf picker so a title is never dropped into a
 * default category by accident. Duplicates resolve to a status change.
 */
export function SaveButton({ seed, className, withLabel = false, tone = 'dark' }: SaveButtonProps) {
  const { getEntry, add, setStatus, remove, toggleFavorite } = useLibrary()
  const entry = getEntry(seed.id)
  const saved = Boolean(entry)
  const favorite = Boolean(entry?.favorite)
  const [open, setOpen] = useState(false)
  const [placement, setPlacement] = useState<Placement>({
    left: 12,
    width: PANEL_WIDTH,
    above: false,
    anchor: 0,
  })
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  const place = useCallback(() => {
    const element = buttonRef.current
    if (!element) return
    const rect = element.getBoundingClientRect()
    const maxLeft = Math.max(12, window.innerWidth - PANEL_WIDTH - 12)
    const left = Math.min(Math.max(12, rect.right - PANEL_WIDTH), maxLeft)
    const above = window.innerHeight - rect.bottom < 350 && rect.top > 360
    setPlacement({
      left,
      width: PANEL_WIDTH,
      above,
      anchor: above ? window.innerHeight - rect.top + 8 : rect.bottom + 8,
    })
  }, [])

  useLayoutEffect(() => {
    if (!open) return
    place()
    const onShift = () => place()
    window.addEventListener('scroll', onShift, true)
    window.addEventListener('resize', onShift)
    return () => {
      window.removeEventListener('scroll', onShift, true)
      window.removeEventListener('resize', onShift)
    }
  }, [open, place])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (panelRef.current?.contains(target) || buttonRef.current?.contains(target)) return
      setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const choose = (status: LibraryStatus) => {
    if (entry) setStatus(seed, status)
    else add(seed, status)
    setOpen(false)
  }

  const panel =
    open && typeof document !== 'undefined'
      ? createPortal(
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-label={`Library status for ${seed.title.romaji}`}
            initial={{ opacity: 0, scale: 0.96, y: placement.above ? 6 : -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            style={{
              position: 'fixed',
              left: placement.left,
              width: placement.width,
              zIndex: 130,
              ...(placement.above ? { bottom: placement.anchor } : { top: placement.anchor }),
            }}
            className="overflow-hidden rounded-[6px] border border-white/12 bg-[#0C0A12]/97 p-1.5 shadow-[0_34px_80px_-34px_rgba(0,0,0,0.98)] backdrop-blur-xl"
          >
            <div className="flex items-center justify-between px-2 pb-1.5 pt-1">
              <p className="text-[8px] uppercase tracking-[0.24em] text-bone/35">
                {saved ? 'In your library' : 'Add to library'}
              </p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close library menu"
                className="flex h-5 w-5 items-center justify-center rounded-full text-bone/30 transition hover:text-bone/80"
              >
                <Close size={11} />
              </button>
            </div>

            <div className="space-y-0.5" role="menu" aria-label="Shelves">
              {STATUS_ORDER.map((status) => {
                const meta = STATUS_META[status]
                const active = entry?.status === status
                return (
                  <button
                    key={status}
                    type="button"
                    role="menuitemradio"
                    aria-checked={active}
                    onClick={() => choose(status)}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-[4px] px-2 py-1.5 text-left transition',
                      active ? 'bg-white/[0.07]' : 'hover:bg-white/[0.05]',
                    )}
                  >
                    <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', meta.dot)} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[10px] uppercase tracking-[0.12em] text-bone/80">
                        {meta.label}
                      </span>
                      <span className="mt-0.5 block text-[9px] leading-snug text-bone/35">{meta.line}</span>
                    </span>
                    {active && <Check size={12} className="shrink-0 text-lav" />}
                  </button>
                )
              })}
            </div>

            <div className="mt-1.5 space-y-0.5 border-t border-white/[0.08] pt-1.5">
              <button
                type="button"
                onClick={() => toggleFavorite(seed)}
                className="flex w-full items-center gap-2.5 rounded-[4px] px-2 py-1.5 text-left transition hover:bg-white/[0.05]"
              >
                <span
                  className={cn(
                    'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border',
                    favorite ? 'border-lav/40 text-lav' : 'border-white/12 text-bone/40',
                  )}
                >
                  {favorite ? <HeartFilled size={11} /> : <Heart size={11} />}
                </span>
                <span className="flex-1 text-[9.5px] uppercase tracking-[0.14em] text-bone/65">
                  {favorite ? 'In favorites' : 'Mark as favorite'}
                </span>
                {favorite && <Check size={11} className="text-lav/70" />}
              </button>

              {saved && (
                <button
                  type="button"
                  onClick={() => {
                    remove(seed.id)
                    setOpen(false)
                  }}
                  className="flex w-full items-center gap-2.5 rounded-[4px] px-2 py-1.5 text-left text-bone/35 transition hover:bg-red-400/[0.07] hover:text-red-300/80"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                    <Trash size={11} />
                  </span>
                  <span className="text-[9.5px] uppercase tracking-[0.14em]">Remove from library</span>
                </button>
              )}
            </div>
          </motion.div>,
          document.body,
        )
      : null

  return (
    <>
      <motion.button
        ref={buttonRef}
        type="button"
        onClick={(event) => {
          event.preventDefault()
          event.stopPropagation()
          setOpen((value) => !value)
        }}
        whileTap={{ scale: 0.94 }}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={saved ? `Library status: ${STATUS_META[entry!.status].label}` : 'Add to library'}
        className={cn(
          'group/save inline-flex items-center gap-2 rounded-full border text-[10px] font-semibold uppercase tracking-[0.16em] backdrop-blur-md transition-colors duration-300',
          withLabel ? 'h-9 px-3.5' : 'h-9 w-9 justify-center',
          saved
            ? 'border-lav/45 bg-lav/15 text-lav'
            : tone === 'dark'
              ? 'border-white/15 bg-ink/45 text-bone/75 hover:border-lav/45 hover:text-bone'
              : 'border-ink/20 bg-bone/85 text-ink hover:bg-bone',
          className,
        )}
      >
        <motion.span
          key={saved ? 'on' : 'off'}
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 420, damping: 22 }}
          className="flex items-center"
        >
          {saved ? <BookmarkFilled size={14} /> : <Bookmark size={14} />}
        </motion.span>
        {withLabel && (
          <span className="whitespace-nowrap">
            {saved ? STATUS_META[entry!.status].short : 'Add to library'}
          </span>
        )}
        {withLabel && (
          <ChevronDown
            size={10}
            className={cn('opacity-45 transition-transform duration-300', open && 'rotate-180')}
          />
        )}
      </motion.button>
      {panel}
    </>
  )
}

/** Episode progress bar used on cards, the library and detail pages. */
export function ProgressBar({
  current,
  total,
  className,
  showLabel = false,
}: {
  current: number
  total: number | null
  className?: string
  showLabel?: boolean
}) {
  const pct = total && total > 0 ? Math.min(100, Math.round((current / total) * 100)) : current > 0 ? 8 : 0
  return (
    <div className={cn('w-full', className)}>
      <div className="h-[3px] w-full overflow-hidden rounded-full bg-white/12">
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-grape to-lav"
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
      {showLabel && (
        <div className="mt-2 flex justify-between text-[10px] uppercase tracking-[0.2em] text-bone/40">
          <span className="flex items-center gap-1.5">
            <Check size={11} /> {pct}%
          </span>
          <span>
            {current}
            {total ? ` / ${total}` : ''} eps
          </span>
        </div>
      )}
    </div>
  )
}
