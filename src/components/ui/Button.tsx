import { Link } from 'react-router-dom'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '../../lib/cn'

type Variant = 'primary' | 'outline' | 'ghost' | 'subtle'

const BASE =
  'group/btn relative inline-flex select-none items-center justify-center gap-2.5 overflow-hidden rounded-full text-[11px] font-semibold uppercase tracking-[0.18em] transition-colors duration-300 disabled:pointer-events-none disabled:opacity-40'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-bone text-ink hover:bg-white',
  outline: 'border border-white/18 text-bone hover:border-lav/55 hover:bg-white/[0.06]',
  ghost: 'text-bone/80 hover:text-bone',
  subtle: 'border border-white/10 bg-white/[0.04] text-bone/85 hover:bg-white/[0.08]',
}

interface CommonProps {
  children: ReactNode
  variant?: Variant
  size?: 'sm' | 'md' | 'lg'
  className?: string
  icon?: ReactNode
}

const SIZES = {
  sm: 'h-9 px-4',
  md: 'h-11 px-6',
  lg: 'h-14 px-8',
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className,
  icon,
  ...rest
}: CommonProps & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button className={cn(BASE, VARIANTS[variant], SIZES[size], className)} {...rest}>
      <span className="relative z-10 flex items-center gap-2.5">
        {children}
        {icon}
      </span>
      {variant === 'primary' && (
        <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/40 to-transparent transition-transform duration-700 group-hover/btn:translate-x-full" />
      )}
    </button>
  )
}

export function ButtonLink({
  children,
  to,
  variant = 'primary',
  size = 'md',
  className,
  icon,
}: CommonProps & { to: string }) {
  return (
    <Link to={to} className={cn(BASE, VARIANTS[variant], SIZES[size], className)}>
      <span className="relative z-10 flex items-center gap-2.5">
        {children}
        {icon}
      </span>
    </Link>
  )
}

export function ExternalButton({
  children,
  href,
  variant = 'outline',
  size = 'md',
  className,
  icon,
}: CommonProps & { href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className={cn(BASE, VARIANTS[variant], SIZES[size], className)}
    >
      <span className="relative z-10 flex items-center gap-2.5">
        {children}
        {icon}
      </span>
    </a>
  )
}

export function TextLink({
  children,
  to,
  className,
  icon,
}: {
  children: ReactNode
  to: string
  className?: string
  icon?: ReactNode
}) {
  return (
    <Link
      to={to}
      className={cn(
        'group/link inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-widest2 text-lav-dim transition-colors hover:text-bone',
        className,
      )}
    >
      <span className="relative">
        {children}
        <span className="absolute -bottom-1.5 left-0 h-px w-full origin-left scale-x-0 bg-lav/60 transition-transform duration-500 group-hover/link:scale-x-100" />
      </span>
      {icon}
    </Link>
  )
}
