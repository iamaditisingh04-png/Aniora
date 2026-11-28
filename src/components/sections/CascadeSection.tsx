import { useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import type { Anime } from '../../lib/types'
import { CascadeStack } from '../immersive/CascadeStack'
import { SectionHeading } from '../ui/SectionHeading'

export function CascadeSection({ items }: { items: Anime[] }) {
  const ref = useRef<HTMLElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
    layoutEffect: false,
  })
  const drift = useTransform(scrollYProgress, [0, 1], [24, -24])

  if (items.length === 0) return null

  return (
    <section ref={ref} className="relative overflow-hidden py-16 md:py-24" aria-labelledby="cascade-heading">
      <div className="pointer-events-none absolute inset-x-0 top-1/3 -z-0 flex justify-center">
        <motion.span
          style={reduce ? undefined : { y: drift }}
          className="select-none font-display text-[19vw] font-extrabold uppercase leading-none tracking-[-0.06em] text-white/[0.016]"
          aria-hidden
        >
          Cascade
        </motion.span>
      </div>

      <div className="shell relative">
        <SectionHeading
          index="02·B"
          eyebrow="The cascade · depth of field"
          title={
            <span id="cascade-heading">
              Break the <span className="font-serif italic text-lav">grid</span>
            </span>
          }
          description="Posters layered like a shelf mid-collapse. Bring one forward with a click, a swipe, or the arrow keys — everything behind it recedes, not disappears."
          action={{ label: 'Browse the index', to: '/discover' }}
        />
        <div className="mt-8 md:mt-10">
          <CascadeStack items={items} />
        </div>
      </div>
    </section>
  )
}
