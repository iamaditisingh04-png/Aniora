import { motion } from 'framer-motion'
import type { ReactNode, InputHTMLAttributes, TextareaHTMLAttributes, SelectHTMLAttributes } from 'react'
import { cn } from '../lib/cn'

export function AdminCard({
  title,
  action,
  children,
  className,
}: {
  title?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cn('rounded-[6px] border border-white/[0.08] bg-white/[0.018] p-5', className)}>
      {(title || action) && (
        <header className="mb-4 flex items-center justify-between gap-3">
          {title && (
            <h2 className="text-[10px] uppercase tracking-[0.24em] text-bone/45">{title}</h2>
          )}
          {action}
        </header>
      )}
      {children}
    </section>
  )
}

export function Stat({
  label,
  value,
  note,
  tone = 'default',
}: {
  label: string
  value: string | number
  note?: string
  tone?: 'default' | 'warn' | 'good'
}) {
  return (
    <div className="rounded-[5px] border border-white/[0.07] bg-white/[0.015] px-4 py-3.5">
      <p className="text-[8.5px] uppercase tracking-[0.2em] text-bone/35">{label}</p>
      <p
        className={cn(
          'mt-1.5 font-display text-2xl font-semibold tracking-[-0.03em]',
          tone === 'warn' ? 'text-ember' : tone === 'good' ? 'text-lav' : 'text-bone',
        )}
      >
        {value}
      </p>
      {note && <p className="mt-1 text-[9px] leading-relaxed text-bone/30">{note}</p>}
    </div>
  )
}

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string
  hint?: string
  children: ReactNode
  className?: string
}) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-1.5 flex items-baseline justify-between gap-2 text-[8.5px] uppercase tracking-[0.2em] text-bone/40">
        {label}
        {hint && <span className="normal-case tracking-normal text-bone/25">{hint}</span>}
      </span>
      {children}
    </label>
  )
}

const INPUT =
  'w-full rounded-sm border border-white/12 bg-[#0c0912] px-3 py-2.5 text-[12px] text-bone/85 placeholder:text-bone/25 focus:border-lav/50 focus:outline-none'

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(INPUT, props.className)} />
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn(INPUT, 'min-h-[90px] resize-y leading-relaxed', props.className)} />
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn(INPUT, 'cursor-pointer', props.className)} />
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (value: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex items-center gap-2.5 text-left"
    >
      <span
        className={cn(
          'relative h-5 w-9 rounded-full border transition-colors',
          checked ? 'border-lav/50 bg-lav/30' : 'border-white/15 bg-white/[0.05]',
        )}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 500, damping: 34 }}
          className={cn(
            'absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full',
            checked ? 'left-[18px] bg-lav' : 'left-[3px] bg-bone/50',
          )}
        />
      </span>
      <span className="text-[10px] uppercase tracking-[0.16em] text-bone/55">{label}</span>
    </button>
  )
}

export function AdminButton({
  children,
  variant = 'primary',
  size = 'md',
  className,
  ...rest
}: {
  children: ReactNode
  variant?: 'primary' | 'outline' | 'danger' | 'ghost'
  size?: 'sm' | 'md'
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-full text-[9.5px] font-semibold uppercase tracking-[0.16em] transition disabled:cursor-not-allowed disabled:opacity-35',
        size === 'sm' ? 'h-8 px-3.5' : 'h-10 px-5',
        variant === 'primary' && 'bg-bone text-ink hover:bg-white',
        variant === 'outline' && 'border border-white/15 text-bone/75 hover:border-lav/50 hover:text-bone',
        variant === 'ghost' && 'text-bone/50 hover:text-bone',
        variant === 'danger' && 'border border-red-400/30 text-red-300 hover:border-red-400/60 hover:bg-red-400/10',
        className,
      )}
    >
      {children}
    </button>
  )
}

export function ErrorNote({ children }: { children?: ReactNode }) {
  if (!children) return null
  return (
    <p role="alert" className="rounded-sm border border-red-400/25 bg-red-400/[0.06] px-3 py-2 text-[11px] text-red-200/80">
      {children}
    </p>
  )
}

export function SuccessNote({ children }: { children?: ReactNode }) {
  if (!children) return null
  return (
    <p role="status" className="rounded-sm border border-lav/25 bg-lav/[0.06] px-3 py-2 text-[11px] text-lav/90">
      {children}
    </p>
  )
}

/** Small dependency-free area chart for real time-series data. */
export function AreaChart({
  data,
  valueKey,
  label,
  height = 120,
  suffix = '',
}: {
  data: Record<string, string | number>[]
  valueKey: string
  label: string
  height?: number
  suffix?: string
}) {
  const values = data.map((row) => Number(row[valueKey]) || 0)
  const max = Math.max(1, ...values)
  const width = 100
  const step = values.length > 1 ? width / (values.length - 1) : width
  const points = values.map((value, index) => [index * step, height - (value / max) * (height - 18) - 4])
  const line = points.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`).join(' ')
  const area = `${line} L${width},${height} L0,${height} Z`

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <p className="text-[8.5px] uppercase tracking-[0.2em] text-bone/35">{label}</p>
        <p className="font-mono text-[10px] text-bone/55">
          {values.reduce((a, b) => a + b, 0).toLocaleString()}
          {suffix}
        </p>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="h-28 w-full" role="img" aria-label={label}>
        <defs>
          <linearGradient id={`area-${label.replace(/\s+/g, '-')}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#cbb9e8" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#cbb9e8" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={area} fill={`url(#area-${label.replace(/\s+/g, '-')})`} />
        <path d={line} fill="none" stroke="#cbb9e8" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="mt-1 flex justify-between font-mono text-[8px] text-bone/25">
        <span>{data[0]?.label}</span>
        <span>{data[data.length - 1]?.label}</span>
      </div>
    </div>
  )
}
