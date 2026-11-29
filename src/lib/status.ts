import type { LibraryStatus } from './types'

export interface StatusMeta {
  /** Full shelf name, used in pickers and labels. */
  label: string
  /** Compact name, used on chips and small controls. */
  short: string
  /** One quiet line describing the shelf. */
  line: string
  dot: string
  chip: string
}

export const STATUS_ORDER: LibraryStatus[] = [
  'watching',
  'completed',
  'planned',
  'onhold',
  'dropped',
]

export const STATUS_META: Record<LibraryStatus, StatusMeta> = {
  watching: {
    label: 'Currently Watching',
    short: 'Watching',
    line: 'In progress, one episode at a time.',
    dot: 'bg-ember',
    chip: 'border-ember/30 bg-ember/10 text-ember',
  },
  completed: {
    label: 'Completed',
    short: 'Completed',
    line: 'Watched through to the last frame.',
    dot: 'bg-lav',
    chip: 'border-lav/30 bg-lav/10 text-lav',
  },
  planned: {
    label: 'Plan to Watch',
    short: 'Planned',
    line: 'Queued for a future night.',
    dot: 'bg-bone/50',
    chip: 'border-white/15 bg-white/[0.06] text-secondary',
  },
  onhold: {
    label: 'On Hold',
    short: 'On hold',
    line: 'Paused for now, not forgotten.',
    dot: 'bg-grape',
    chip: 'border-grape/40 bg-grape/10 text-lav-dim',
  },
  dropped: {
    label: 'Dropped',
    short: 'Dropped',
    line: 'Left behind — still counted.',
    dot: 'bg-red-400/70',
    chip: 'border-red-400/25 bg-red-400/10 text-red-300/80',
  },
}

export function activityLine(status: LibraryStatus, progress: number): string {
  if (status === 'completed') return 'Completed'
  if (status === 'watching')
    return progress > 0 ? `${progress} ${progress === 1 ? 'episode' : 'episodes'} watched` : 'Started watching'
  if (status === 'onhold') return 'Paused mid-story'
  if (status === 'dropped') return 'Dropped'
  return 'Saved for later'
}
