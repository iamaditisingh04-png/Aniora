import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { TextLink } from './Button'
import { ArrowUpRight } from './Icons'

interface SectionHeadingProps {
  index: string
  eyebrow: string
  title: ReactNode
  description?: string
  action?: { label: string; to?: string; onClick?: () => void }
  className?: string
  align?: 'left' | 'between'
}

export function SectionHeading({
  index,
  eyebrow,
  title,
  description,
  action,
  className,
  align = 'between',
}: SectionHeadingProps) {
  return (
    <div className={cn('relative', className)}>
      <motion.div
        initial={{ scaleX: 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={{ once: true, amount: 0.6 }}
        transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        className="hairline mb-7 origin-left bg-gradient-to-r from-white/25 via-white/10 to-transparent"
      />
      <div
        className={cn(
          'flex flex-col gap-6',
          align === 'between' && 'md:flex-row md:items-end md:justify-between',
        )}
      >
        <div className="max-w-3xl">
          <div className="mb-4 flex items-center gap-4">
            <span className="font-mono text-[10px] tracking-[0.3em] text-lav-dim/70">{index}</span>
            <span className="eyebrow">{eyebrow}</span>
          </div>
          <motion.h2
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.5 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            className="text-balance font-display text-[clamp(1.9rem,3.6vw,3.15rem)] font-semibold leading-[1.02] tracking-[-0.02em] text-bone"
          >
            {title}
          </motion.h2>
          {description && (
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-bone/50">{description}</p>
          )}
        </div>
        {action && (
          <div className="shrink-0 pb-1">
            {action.to ? (
              <TextLink to={action.to} icon={<ArrowUpRight size={14} />}>
                {action.label}
              </TextLink>
            ) : (
              <button
                type="button"
                onClick={action.onClick}
                className="group/link inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-widest2 text-lav-dim transition-colors hover:text-bone"
              >
                <span className="relative">
                  {action.label}
                  <span className="absolute -bottom-1.5 left-0 h-px w-full origin-left scale-x-0 bg-lav/60 transition-transform duration-500 group-hover/link:scale-x-100" />
                </span>
                <ArrowUpRight size={14} />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
