import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ApiError, watchApi } from '../lib/adminApi'
import { useAuth } from '../lib/auth'
import { cn } from '../lib/cn'
import { timeAgo } from '../lib/format'
import { communityApi, type AvailableTitle, type RoomSnapshot, type Sticker } from '../lib/communityApi'
import { usePageTitle } from '../lib/usePageTitle'
import { StickerGlyph, StickerPicker } from '../components/community/StickerPicker'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Film,
  Play,
  Sparkle,
  Star,
  User,
} from '../components/ui/Icons'

function clock(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${String(secs).padStart(2, '0')}`
}

function SyncScreen({
  room,
  onSent,
  episodes,
}: {
  room: RoomSnapshot
  onSent: (message: string) => void
  episodes: AvailableTitle['episodes']
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const hlsRef = useRef<{ destroy: () => void } | null>(null)
  const appliedRef = useRef(-1)
  const [sourceError, setSourceError] = useState('')
  const [ready, setReady] = useState(false)
  const [position, setPosition] = useState(room.playback.position || 0)
  const [sending, setSending] = useState(false)
  const [blocked, setBlocked] = useState(false)

  const episodeId = room.playback.episodeId || room.episodeId

  useEffect(() => {
    let cancelled = false
    setReady(false)
    setSourceError('')
    setBlocked(false)
    watchApi
      .source(episodeId)
      .then(async (payload) => {
        if (cancelled) return
        const video = videoRef.current
        if (!video) return
        hlsRef.current?.destroy()
        hlsRef.current = null
        const url = payload.source.url
        if (payload.source.type === 'hls' && !video.canPlayType('application/vnd.apple.mpegurl')) {
          const Hls = (await import('hls.js')).default
          if (!Hls.isSupported()) throw new Error('HLS is not supported in this browser.')
          const hls = new Hls({ enableWorker: false })
          hls.loadSource(url)
          hls.attachMedia(video)
          hlsRef.current = hls
        } else {
          video.src = url
        }
        video.currentTime = room.playback.position || 0
        if (room.playback.action === 'play') {
          video.play().catch(() => setBlocked(true))
        }
        setReady(true)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setSourceError(err instanceof ApiError ? err.message : 'No video source is attached to this episode.')
      })
    return () => {
      cancelled = true
      hlsRef.current?.destroy()
      hlsRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [episodeId])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    const playback = room.playback
    if (appliedRef.current === playback.version) {
      setPosition(video.currentTime || playback.position)
      return
    }
    appliedRef.current = playback.version
    const elapsed =
      playback.action === 'play' ? Math.max(0, (Date.now() - new Date(playback.at).getTime()) / 1000) : 0
    const expected = playback.position + elapsed
    if (Math.abs(video.currentTime - expected) > 1.2) video.currentTime = expected
    if (playback.action === 'play') video.play().catch(() => setBlocked(true))
    else video.pause()
    setPosition(expected)
  }, [room.playback])

  useEffect(() => {
    const timer = window.setInterval(() => {
      const video = videoRef.current
      if (video) setPosition(video.currentTime)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  const send = async (action: 'play' | 'pause' | 'seek' | 'episode', at?: number, nextEpisode?: string) => {
    setSending(true)
    try {
      await communityApi.roomState(room.code, {
        action,
        position: at ?? videoRef.current?.currentTime ?? 0,
        episodeId: nextEpisode || episodeId,
      })
      if (action === 'play') {
        setBlocked(false)
        videoRef.current?.play().catch(() => setBlocked(true))
      }
      if (action === 'pause') videoRef.current?.pause()
      onSent('Playback synced for the room.')
    } catch (err) {
      onSent(err instanceof ApiError ? err.message : 'Playback state could not be sent.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="overflow-hidden rounded-[6px] border border-white/[0.1] bg-black">
      <div className="relative aspect-video w-full bg-black">
        <video
          ref={videoRef}
          className="h-full w-full"
          playsInline
          muted={false}
          controls={false}
          poster={room.titleInfo?.poster || undefined}
          onLoadedMetadata={() => setReady(true)}
        />
        {!ready && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-plum via-ink to-black px-6 text-center">
            <Film size={24} className="text-lav/40" />
            <p className="mt-3 font-display text-lg text-bone/70">{room.titleInfo?.title || room.title}</p>
            <p className="mt-2 max-w-sm text-[10px] leading-relaxed text-bone/35">
              {sourceError || 'Preparing the synchronized preview…'}
            </p>
          </div>
        )}
        {blocked && (
          <button
            type="button"
            onClick={() => {
              videoRef.current?.play().then(() => setBlocked(false)).catch(() => undefined)
            }}
            className="absolute inset-0 flex flex-col items-center justify-center bg-ink/55 text-center backdrop-blur-sm"
          >
            <Play size={22} className="text-lav" />
            <span className="mt-3 text-[9px] uppercase tracking-[0.18em] text-bone/70">
              Tap to join playback
            </span>
            <span className="mt-1 text-[8px] uppercase tracking-[0.14em] text-bone/30">
              Your browser paused autoplay
            </span>
          </button>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
          <span className="rounded-full border border-white/20 bg-ink/70 px-2 py-1 text-[7.5px] uppercase tracking-[0.14em] text-bone/60 backdrop-blur">
            {room.status === 'open' ? 'live room' : 'closed'}
          </span>
          {room.titleInfo?.demo && (
            <span className="rounded-full border border-ember/30 bg-ink/70 px-2 py-1 text-[7.5px] uppercase tracking-[0.14em] text-ember/80 backdrop-blur">
              demo stream · not anime
            </span>
          )}
        </div>
        <div className="absolute bottom-3 right-3 rounded-full border border-white/15 bg-ink/70 px-2.5 py-1 font-mono text-[10px] tabular-nums text-bone/70 backdrop-blur">
          {clock(position)}
        </div>
      </div>

      <div className="border-t border-white/[0.08] bg-[#0b0911] p-3 sm:p-4">
        {room.isHost ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={sending || room.status !== 'open'}
                onClick={() => void send(room.playback.action === 'play' ? 'pause' : 'play')}
                className="flex h-9 items-center gap-2 rounded-full border border-lav/35 bg-lav/[0.08] px-4 text-[8.5px] uppercase tracking-[0.16em] text-lav disabled:opacity-35"
              >
                <Play size={11} /> {room.playback.action === 'play' ? 'Pause for all' : 'Play for all'}
              </button>
              <span className="text-[8px] uppercase tracking-[0.14em] text-bone/25">
                You are the host · controls sync everyone
              </span>
            </div>
            {episodes.length > 1 && (
              <label className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-[8px] uppercase tracking-[0.14em] text-bone/25">Episode</span>
                <select
                  value={episodeId}
                  disabled={sending || room.status !== 'open'}
                  onChange={(event) => void send('episode', 0, event.target.value)}
                  className="rounded-sm border border-white/12 bg-[#0b0911] px-2.5 py-1.5 text-[10px] text-bone/70 focus:border-lav/45 focus:outline-none"
                >
                  {episodes.map((episode) => (
                    <option key={episode.id} value={episode.id}>
                      S{episode.season} · E{episode.number} — {episode.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <input
              type="range"
              min={0}
              max={600}
              step={1}
              value={Math.min(600, position)}
              disabled={sending || room.status !== 'open'}
              onChange={(event) => setPosition(Number(event.target.value))}
              onMouseUp={(event) => void send('seek', Number((event.target as HTMLInputElement).value))}
              onTouchEnd={(event) => void send('seek', Number((event.target as HTMLInputElement).value))}
              aria-label="Seek for the room"
              className="mt-3 h-1 w-full cursor-pointer appearance-none rounded-full bg-white/15"
              style={{ accentColor: '#CBB9E8' }}
            />
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[8.5px] uppercase tracking-[0.14em] text-bone/35">
              Host-controlled playback · you are synced to {room.playback.by}
            </p>
            <p className="font-mono text-[9px] text-bone/25">{clock(position)}</p>
          </div>
        )}
      </div>
    </div>
  )
}

export default function WatchRoom() {
  const { code = '' } = useParams()
  const roomCode = code.toUpperCase()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [room, setRoom] = useState<RoomSnapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [syncedAt, setSyncedAt] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [stickers, setStickers] = useState<Sticker[]>([])
  const [episodes, setEpisodes] = useState<AvailableTitle['episodes']>([])
  const [copied, setCopied] = useState(false)
  const chatEndRef = useRef<HTMLDivElement | null>(null)

  usePageTitle(room ? `Watch Together · ${room.title}` : 'Watch Together')

  const fetchRoom = useCallback(async (autoJoin: boolean) => {
    try {
      let payload
      try {
        payload = await communityApi.room(roomCode)
      } catch (err) {
        if (autoJoin && user && err instanceof ApiError && err.status === 403) {
          await communityApi.joinRoom(roomCode)
          payload = await communityApi.room(roomCode)
        } else {
          throw err
        }
      }
      setRoom(payload.room)
      setSyncedAt(Date.now())
      setError('')
    } catch (err) {
      const messageText =
        err instanceof ApiError
          ? err.status === 403
            ? 'Join this room with its code from the lobby first.'
            : err.message
          : 'The room could not be reached.'
      setError(messageText)
    } finally {
      setLoading(false)
    }
  }, [roomCode, user])

  useEffect(() => {
    if (!user) {
      setLoading(false)
      return
    }
    setLoading(true)
    void fetchRoom(true)
  }, [fetchRoom, user])

  useEffect(() => {
    if (!room || room.status !== 'open') return
    const timer = window.setInterval(() => {
      void fetchRoom(false)
    }, 2000)
    return () => window.clearInterval(timer)
  }, [room?.status, fetchRoom, room])

  useEffect(() => {
    communityApi
      .stickers()
      .then((payload) => setStickers(payload.stickers))
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    if (!room) return
    communityApi
      .roomsAvailable()
      .then((payload) => {
        const title = payload.titles.find((item) => item.id === room.animeId)
        setEpisodes(title?.episodes || [])
      })
      .catch(() => setEpisodes([]))
  }, [room?.animeId])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [room?.messages.length])

  const stickerMap = useMemo(() => new Map(stickers.map((sticker) => [sticker.id, sticker])), [stickers])

  const sendMessage = async (payload: { body?: string; sticker?: string }) => {
    if (!room) return
    setSending(true)
    try {
      await communityApi.roomMessage(room.code, payload)
      setMessage('')
      await fetchRoom(false)
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'The message was not sent.')
    } finally {
      setSending(false)
    }
  }

  const invite = async () => {
    const url = `${window.location.origin}/community/watch/${roomCode}`
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    } catch {
      window.prompt('Copy the invite link', url)
    }
  }

  if (!user) {
    return (
      <div className="shell flex min-h-[70vh] flex-col items-center justify-center py-24 text-center">
        <User size={22} className="text-lav/40" />
        <p className="eyebrow mt-4">Watch Together</p>
        <h1 className="mt-2 font-display text-3xl font-semibold text-bone">Sign in to enter room {roomCode}</h1>
        <p className="mt-3 max-w-sm text-[11.5px] leading-relaxed text-bone/40">
          Rooms are private to signed-in members with the code. The host controls playback; chat and
          reactions persist for moderation.
        </p>
        <div className="mt-6 flex gap-2">
          <Link to="/login" className="rounded-full bg-bone px-5 py-2.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-ink">
            Sign in
          </Link>
          <Link to="/community/watch" className="rounded-full border border-white/15 px-5 py-2.5 text-[9px] uppercase tracking-[0.16em] text-bone/60">
            The lobby
          </Link>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="shell pb-24 pt-[130px]">
        <div className="skeleton h-8 w-48 rounded-sm" />
        <div className="skeleton mt-5 aspect-video w-full rounded-[6px]" />
      </div>
    )
  }

  if (!room) {
    return (
      <div className="shell flex min-h-[70vh] flex-col items-center justify-center py-24 text-center">
        <Film size={22} className="text-lav/40" />
        <p className="eyebrow mt-4">Room {roomCode}</p>
        <h1 className="mt-2 font-display text-3xl font-semibold text-bone">This door is not open</h1>
        <p className="mt-3 max-w-sm text-[11.5px] leading-relaxed text-bone/40">{error}</p>
        <Link
          to="/community/watch"
          className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 text-[9px] uppercase tracking-[0.18em] text-bone/65 hover:border-lav/45"
        >
          <ArrowLeft size={11} /> Back to the lobby
        </Link>
      </div>
    )
  }

  const host = room.isHost
  const closed = room.status !== 'open'

  return (
    <div className="pb-24 pt-[100px] md:pt-[108px]">
      <div className="shell">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/community/watch"
            className="inline-flex items-center gap-2 text-[9px] uppercase tracking-[0.18em] text-bone/35 transition hover:text-bone"
          >
            <ArrowLeft size={12} /> Watch Together
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                'flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[8px] uppercase tracking-[0.14em]',
                closed
                  ? 'border-white/12 text-bone/30'
                  : syncedAt
                    ? 'border-emerald-300/25 text-emerald-200/70'
                    : 'border-ember/25 text-ember/70',
              )}
            >
              <span className={cn('h-1.5 w-1.5 rounded-full', closed ? 'bg-bone/25' : 'animate-pulse bg-emerald-300/80')} />
              {closed ? 'room closed' : syncedAt ? `synced ${timeAgo(syncedAt)}` : 'connecting'}
            </span>
            <button
              type="button"
              onClick={() => void invite()}
              className="flex items-center gap-1.5 rounded-full border border-white/12 px-3 py-1.5 text-[8px] uppercase tracking-[0.14em] text-bone/50 hover:border-lav/40 hover:text-bone"
            >
              {copied ? <Check size={9} /> : <ArrowRight size={9} />}
              {copied ? 'link copied' : 'copy invite'}
            </button>
          </div>
        </div>

        <header className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow mb-1.5">Room {room.code} · {room.privacy === 'link' ? 'invite link' : 'private'}</p>
            <h1 className="font-display text-[clamp(1.6rem,3.6vw,2.7rem)] font-extrabold uppercase leading-[0.98] tracking-[-0.03em] text-bone">
              {room.title}
            </h1>
            <p className="mt-2 flex flex-wrap items-center gap-3 text-[9px] uppercase tracking-[0.16em] text-bone/30">
              <span>{room.titleInfo?.title || 'Unknown title'}</span>
              <span>{room.members.length} in the room</span>
              <span>hosted by {room.members.find((member) => member.host)?.name || 'the host'}</span>
            </p>
          </div>
          {host ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Close the room for everyone?')) {
                    void communityApi.closeRoom(room.code).then(() => fetchRoom(false)).catch(() => undefined)
                  }
                }}
                disabled={closed}
                className="rounded-full border border-red-400/25 px-4 py-2 text-[8px] uppercase tracking-[0.14em] text-red-300/80 hover:border-red-400/50 disabled:opacity-30"
              >
                Close room
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                void communityApi
                  .leaveRoom(room.code)
                  .then(() => navigate('/community/watch'))
                  .catch(() => undefined)
              }}
              className="rounded-full border border-white/12 px-4 py-2 text-[8px] uppercase tracking-[0.14em] text-bone/50 hover:text-bone"
            >
              Leave room
            </button>
          )}
        </header>

        {error && (
          <p role="alert" className="mt-4 rounded-sm border border-red-400/25 bg-red-400/[0.06] px-3 py-2 text-[10.5px] text-red-200/80">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="mt-4 rounded-sm border border-lav/25 bg-lav/[0.05] px-3 py-2 text-[10.5px] text-lav/85">
            {notice}
          </p>
        )}
        {closed && (
          <p className="mt-4 rounded-sm border border-white/12 bg-white/[0.02] px-3 py-2 text-[10px] uppercase tracking-[0.14em] text-bone/35">
            This room has closed. Playback and chat are locked; the record remains readable.
          </p>
        )}

        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div>
            <SyncScreen room={room} onSent={setNotice} episodes={episodes} />
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-sm border border-white/[0.07] p-4">
                <p className="text-[8px] uppercase tracking-[0.18em] text-bone/30">Participants</p>
                <ul className="mt-2.5 space-y-2">
                  {room.members.map((member) => (
                    <li key={member.id} className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-[8px] font-semibold uppercase text-lav/70">
                        {member.name.slice(0, 1)}
                      </span>
                      <Link to={`/community/u/${member.id}`} className="min-w-0 flex-1 truncate text-[10.5px] text-bone/60 hover:text-lav">
                        {member.name}
                      </Link>
                      {member.host && <span className="text-[7px] uppercase tracking-[0.14em] text-ember/70">host</span>}
                      {host && !member.host && (
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Remove ${member.name} from the room?`)) {
                              void communityApi.kick(room.code, member.id).then(() => fetchRoom(false)).catch(() => undefined)
                            }
                          }}
                          className="text-[7px] uppercase tracking-[0.12em] text-bone/20 hover:text-red-300"
                        >
                          remove
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-sm border border-white/[0.07] p-4">
                <p className="text-[8px] uppercase tracking-[0.18em] text-bone/30">Sync architecture</p>
                <p className="mt-2 text-[10px] leading-relaxed text-bone/35">
                  Playback state is persisted in SQLite and versioned. Every member polls the room
                  every two seconds; a version change seeks anyone more than 1.2s out of position.
                  The same model can move to WebSockets without changing the authority rules: the
                  host writes, the server records, clients converge.
                </p>
                <p className="mt-2 flex items-center gap-1.5 text-[8px] uppercase tracking-[0.12em] text-bone/20">
                  <Sparkle size={8} /> server time {new Date(room.serverTime).toLocaleTimeString()}
                </p>
              </div>
            </div>
          </div>

          <aside className="flex min-h-[520px] flex-col rounded-[6px] border border-white/[0.08] bg-white/[0.015]">
            <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
              <p className="text-[8.5px] uppercase tracking-[0.18em] text-bone/35">Room chat</p>
              <span className="text-[8px] uppercase tracking-[0.12em] text-bone/20">{room.messages.length} messages</span>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3" style={{ maxHeight: 440 }}>
              {room.messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-10 text-center">
                  <Star size={16} className="text-lav/35" />
                  <p className="mt-3 text-[10.5px] text-bone/40">The room is quiet.</p>
                  <p className="mt-1 max-w-[200px] text-[9px] leading-relaxed text-bone/25">
                    Say hello, call the scene, or send a sticker.
                  </p>
                </div>
              ) : (
                room.messages.map((item) => {
                  const sticker = item.sticker ? stickerMap.get(item.sticker) : null
                  return (
                    <div key={item.id} className="flex gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/10 text-[8px] font-semibold uppercase text-lav/60">
                        {item.user.name.slice(0, 1)}
                      </span>
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-baseline gap-1.5">
                          <span className="text-[9.5px] font-semibold text-bone/65">{item.user.name}</span>
                          <span className="text-[7.5px] uppercase tracking-[0.1em] text-bone/20">
                            {timeAgo(Date.parse(item.createdAt))}
                          </span>
                        </p>
                        {sticker ? (
                          <div className="mt-1 flex items-center gap-2">
                            <StickerGlyph sticker={sticker} size="sm" />
                            <span className="text-[8px] uppercase tracking-[0.1em] text-bone/25">{sticker.name}</span>
                          </div>
                        ) : (
                          <p className="mt-0.5 break-words text-[10.5px] leading-relaxed text-bone/55">{item.body}</p>
                        )}
                      </div>
                    </div>
                  )
                })
              )}
              <div ref={chatEndRef} />
            </div>
            <div className="border-t border-white/[0.07] p-3">
              <div className="flex gap-1.5">
                <button
                  type="button"
                  disabled={closed}
                  onClick={() => setPickerOpen(true)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/12 text-bone/45 hover:border-lav/40 hover:text-lav disabled:opacity-30"
                  aria-label="Open sticker picker"
                >
                  <Star size={13} />
                </button>
                <input
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey && message.trim()) {
                      event.preventDefault()
                      void sendMessage({ body: message })
                    }
                  }}
                  disabled={closed}
                  placeholder={closed ? 'Room closed' : 'Message the room…'}
                  aria-label="Room message"
                  className="min-w-0 flex-1 rounded-full border border-white/10 bg-[#0b0911] px-3 text-[11px] text-bone/75 placeholder:text-bone/25 focus:border-lav/40 focus:outline-none disabled:opacity-40"
                />
                <button
                  type="button"
                  disabled={closed || sending || !message.trim()}
                  onClick={() => void sendMessage({ body: message })}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-bone text-ink disabled:opacity-30"
                  aria-label="Send message"
                >
                  <ArrowRight size={12} />
                </button>
              </div>
              <p className="mt-2 text-[7.5px] uppercase tracking-[0.12em] text-bone/20">
                {host ? 'Host controls playback · chat is visible to members' : 'Only the host changes playback'}
              </p>
            </div>
          </aside>
        </div>
      </div>

      <StickerPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Send to the room"
        onPick={(picked) => void sendMessage({ sticker: picked.id })}
      />
    </div>
  )
}
