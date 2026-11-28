import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Close } from '../components/ui/Icons'
import { TOUR_STEPS } from './tourSteps'

interface TourOverlayProps {
  index: number
  replay: boolean
  onIndexChange: (index: number) => void
  onFinish: () => void
  onSkip: () => void
}

const EASE = [0.22, 1, 0.36, 1] as const
const SPOT_PAD = 9

interface Box {
  x: number
  y: number
  w: number
  h: number
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max))

/**
 * Spotlight tour over the real interface. The cut-out is measured from the
 * live element and re-measured on scroll, resize and content changes, so it
 * never drifts. Missing targets degrade to a centred card instead of failing.
 */
export function TourOverlay({ index, replay, onIndexChange, onFinish, onSkip }: TourOverlayProps) {
  const step = TOUR_STEPS[index]
  const reduce = useReducedMotion()
  const navigate = useNavigate()
  const [box, setBox] = useState<Box | null>(null)
  const [resolved, setResolved] = useState(false)
  const [viewport, setViewport] = useState({ w: window.innerWidth, h: window.innerHeight })
  const elementRef = useRef<HTMLElement | null>(null)
  const tooltipRef = useRef<HTMLDivElement | null>(null)
  const isLast = index === TOUR_STEPS.length - 1

  const measure = useCallback(() => {
    const element = elementRef.current
    setViewport({ w: window.innerWidth, h: window.innerHeight })
    if (!element) {
      setBox(null)
      return
    }
    const rect = element.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) {
      setBox(null)
      return
    }
    const next = { x: rect.left, y: rect.top, w: rect.width, h: rect.height }
    setBox((current) =>
      current &&
      Math.abs(current.x - next.x) < 0.5 &&
      Math.abs(current.y - next.y) < 0.5 &&
      Math.abs(current.w - next.w) < 0.5 &&
      Math.abs(current.h - next.h) < 0.5
        ? current
        : next,
    )
  }, [])

  /* Navigate to the step's page, then wait for its anchor to exist. */
  useEffect(() => {
    let cancelled = false
    let timer = 0
    setBox(null)
    setResolved(false)
    elementRef.current = null

    if (step.route) navigate(step.route)

    if (!step.target) {
      setResolved(true)
      return
    }

    const startedAt = Date.now()
    const poll = () => {
      if (cancelled) return
      const element = document.querySelector<HTMLElement>(step.target!)
      if (element) {
        elementRef.current = element
        element.scrollIntoView({
          block: 'center',
          inline: 'nearest',
          behavior: reduce ? 'auto' : 'smooth',
        })
        timer = window.setTimeout(
          () => {
            if (cancelled) return
            measure()
            setResolved(true)
          },
          reduce ? 80 : 460,
        )
        return
      }
      if (Date.now() - startedAt > 4200) {
        setResolved(true)
        return
      }
      timer = window.setTimeout(poll, 140)
    }
    poll()

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [index, step.route, step.target, navigate, reduce, measure])

  /* Keep the cut-out glued to the element while the page moves. */
  useEffect(() => {
    if (!resolved) return
    const onChange = () => measure()
    window.addEventListener('scroll', onChange, { passive: true, capture: true })
    window.addEventListener('resize', onChange)
    const observer = elementRef.current ? new ResizeObserver(onChange) : null
    if (elementRef.current) observer?.observe(elementRef.current)
    const interval = window.setInterval(onChange, 700)
    return () => {
      window.removeEventListener('scroll', onChange, true)
      window.removeEventListener('resize', onChange)
      observer?.disconnect()
      window.clearInterval(interval)
    }
  }, [resolved, measure, index])

  const goNext = useCallback(() => {
    if (isLast) {
      onFinish()
      navigate('/')
    } else {
      onIndexChange(index + 1)
    }
  }, [isLast, index, onFinish, onIndexChange, navigate])

  const goBack = useCallback(() => {
    if (index > 0) onIndexChange(index - 1)
  }, [index, onIndexChange])

  /* Keyboard: arrows move, Escape leaves, Tab stays inside the card. */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onSkip()
        return
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        goNext()
        return
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        goBack()
        return
      }
      if (event.key !== 'Tab' || !tooltipRef.current) return
      const focusable = tooltipRef.current.querySelectorAll<HTMLElement>('button:not([disabled])')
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
    return () => window.removeEventListener('keydown', onKey)
  }, [goNext, goBack, onSkip])

  useEffect(() => {
    const timer = window.setTimeout(() => tooltipRef.current?.focus({ preventScroll: true }), 220)
    return () => window.clearTimeout(timer)
  }, [index])

  const position = useMemo(() => {
    const width = Math.min(384, viewport.w - 32)
    if (viewport.w < 640) {
      return { left: 16, right: 16, bottom: 16, width: 'auto' as const, maxHeight: '68vh' }
    }
    if (!box) {
      return {
        left: clamp(viewport.w / 2 - width / 2, 16, viewport.w - width - 16),
        top: Math.max(24, Math.round(viewport.h / 2 - 150)),
        width,
      }
    }
    const left = clamp(box.x + box.w / 2 - width / 2, 16, viewport.w - width - 16)
    const spaceBelow = viewport.h - (box.y + box.h)
    // A target taller than half the screen (the full-bleed hero) cannot have a
    // card above or below it without leaving the viewport: dock bottom-right.
    if (box.h > viewport.h * 0.55) {
      return {
        left: clamp(box.x + box.w - width - 24, 16, viewport.w - width - 16),
        bottom: 24,
        width,
      }
    }
    if (spaceBelow > 320) {
      return { left, top: Math.min(box.y + box.h + 18, viewport.h - 240), width }
    }
    if (box.y > 300) {
      return { left, bottom: Math.max(16, viewport.h - box.y + 18), width }
    }
    return { left, top: 16, width }
  }, [box, viewport])

  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[96]" aria-hidden={false}>
      {/* Dim the world, leaving the target lit. */}
      <AnimatePresence>
        {!resolved && (
          <motion.div
            key="veil"
            className="absolute inset-0 bg-ink/80"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          />
        )}
      </AnimatePresence>

      {resolved && !box && <div className="absolute inset-0 bg-ink/85 backdrop-blur-[2px]" />}

      {resolved && box && (
        <motion.div
          className="pointer-events-none absolute rounded-[12px] border border-lav/70"
          initial={false}
          animate={{
            left: box.x - SPOT_PAD,
            top: box.y - SPOT_PAD,
            width: box.w + SPOT_PAD * 2,
            height: box.h + SPOT_PAD * 2,
          }}
          transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 30 }}
          style={{
            boxShadow:
              '0 0 0 9999px rgba(5,4,9,0.78), 0 0 38px rgba(203,185,232,0.22), inset 0 0 24px rgba(203,185,232,0.08)',
          }}
        />
      )}

      <span className="sr-only" aria-live="polite">
        {`Step ${index + 1} of ${TOUR_STEPS.length}: ${step.title}`}
      </span>

      <motion.div
        ref={tooltipRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="false"
        aria-labelledby="aniora-tour-title"
        aria-describedby="aniora-tour-body"
        key={step.id}
        initial={reduce ? false : { opacity: 0, y: 14, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8 }}
        transition={{ duration: reduce ? 0 : 0.42, ease: EASE }}
        style={position}
        className="pointer-events-auto fixed z-[97] max-h-[72vh] overflow-y-auto rounded-[8px] border border-lav/25 bg-[#0c0912]/95 p-5 shadow-[0_40px_120px_-40px_rgba(0,0,0,0.95),0_0_40px_rgba(107,74,143,0.18)] outline-none backdrop-blur-2xl focus-visible:border-lav/60 sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <p className="text-[8.5px] uppercase tracking-[0.26em] text-lav/75">
            {step.eyebrow} · {String(index + 1).padStart(2, '0')} of {String(TOUR_STEPS.length).padStart(2, '0')}
          </p>
          <button
            type="button"
            onClick={onSkip}
            className="-mr-1 -mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-bone/35 transition hover:bg-white/5 hover:text-bone"
            aria-label="Skip tour"
          >
            <Close size={13} />
          </button>
        </div>

        <h2
          id="aniora-tour-title"
          className="mt-3 font-display text-[1.35rem] font-semibold leading-tight tracking-[-0.02em] text-bone sm:text-[1.5rem]"
        >
          {step.title}
        </h2>
        <p id="aniora-tour-body" className="mt-2.5 text-[12px] leading-relaxed text-bone/55">
          {step.body}
        </p>

        <div className="mt-5 flex gap-1" aria-hidden>
          {TOUR_STEPS.map((item, dot) => (
            <span
              key={item.id}
              className={
                dot <= index
                  ? 'h-[2px] flex-1 rounded-full bg-lav/80'
                  : 'h-[2px] flex-1 rounded-full bg-white/10'
              }
            />
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {index > 0 && (
              <button
                type="button"
                onClick={goBack}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/12 px-4 text-[9px] uppercase tracking-[0.16em] text-bone/60 transition hover:border-lav/40 hover:text-bone"
              >
                <ArrowLeft size={12} /> Back
              </button>
            )}
            <button
              type="button"
              onClick={onSkip}
              className="text-[8.5px] uppercase tracking-[0.16em] text-bone/30 transition hover:text-bone/70"
            >
              Skip tour
            </button>
          </div>

          <button
            type="button"
            onClick={goNext}
            className="group inline-flex h-10 items-center gap-2 rounded-full bg-bone px-5 text-[9px] font-semibold uppercase tracking-[0.18em] text-ink transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav"
          >
            {isLast ? 'Start exploring' : 'Next'}
            <ArrowRight size={12} className="transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>

        <p className="mt-3 text-[7.5px] uppercase tracking-[0.18em] text-bone/20">
          {replay ? 'Replay · ' : ''}Esc to exit · arrow keys to move
        </p>
      </motion.div>
    </div>,
    document.body,
  )
}
