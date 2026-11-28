/**
 * Optional error monitoring. Sentry loads only when VITE_SENTRY_DSN is set at
 * build time, and it is imported dynamically so the default bundle stays small.
 * Nothing here is required for the app to run.
 */
declare global {
  interface Window {
    __anioraMonitoring?: {
      captureException: (error: unknown, context?: Record<string, unknown>) => void
    }
  }
}

let started = false

export function initMonitoring() {
  if (started) return
  started = true
  const dsn = import.meta.env.VITE_SENTRY_DSN as string | undefined
  if (!dsn) return
  void import('@sentry/react')
    .then((Sentry) => {
      Sentry.init({
        dsn,
        environment: import.meta.env.MODE,
        release: import.meta.env.VITE_APP_VERSION as string | undefined,
        tracesSampleRate: 0.1,
        sendDefaultPii: false,
      })
      window.__anioraMonitoring = Sentry as unknown as Window['__anioraMonitoring']
    })
    .catch(() => {
      // Monitoring is best-effort; the app keeps working without it.
    })
}

export function reportError(error: unknown, context?: Record<string, unknown>) {
  if (import.meta.env.DEV) console.error(error)
  window.__anioraMonitoring?.captureException(error, context)
}
