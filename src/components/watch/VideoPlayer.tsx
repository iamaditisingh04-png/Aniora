import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { cn } from '../../lib/cn'
import { watchApi } from '../../lib/adminApi'
import { ArrowLeft, ArrowRight, Close, Gear, Play } from '../ui/Icons'

interface SubtitleTrack {
  id: string
  label: string
  language: string
  url: string | null
}

interface VideoPlayerProps {
  episodeId: string
  title: string
  source: { type: string; url: string; mime?: string }
  poster?: string | null
  subtitles?: SubtitleTrack[]
  onEnded?: () => void
  onPrevious?: () => void
  onNext?: () => void
  hasPrevious?: boolean
  hasNext?: boolean
}

const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2]
const RESUME_KEY = 'aniora.playback.v1'

function readResumeMap(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(RESUME_KEY) || '{}') as Record<string, number>
  } catch {
    return {}
  }
}

function formatTime(value: number): string {
  if (!Number.isFinite(value) || value < 0) return '0:00'
  const total = Math.floor(value)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  if (hours) return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

function sessionId(): string {
  const key = 'aniora.playback.session'
  try {
    const existing = sessionStorage.getItem(key)
    if (existing) return existing
    const created = Math.random().toString(36).slice(2) + Date.now().toString(36)
    sessionStorage.setItem(key, created)
    return created
  } catch {
    return 'anonymous'
  }
}

export function VideoPlayer({
  episodeId,
  title,
  source,
  poster,
  subtitles = [],
  onEnded,
  onPrevious,
  onNext,
  hasPrevious = false,
  hasNext = false,
}: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const shellRef = useRef<HTMLDivElement>(null)
  const hlsRef = useRef<{ destroy: () => void } | null>(null)
  const telemetryRef = useRef({ lastSent: 0, watched: 0, lastAt: 0, started: false })
  const resumeApplied = useRef(false)
  const reduce = useReducedMotion()

  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [volume, setVolume] = useState(0.9)
  const [current, setCurrent] = useState(0)
  const [duration, setDuration] = useState(0)
  const [buffered, setBuffered] = useState(0)
  const [rate, setRate] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showSettings, setShowSettings] = useState(false)
  const [activeSubtitle, setActiveSubtitle] = useState<string>(
    subtitles.length === 1 ? subtitles[0].id : 'off',
  )
  const [resumedAt, setResumedAt] = useState<number | null>(null)
  const [fullscreen, setFullscreen] = useState(false)
  const id = useMemo(() => sessionId(), [])

  /* ------------------------------- source ---------------------------------- */
  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    let cancelled = false
    setLoading(true)
    setError(null)
    setCurrent(0)
    setDuration(0)
    resumeApplied.current = false
    telemetryRef.current = { lastSent: 0, watched: 0, lastAt: 0, started: false }

    const isHls = source.type === 'hls' || /\.m3u8(\?|$)/.test(source.url)

    const attachNative = () => {
      if (cancelled) return
      video.src = source.url
      video.load()
    }

    const attachHls = async () => {
      try {
        const mod = await import('hls.js')
        const Hls = mod.default
        if (!Hls.isSupported()) {
          attachNative()
          return
        }
        const hls = new Hls({ maxBufferLength: 20, enableWorker: true })
        hlsRef.current = hls
        hls.loadSource(source.url)
        hls.attachMedia(video)
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) {
            setError(
              data.type === 'networkError'
                ? 'The stream could not be reached. Check the connection, then retry.'
                : 'This stream could not be decoded by the player.',
            )
            setLoading(false)
            hls.destroy()
          }
        })
      } catch {
        setError('The HLS player module failed to load.')
        setLoading(false)
      }
    }

    if (isHls && !video.canPlayType('application/vnd.apple.mpegurl')) {
      void attachHls()
    } else {
      attachNative()
    }

    return () => {
      cancelled = true
      hlsRef.current?.destroy()
      hlsRef.current = null
      video.removeAttribute('src')
      video.load()
    }
  }, [source.url, source.type])

  /* ------------------------------ telemetry -------------------------------- */
  const sendProgress = useCallback(
    (event: string) => {
      const video = videoRef.current
      if (!video || !video.duration || !Number.isFinite(video.duration)) return
      const now = Date.now()
      const last = telemetryRef.current.lastAt || now
      const delta = telemetryRef.current.started ? Math.max(0, (now - last) / 1000) : 0
      telemetryRef.current.lastAt = now
      telemetryRef.current.watched += Math.min(delta, 30)
      telemetryRef.current.started = true

      const position = video.currentTime
      try {
        const map = readResumeMap()
        map[episodeId] = position
        localStorage.setItem(RESUME_KEY, JSON.stringify(map))
      } catch {
        /* resume storage is best effort */
      }

      if (now - telemetryRef.current.lastSent < 10000 && event === 'progress') return
      telemetryRef.current.lastSent = now
      const deltaToSend = Math.min(600, Math.round(telemetryRef.current.watched))
      telemetryRef.current.watched = 0
      void watchApi
        .playback({
          episodeId,
          position,
          duration: video.duration,
          delta: deltaToSend,
          sessionId: id,
          event,
        })
        .catch(() => undefined)
    },
    [episodeId, id],
  )

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    const onLoaded = () => {
      setLoading(false)
      setDuration(video.duration || 0)
      const saved = readResumeMap()[episodeId]
      if (!resumeApplied.current && saved && saved > 5 && video.duration && saved < video.duration - 5) {
        video.currentTime = saved
        resumeApplied.current = true
        setResumedAt(Math.round(saved))
      }
      resumeApplied.current = true
    }
    const onTime = () => {
      setCurrent(video.currentTime)
      if (video.buffered.length) setBuffered(video.buffered.end(video.buffered.length - 1))
      if (telemetryRef.current.started) sendProgress('progress')
    }
    const onPlay = () => {
      setPlaying(true)
      telemetryRef.current.lastAt = Date.now()
      telemetryRef.current.started = true
      sendProgress('play')
    }
    const onPause = () => {
      setPlaying(false)
      sendProgress('pause')
    }
    const onWaiting = () => setLoading(true)
    const onPlaying = () => setLoading(false)
    const onEndedEvent = () => {
      setPlaying(false)
      sendProgress('ended')
      onEnded?.()
    }
    const onError = () => {
      setError('Playback failed. The source may be offline or unsupported.')
      setLoading(false)
    }
    const onVolume = () => {
      setMuted(video.muted)
      setVolume(video.volume)
    }

    video.addEventListener('loadedmetadata', onLoaded)
    video.addEventListener('timeupdate', onTime)
    video.addEventListener('play', onPlay)
    video.addEventListener('pause', onPause)
    video.addEventListener('waiting', onWaiting)
    video.addEventListener('playing', onPlaying)
    video.addEventListener('ended', onEndedEvent)
    video.addEventListener('error', onError)
    video.addEventListener('volumechange', onVolume)

    return () => {
      video.removeEventListener('loadedmetadata', onLoaded)
      video.removeEventListener('timeupdate', onTime)
      video.removeEventListener('play', onPlay)
      video.removeEventListener('pause', onPause)
      video.removeEventListener('waiting', onWaiting)
      video.removeEventListener('playing', onPlaying)
      video.removeEventListener('ended', onEndedEvent)
      video.removeEventListener('error', onError)
      video.removeEventListener('volumechange', onVolume)
      sendProgress('close')
    }
  }, [episodeId, onEnded, sendProgress])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.playbackRate = rate
  }, [rate])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    const tracks = video.textTracks
    for (let index = 0; index < tracks.length; index += 1) {
      const track = tracks[index]
      track.mode = activeSubtitle === 'off' ? 'disabled' : track.id === activeSubtitle ? 'showing' : 'disabled'
    }
  }, [activeSubtitle, subtitles])

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const togglePlay = () => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) void video.play().catch(() => setError('The browser blocked playback.'))
    else video.pause()
  }

  const seek = (value: number) => {
    const video = videoRef.current
    if (!video) return
    video.currentTime = value
    setCurrent(value)
  }

  const changeVolume = (value: number) => {
    const video = videoRef.current
    if (!video) return
    video.volume = value
    setVolume(value)
    setMuted(value === 0)
  }

  const toggleFullscreen = async () => {
    if (!shellRef.current) return
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await shellRef.current.requestFullscreen()
    } catch {
      setError('Fullscreen is unavailable in this browser window.')
    }
  }

  const retry = () => {
    const video = videoRef.current
    if (!video) return
    setError(null)
    setLoading(true)
    if (hlsRef.current) {
      hlsRef.current.destroy()
      hlsRef.current = null
    }
    video.load()
  }

  return (
    <div
      ref={shellRef}
      className="group relative overflow-hidden rounded-[6px] border border-white/10 bg-black"
      onKeyDown={(event) => {
        if (event.key === ' ' || event.key === 'k') {
          event.preventDefault()
          togglePlay()
        }
        if (event.key === 'ArrowRight') seek(Math.min(duration, current + 5))
        if (event.key === 'ArrowLeft') seek(Math.max(0, current - 5))
        if (event.key === 'm') {
          const video = videoRef.current
          if (video) video.muted = !video.muted
        }
        if (event.key === 'f') void toggleFullscreen()
      }}
      tabIndex={0}
      aria-label={`Video player: ${title}`}
    >
      <video
        ref={videoRef}
        poster={poster ?? undefined}
        playsInline
        preload="metadata"
        crossOrigin="anonymous"
        className="aspect-video w-full bg-black"
        onClick={togglePlay}
      >
        {subtitles
          .filter((track) => track.url)
          .map((track) => (
            <track
              key={track.id}
              id={track.id}
              kind="subtitles"
              src={track.url as string}
              srcLang={track.language}
              label={track.label}
            />
          ))}
      </video>

      <AnimatePresence>
        {loading && !error && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute inset-0 flex items-center justify-center bg-ink/45"
          >
            <span className="h-8 w-8 animate-spin rounded-full border border-white/20 border-t-lav" />
          </motion.div>
        )}
      </AnimatePresence>

      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink/85 px-6 text-center">
          <p className="max-w-sm font-serif text-xl italic text-bone">The stream stopped.</p>
          <p className="max-w-md text-xs leading-relaxed text-tertiary">{error}</p>
          <button
            type="button"
            onClick={retry}
            className="rounded-full border border-white/20 px-5 py-2 text-[9px] uppercase tracking-[0.18em] text-secondary hover:border-lav/50 hover:text-bone"
          >
            Retry source
          </button>
        </div>
      )}

      {resumedAt != null && !loading && !error && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="absolute left-4 top-4 rounded-full border border-white/15 bg-ink/75 px-3 py-1.5 text-[9px] uppercase tracking-[0.16em] text-secondary backdrop-blur"
        >
          Resumed at {formatTime(resumedAt)}
        </motion.div>
      )}

      {/* control bar */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/70 to-transparent px-3 pb-3 pt-12 sm:px-4">
        <div className="relative mb-2">
          <div className="absolute left-0 top-1/2 h-[3px] w-full -translate-y-1/2 rounded-full bg-white/15" />
          <div
            className="absolute left-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-white/25"
            style={{ width: `${duration ? (buffered / duration) * 100 : 0}%` }}
          />
          <div
            className="absolute left-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-lav"
            style={{ width: `${duration ? (current / duration) * 100 : 0}%` }}
          />
          <input
            type="range"
            min={0}
            max={Math.max(1, duration)}
            step={0.1}
            value={Math.min(current, duration || 1)}
            onChange={(event) => seek(Number(event.target.value))}
            aria-label="Seek"
            className="relative z-10 w-full cursor-pointer appearance-none bg-transparent [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-bone"
            style={{ height: 16 }}
          />
        </div>

        <div className="flex items-center gap-2 text-bone">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? 'Pause' : 'Play'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-bone text-ink transition hover:bg-white"
          >
            {playing ? (
              <span className="flex gap-[3px]">
                <span className="h-3 w-[3px] bg-ink" />
                <span className="h-3 w-[3px] bg-ink" />
              </span>
            ) : (
              <Play size={13} />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              const video = videoRef.current
              if (video) video.muted = !video.muted
            }}
            aria-label={muted ? 'Unmute' : 'Mute'}
            className="hidden h-8 w-8 items-center justify-center rounded-full text-secondary hover:text-bone sm:flex"
          >
            {muted || volume === 0 ? (
              <span className="text-[10px]">MUTE</span>
            ) : (
              <span className="text-[10px]">VOL</span>
            )}
          </button>

          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(event) => changeVolume(Number(event.target.value))}
            aria-label="Volume"
            className="hidden w-20 cursor-pointer accent-lav sm:block"
          />

          <span className="ml-1 font-mono text-[10px] tabular-nums text-secondary">
            {formatTime(current)} / {formatTime(duration)}
          </span>

          <div className="ml-auto flex items-center gap-1">
            {hasPrevious && (
              <button
                type="button"
                onClick={onPrevious}
                aria-label="Previous episode"
                className="flex h-8 w-8 items-center justify-center rounded-full text-secondary hover:bg-white/10 hover:text-bone"
              >
                <ArrowLeft size={14} />
              </button>
            )}
            {hasNext && (
              <button
                type="button"
                onClick={onNext}
                aria-label="Next episode"
                className="flex h-8 w-8 items-center justify-center rounded-full text-secondary hover:bg-white/10 hover:text-bone"
              >
                <ArrowRight size={14} />
              </button>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowSettings((open) => !open)}
                aria-label="Playback settings and subtitles"
                aria-expanded={showSettings}
                className={cn(
                  'flex h-8 w-8 items-center justify-center rounded-full text-secondary hover:bg-white/10 hover:text-bone',
                  showSettings && 'bg-white/10 text-bone',
                )}
              >
                <Gear size={14} />
              </button>
              <AnimatePresence>
                {showSettings && (
                  <motion.div
                    initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.98 }}
                    className="absolute bottom-10 right-0 z-20 w-56 rounded-[6px] border border-white/12 bg-[#0d0a13] p-3 shadow-2xl"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[9px] uppercase tracking-[0.2em] text-tertiary">Speed</span>
                      <select
                        value={rate}
                        onChange={(event) => setRate(Number(event.target.value))}
                        aria-label="Playback speed"
                        className="rounded-sm border border-white/12 bg-ink px-2 py-1 text-[11px] text-bone"
                      >
                        {RATES.map((option) => (
                          <option key={option} value={option}>
                            {option}×
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <span className="mb-1 block text-[9px] uppercase tracking-[0.2em] text-tertiary">
                        Subtitles
                      </span>
                      <div className="max-h-40 space-y-0.5 overflow-y-auto">
                        <button
                          type="button"
                          onClick={() => setActiveSubtitle('off')}
                          className={cn(
                            'block w-full rounded-sm px-2 py-1.5 text-left text-[11px]',
                            activeSubtitle === 'off'
                              ? 'bg-white/10 text-bone'
                              : 'text-secondary hover:bg-white/5',
                          )}
                        >
                          Off
                        </button>
                        {subtitles.map((track) => (
                          <button
                            key={track.id}
                            type="button"
                            onClick={() => setActiveSubtitle(track.id)}
                            className={cn(
                              'block w-full rounded-sm px-2 py-1.5 text-left text-[11px]',
                              activeSubtitle === track.id
                                ? 'bg-white/10 text-bone'
                                : 'text-secondary hover:bg-white/5',
                            )}
                          >
                            {track.label} <span className="text-label">({track.language})</span>
                          </button>
                        ))}
                        {subtitles.length === 0 && (
                          <p className="px-2 py-1 text-[10px] text-label">
                            No subtitle tracks attached to this episode.
                          </p>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              className="flex h-8 w-8 items-center justify-center rounded-full text-secondary hover:bg-white/10 hover:text-bone"
            >
              {fullscreen ? <Close size={14} /> : <span className="text-[11px]">⤢</span>}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
