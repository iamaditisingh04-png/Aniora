import { useCallback, useEffect, useRef, useState } from 'react'

interface AsyncState<T> {
  data: T | null
  loading: boolean
  error: string | null
}

export interface AsyncOptions {
  /**
   * Stable identifier for the loaded payload. When two components (or two
   * mounts of the same route) share a key, the second one paints the previous
   * result immediately instead of flashing a skeleton.
   */
  cacheKey?: string
  /** How long a cached payload stays usable. Defaults to five minutes. */
  maxAge?: number
}

const DEFAULT_MAX_AGE = 1000 * 60 * 5

const memory = new Map<string, { at: number; data: unknown }>()

function readCache<T>(key: string | undefined, maxAge: number): T | null {
  if (!key) return null
  const hit = memory.get(key)
  if (!hit) return null
  if (Date.now() - hit.at > maxAge) {
    memory.delete(key)
    return null
  }
  return hit.data as T
}

/**
 * Small async data hook with stale-response protection, manual reload and an
 * optional in-memory cache so revisiting a page renders its last result at
 * once while a fresh copy revalidates in the background.
 * `loader` must be stable (module-level function or memoised callback).
 */
export function useAsync<T>(
  loader: () => Promise<T>,
  deps: unknown[] = [],
  options: AsyncOptions = {},
): AsyncState<T> & {
  reload: () => void
  setData: (next: T) => void
} {
  const { cacheKey, maxAge = DEFAULT_MAX_AGE } = options
  const cached = readCache<T>(cacheKey, maxAge)
  const [state, setState] = useState<AsyncState<T>>({
    data: cached,
    loading: cached === null,
    error: null,
  })
  const [nonce, setNonce] = useState(0)
  const version = useRef(0)
  const loaderRef = useRef(loader)
  loaderRef.current = loader

  useEffect(() => {
    const ticket = ++version.current
    // Keep already-rendered content on screen while revalidating.
    setState((prev) => (prev.data !== null ? prev : { ...prev, loading: true, error: null }))
    loaderRef
      .current()
      .then((data) => {
        if (ticket !== version.current) return
        if (cacheKey) memory.set(cacheKey, { at: Date.now(), data })
        setState({ data, loading: false, error: null })
      })
      .catch((error: unknown) => {
        if (ticket !== version.current) return
        const message = error instanceof Error ? error.message : 'Something went wrong'
        // A failed refresh must not blank out content that is already on screen.
        setState((prev) =>
          prev.data !== null
            ? { data: prev.data, loading: false, error: message }
            : { data: null, loading: false, error: message },
        )
      })
    return () => {
      version.current += 1
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce, cacheKey, maxAge])

  const reload = useCallback(() => setNonce((n) => n + 1), [])
  const setData = useCallback(
    (next: T) => {
      if (cacheKey) memory.set(cacheKey, { at: Date.now(), data: next })
      setState({ data: next, loading: false, error: null })
    },
    [cacheKey],
  )

  return { ...state, reload, setData }
}
