import { useEffect, useState } from 'react'
import { cn } from '../../lib/cn'

interface EpisodeInputProps {
  value: number
  max: number | null
  onCommit: (value: number) => void
  label: string
  className?: string
}

/** Compact manual episode field: commits on blur or Enter, clamped to the total. */
export function EpisodeInput({ value, max, onCommit, label, className }: EpisodeInputProps) {
  const [draft, setDraft] = useState(String(value))

  useEffect(() => setDraft(String(value)), [value])

  const commit = () => {
    const parsed = Number(draft)
    if (draft.trim() === '' || !Number.isFinite(parsed)) {
      setDraft(String(value))
      return
    }
    const ceiling = max ?? 9999
    const next = Math.min(ceiling, Math.max(0, Math.round(parsed)))
    setDraft(String(next))
    if (next !== value) onCommit(next)
  }

  return (
    <input
      type="number"
      inputMode="numeric"
      min={0}
      max={max ?? undefined}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
        if (event.key === 'Escape') {
          setDraft(String(value))
          event.currentTarget.blur()
        }
      }}
      aria-label={label}
      className={cn(
        'h-7 w-11 rounded-[3px] border border-white/10 bg-black/25 px-1 text-center text-[10.5px] tabular-nums text-bone/80 transition [appearance:textfield] focus:border-lav/50 focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
        className,
      )}
    />
  )
}
