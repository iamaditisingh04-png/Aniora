import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion'
import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

interface MagneticProps {
  children: ReactNode
  className?: string
  strength?: number
  scale?: number
}

/** Spring-based magnetic pull toward the cursor. Resets on leave. */
export function Magnetic({ children, className, strength = 16, scale = 1 }: MagneticProps) {
  const reduce = useReducedMotion()
  const rawX = useMotionValue(0)
  const rawY = useMotionValue(0)
  const x = useSpring(rawX, { stiffness: 260, damping: 20, mass: 0.5 })
  const y = useSpring(rawY, { stiffness: 260, damping: 20, mass: 0.5 })

  return (
    <motion.div
      className={cn('inline-flex', className)}
      style={{ x, y }}
      whileHover={reduce ? undefined : { scale }}
      transition={{ type: 'spring', stiffness: 260, damping: 22 }}
      onPointerMove={(event) => {
        if (reduce) return
        const rect = event.currentTarget.getBoundingClientRect()
        const relX = (event.clientX - rect.left) / rect.width - 0.5
        const relY = (event.clientY - rect.top) / rect.height - 0.5
        rawX.set(relX * strength * 2)
        rawY.set(relY * strength * 2)
      }}
      onPointerLeave={() => {
        rawX.set(0)
        rawY.set(0)
      }}
    >
      {children}
    </motion.div>
  )
}
