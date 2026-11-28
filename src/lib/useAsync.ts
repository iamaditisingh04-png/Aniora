import { useCallback, useEffect, useRef, useState } from 'react'

interface AsyncState<T> {
  data: T | null
  loading: boolean
  error: string | null
}

/**
 * Small async data hook with stale-response protection and manual reload.
 * `loader` must be stable (module-level function or memoised callback).
 */
export function useAsync<T>(loader: () => Promise<T>, deps: unknown[] = []): AsyncState<T> & {
  reload: () => void
  setData: (next: T) => void
} {
  const [state, setState] = useState<AsyncState<T>>({ data: null, loading: true, error: null })
  const [nonce, setNonce] = useState(0)
  const version = useRef(0)
  const loaderRef = useRef(loader)
  loaderRef.current = loader

  useEffect(() => {
    const ticket = ++version.current
    setState((prev) => ({ ...prev, loading: true, error: null }))
    loaderRef
      .current()
      .then((data) => {
        if (ticket === version.current) setState({ data, loading: false, error: null })
      })
      .catch((error: unknown) => {
        if (ticket !== version.current) return
        setState({
          data: null,
          loading: false,
          error: error instanceof Error ? error.message : 'Something went wrong',
        })
      })
    return () => {
      version.current += 1
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce])

  const reload = useCallback(() => setNonce((n) => n + 1), [])
  const setData = useCallback((next: T) => setState({ data: next, loading: false, error: null }), [])

  return { ...state, reload, setData }
}
