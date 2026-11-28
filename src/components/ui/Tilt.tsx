import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'framer-motion'
import { useState, type ReactNode } from 'react'
import { cn } from '../../lib/cn'

interface TiltProps {
  children: ReactNode
  className?: string
  max?: number
  glare?: boolean
}

/**
 * Restrained 3D tilt + bulge: the surface leans toward the pointer and eases
 * back on leave. Used on posters and genre tiles.
 */
export function Tilt({ children, className, max = 7, glare = true }: TiltProps) {
  const reduce = useReducedMotion()
  const [hovered, setHovered] = useState(false)
  const rx = useMotionValue(0)
  const ry = useMotionValue(0)
  const gx = useMotionValue(50)
  const gy = useMotionValue(50)
  const rotateX = useSpring(rx, { stiffness: 190, damping: 18, mass: 0.6 })
  const rotateY = useSpring(ry, { stiffness: 190, damping: 18, mass: 0.6 })
  const glareX = useSpring(gx, { stiffness: 120, damping: 20 })
  const glareY = useSpring(gy, { stiffness: 120, damping: 20 })
  const glareBg = useMotionTemplate`radial-gradient(240px circle at ${glareX}% ${glareY}%, rgba(255,255,255,0.16), transparent 64%)`

  return (
    <motion.div
      className={cn('relative', className)}
      style={
        reduce
          ? undefined
          : {
              rotateX,
              rotateY,
              transformStyle: 'preserve-3d',
              transformPerspective: 900,
            }
      }
      onPointerMove={(event) => {
        if (reduce) return
        const rect = event.currentTarget.getBoundingClientRect()
        const relX = (event.clientX - rect.left) / rect.width
        const relY = (event.clientY - rect.top) / rect.height
        ry.set((relX - 0.5) * max * 2)
        rx.set((0.5 - relY) * max * 2)
        gx.set(relX * 100)
        gy.set(relY * 100)
      }}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => {
        setHovered(false)
        rx.set(0)
        ry.set(0)
        gx.set(50)
        gy.set(50)
      }}
    >
      {children}
      {glare && !reduce && (
        <motion.span
          aria-hidden
          className="pointer-events-none absolute inset-0 z-10 mix-blend-soft-light"
          style={{ background: glareBg }}
          animate={{ opacity: hovered ? 1 : 0 }}
          transition={{ duration: 0.35 }}
        />
      )}
    </motion.div>
  )
}
