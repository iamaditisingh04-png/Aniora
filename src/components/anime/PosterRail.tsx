import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { ChevronLeft, ChevronRight } from '../ui/Icons'

/** Edge-to-edge horizontal rail with real scroll controls. */
export function PosterRail({
  children,
  className,
  revealGradient = true,
}: {
  children: ReactNode
  className?: string
  revealGradient?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [canLeft, setCanLeft] = useState(false)
  const [canRight, setCanRight] = useState(false)

  const sync = useCallback(() => {
    const el = ref.current
    if (!el) return
    setCanLeft(el.scrollLeft > 8)
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8)
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    sync()
    el.addEventListener('scroll', sync, { passive: true })
    const observer = new ResizeObserver(sync)
    observer.observe(el)
    return () => {
      el.removeEventListener('scroll', sync)
      observer.disconnect()
    }
  }, [sync, children])

  const scrollBy = (direction: 1 | -1) => {
    const el = ref.current
    if (!el) return
    el.scrollBy({ left: direction * Math.max(320, el.clientWidth * 0.7), behavior: 'smooth' })
  }

  return (
    <div className={cn('relative', className)}>
      <div
        ref={ref}
        className={cn(
          'rail no-scrollbar -mx-[var(--gutter)] px-[var(--gutter)] pb-2',
          revealGradient && '[mask-image:linear-gradient(to_right,transparent,#000_2%,#000_90%,transparent_100%)]',
        )}
      >
        {children}
      </div>

      <button
        type="button"
        onClick={() => scrollBy(-1)}
        disabled={!canLeft}
        aria-label="Scroll left"
        className="absolute left-1 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/12 bg-ink/70 text-bone/80 backdrop-blur-md transition hover:border-lav/45 hover:text-bone disabled:hidden md:flex"
      >
        <ChevronLeft size={16} />
      </button>
      <button
        type="button"
        onClick={() => scrollBy(1)}
        disabled={!canRight}
        aria-label="Scroll right"
        className="absolute right-1 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/12 bg-ink/70 text-bone/80 backdrop-blur-md transition hover:border-lav/45 hover:text-bone disabled:hidden md:flex"
      >
        <ChevronRight size={16} />
      </button>
    </div>
  )
}
