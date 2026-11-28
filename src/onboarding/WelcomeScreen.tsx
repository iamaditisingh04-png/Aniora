import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useLockBodyScroll } from '../lib/useLockBodyScroll'
import { ArrowRight, Close, Sparkle } from '../components/ui/Icons'

interface WelcomeScreenProps {
  signedIn: boolean
  steps: number
  onStart: () => void
  onSkip: () => void
}

const EASE = [0.22, 1, 0.36, 1] as const

/** First-run introduction. Cinematic, skippable, never shown twice. */
export function WelcomeScreen({ signedIn, steps, onStart, onSkip }: WelcomeScreenProps) {
  const reduce = useReducedMotion()
  const startRef = useRef<HTMLButtonElement>(null)
  useLockBodyScroll(true)

  useEffect(() => {
    const timer = window.setTimeout(() => startRef.current?.focus(), 320)
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onSkip()
      if (event.key !== 'Tab') return
      const focusable = document.querySelectorAll<HTMLElement>(
        '[data-onboarding-welcome] a[href], [data-onboarding-welcome] button',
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
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onKey)
    }
  }, [onSkip])

  return createPortal(
    <motion.div
      className="fixed inset-0 z-[95] flex items-end justify-center overflow-hidden bg-ink sm:items-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6, ease: EASE }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="aniora-welcome-title"
      data-onboarding-welcome
    >
      <div
        aria-hidden
        className="absolute inset-0 bg-cover bg-center opacity-45"
        style={{ backgroundImage: "url('/art/hero-1.jpg')" }}
      />
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(120% 90% at 75% 0%, rgba(107,74,143,0.5), transparent 62%), linear-gradient(180deg, rgba(7,6,10,0.35) 0%, rgba(7,6,10,0.86) 55%, #07060a 100%)',
        }}
      />
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -left-24 top-1/4 h-[420px] w-[420px] rounded-full bg-purple/25 blur-[140px]"
        animate={reduce ? undefined : { opacity: [0.45, 0.7, 0.45] }}
        transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
      />

      <button
        type="button"
        onClick={onSkip}
        aria-label="Skip the welcome"
        className="absolute right-5 top-5 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-white/12 text-bone/50 transition hover:border-lav/40 hover:text-bone"
      >
        <Close size={16} />
      </button>

      <motion.div
        initial={reduce ? false : { opacity: 0, y: 28 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, ease: EASE, delay: 0.15 }}
        className="relative z-10 w-full max-w-3xl px-6 pb-10 pt-24 sm:px-10 sm:pb-16 sm:pt-20"
      >
        <p className="flex items-center gap-2 text-[9px] uppercase tracking-[0.32em] text-lav/70">
          <Sparkle size={12} /> First visit · a short tour
        </p>
        <h1
          id="aniora-welcome-title"
          className="mt-6 max-w-2xl font-display text-[clamp(2.3rem,6.4vw,4.6rem)] font-extrabold leading-[0.94] tracking-[-0.045em] text-bone"
        >
          Welcome to your{' '}
          <span className="font-serif font-normal italic tracking-[-0.02em] text-lav">anime</span>{' '}
          universe.
        </h1>
        <p className="mt-5 max-w-xl font-serif text-base italic leading-relaxed text-bone/55 sm:text-lg">
          Discover stories, find your next obsession, and build your own anime world.
        </p>

        <div className="mt-9 flex flex-col gap-4 sm:flex-row sm:items-center">
          <button
            ref={startRef}
            type="button"
            onClick={onStart}
            className="group inline-flex h-12 items-center justify-center gap-2.5 rounded-full bg-bone px-7 text-[10px] font-semibold uppercase tracking-[0.2em] text-ink transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lav"
          >
            Start tour
            <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
          </button>
          <button
            type="button"
            onClick={onSkip}
            className="h-12 rounded-full border border-white/15 px-7 text-[10px] uppercase tracking-[0.18em] text-bone/60 transition hover:border-lav/40 hover:text-bone"
          >
            Skip for now
          </button>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-[8.5px] uppercase tracking-[0.2em] text-bone/30">
          <span>About 90 seconds</span>
          <span aria-hidden className="h-1 w-1 rounded-full bg-bone/20" />
          <span>{steps} steps</span>
          <span aria-hidden className="h-1 w-1 rounded-full bg-bone/20" />
          <span>Leave any time — Esc</span>
          {signedIn && (
            <>
              <span aria-hidden className="h-1 w-1 rounded-full bg-bone/20" />
              <span>Saved to your account</span>
            </>
          )}
        </div>
      </motion.div>
    </motion.div>,
    document.body,
  )
}
