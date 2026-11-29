import { Component, type ErrorInfo, type ReactNode } from 'react'
import { reportError } from '../../lib/monitoring'

interface Props {
  children: ReactNode
}

interface State {
  failed: boolean
}

/**
 * Last-resort boundary. It shows a calm recovery screen and never exposes a
 * stack trace; the error is reported to the console (and to Sentry when a DSN
 * is configured) so local debugging still works.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[aniora] unhandled render error', error, info.componentStack)
    reportError(error, { componentStack: info.componentStack })
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-ink px-6 text-center">
        <p className="eyebrow mb-4">ANIORA · recovery</p>
        <h1 className="max-w-md font-display text-3xl font-semibold leading-tight text-bone">
          This page lost the thread.
        </h1>
        <p className="mt-3 max-w-sm text-sm leading-relaxed text-tertiary">
          Nothing in your library was lost — it lives in this browser and syncs when you sign in.
          Reloading usually restores the page.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-full bg-bone px-6 py-2.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-ink"
          >
            Reload ANIORA
          </button>
          <a
            href="/"
            className="rounded-full border border-white/15 px-6 py-2.5 text-[10px] uppercase tracking-[0.18em] text-secondary"
          >
            Return home
          </a>
        </div>
      </div>
    )
  }
}
