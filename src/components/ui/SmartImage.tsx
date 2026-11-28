import { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from '../../lib/cn'
import { hueFromString } from '../../lib/format'

interface SmartImageProps {
  src: string | null | undefined
  /** Second source attempted when the primary fails (never a random substitute). */
  fallbackSrc?: string | null
  alt: string
  className?: string
  imgClassName?: string
  eager?: boolean
  fallbackLabel?: string
}

/**
 * Image with a shimmer placeholder, fade-in, a one-step source fallback and a
 * designed typographic fallback — a poster container can never end up as an
 * empty black rectangle.
 */
export function SmartImage({
  src,
  fallbackSrc,
  alt,
  className,
  imgClassName,
  eager = false,
  fallbackLabel,
}: SmartImageProps) {
  const sources = useMemo(() => {
    const list = [src, fallbackSrc].filter(
      (value): value is string => Boolean(value && value.trim().length > 0),
    )
    return [...new Set(list)]
  }, [src, fallbackSrc])

  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>(
    sources.length ? 'loading' : 'error',
  )
  const imgRef = useRef<HTMLImageElement | null>(null)

  useEffect(() => {
    setAttempt(0)
    setStatus(sources.length ? 'loading' : 'error')
  }, [sources])

  const current = sources[attempt] ?? null

  useEffect(() => {
    const img = imgRef.current
    if (img?.complete && img.naturalWidth > 0) setStatus('loaded')
  }, [current])

  const hue = hueFromString(alt)
  const label = (fallbackLabel ?? alt)
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase()

  return (
    <div className={cn('relative isolate overflow-hidden bg-plum', className)}>
      {status !== 'loaded' && (
        <div
          className={cn('absolute inset-0', status === 'loading' ? 'skeleton' : '')}
          style={
            status === 'error'
              ? {
                  background: `radial-gradient(120% 120% at 20% 10%, hsla(${hue}, 40%, 34%, 0.9), #171120 55%, #0c0912 100%)`,
                }
              : undefined
          }
        >
          {status === 'error' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-2">
              <span className="font-serif text-3xl italic text-white/70">{label}</span>
              <span className="max-w-[85%] truncate text-[9px] uppercase tracking-[0.28em] text-white/35">
                {alt}
              </span>
            </div>
          )}
        </div>
      )}

      {current && (
        <img
          key={current}
          ref={imgRef}
          src={current}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          onLoad={() => {
            const img = imgRef.current
            if (img && img.naturalWidth === 0) {
              if (attempt + 1 < sources.length) {
                setAttempt((value) => value + 1)
                setStatus('loading')
              } else {
                setStatus('error')
              }
              return
            }
            setStatus('loaded')
          }}
          onError={() => {
            if (attempt + 1 < sources.length) {
              setAttempt((value) => value + 1)
              setStatus('loading')
            } else {
              setStatus('error')
            }
          }}
          className={cn(
            'h-full w-full object-cover transition-[opacity,transform,filter] duration-700 ease-out',
            status === 'loaded' ? 'opacity-100' : 'opacity-0',
            imgClassName,
          )}
        />
      )}
    </div>
  )
}
