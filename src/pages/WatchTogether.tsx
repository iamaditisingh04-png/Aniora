import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError } from '../lib/adminApi'
import { useAuth } from '../lib/auth'
import { cn } from '../lib/cn'
import { communityApi, type AvailableTitle } from '../lib/communityApi'
import { usePageTitle } from '../lib/usePageTitle'
import { SmartImage } from '../components/ui/SmartImage'
import { Button } from '../components/ui/Button'
import { ArrowRight, Film, Sparkle, User } from '../components/ui/Icons'

export default function WatchTogether() {
  usePageTitle('Watch Together · synchronized rooms')
  const { user } = useAuth()
  const navigate = useNavigate()
  const [titles, setTitles] = useState<AvailableTitle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [animeId, setAnimeId] = useState('')
  const [episodeId, setEpisodeId] = useState('')
  const [roomName, setRoomName] = useState('')
  const [privacy, setPrivacy] = useState<'private' | 'link'>('private')
  const [busy, setBusy] = useState(false)
  const [code, setCode] = useState('')
  const [joining, setJoining] = useState(false)

  useEffect(() => {
    communityApi
      .roomsAvailable()
      .then((payload) => {
        setTitles(payload.titles)
        const first = payload.titles[0]
        if (first) {
          setAnimeId(first.id)
          setEpisodeId(first.episodes[0]?.id || '')
        }
      })
      .catch(() => setError('The room lobby could not load the licensed catalogue.'))
      .finally(() => setLoading(false))
  }, [])

  const selected = useMemo(() => titles.find((title) => title.id === animeId) || null, [titles, animeId])

  const create = async () => {
    if (!selected) return
    setBusy(true)
    setError('')
    try {
      const payload = await communityApi.createRoom({
        animeId: selected.id,
        episodeId: episodeId || undefined,
        title: roomName || `${selected.title} · Watch Together`,
        privacy,
      })
      navigate(`/community/watch/${payload.code}`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The room could not be opened.')
      setBusy(false)
    }
  }

  const join = async () => {
    const normalized = code.trim().toUpperCase()
    if (!normalized) return
    setJoining(true)
    setError('')
    try {
      await communityApi.joinRoom(normalized)
      navigate(`/community/watch/${normalized}`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That code did not open a room.')
      setJoining(false)
    }
  }

  return (
    <div className="pb-24 pt-[104px]">
      <header className="relative overflow-hidden border-b border-white/[0.06] pb-12 pt-8">
        <div className="pointer-events-none absolute -right-20 top-0 h-[400px] w-[560px] rounded-full bg-grape/15 blur-[130px]" />
        <div className="shell relative">
          <p className="eyebrow">Watch Together</p>
          <h1 className="mt-3 max-w-3xl font-display text-[clamp(2.1rem,5vw,4rem)] font-extrabold uppercase leading-[0.93] tracking-[-0.04em] text-bone">
            Same second.
            <br />
            <span className="font-serif font-normal normal-case italic text-lav">Same room.</span>
          </h1>
          <p className="mt-4 max-w-xl text-[12px] leading-relaxed text-bone/40">
            A private room with a host, a participant list, synchronized play, pause, seek and
            episode changes, plus chat and stickers. Rooms are limited to titles ANIORA is licensed
            to stream or a clearly labelled demo.
          </p>
          <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-ember/25 bg-ember/[0.04] px-3 py-1.5 text-[8px] uppercase tracking-[0.14em] text-ember/70">
            <Sparkle size={9} /> Synchronisation is real; the catalogue here is the demo test stream
          </p>
        </div>
      </header>

      <div className="shell mt-8">
        {error && (
          <p role="alert" className="mb-5 rounded-sm border border-red-400/25 bg-red-400/[0.06] px-4 py-3 text-[11px] text-red-200/80">
            {error}
          </p>
        )}

        <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:gap-10">
          <section>
            <div className="flex items-end justify-between border-b border-white/[0.08] pb-3">
              <div>
                <p className="eyebrow mb-1.5">Host a room</p>
                <h2 className="font-display text-xl font-semibold text-bone">Open the screening</h2>
              </div>
              <span className="text-[8px] uppercase tracking-[0.14em] text-bone/20">3 rooms / 30 min</span>
            </div>

            {!user ? (
              <div className="mt-4 rounded-[6px] border border-dashed border-white/12 p-8 text-center">
                <User size={19} className="mx-auto text-lav/40" />
                <p className="mt-3 font-display text-lg text-bone/70">Sign in to host or join</p>
                <p className="mx-auto mt-1.5 max-w-sm text-[10.5px] leading-relaxed text-bone/30">
                  Rooms are tied to accounts so the host, participants and moderation trail are real.
                </p>
                <Link
                  to="/login"
                  className="mt-4 inline-flex rounded-full bg-bone px-5 py-2.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-ink"
                >
                  Sign in
                </Link>
              </div>
            ) : loading ? (
              <div className="skeleton mt-4 h-64 rounded-[6px]" />
            ) : titles.length === 0 ? (
              <div className="mt-4 rounded-[6px] border border-dashed border-white/10 p-6">
                <Film size={18} className="text-lav/40" />
                <p className="mt-3 font-display text-lg text-bone/70">No licensed titles are ready yet.</p>
                <p className="mt-1.5 max-w-md text-[10.5px] leading-relaxed text-bone/30">
                  Watch Together only synchronises content ANIORA owns or has cleared. An
                  administrator can attach a licensed source in the Admin Studio; the platform will
                  not fake a stream.
                </p>
              </div>
            ) : (
              <div className="mt-4 rounded-[6px] border border-white/[0.08] bg-white/[0.018] p-5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="sm:col-span-2">
                    <span className="mb-1 block text-[8px] uppercase tracking-[0.18em] text-bone/35">Title</span>
                    <select
                      value={animeId}
                      onChange={(event) => {
                        const next = titles.find((title) => title.id === event.target.value)
                        setAnimeId(event.target.value)
                        setEpisodeId(next?.episodes[0]?.id || '')
                      }}
                      className="w-full rounded-sm border border-white/12 bg-[#0b0911] px-3 py-2.5 text-[12px] text-bone/80 focus:border-lav/45 focus:outline-none"
                    >
                      {titles.map((title) => (
                        <option key={title.id} value={title.id}>
                          {title.title} · {title.demo ? 'demo stream' : `${title.licenseStatus} rights`}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span className="mb-1 block text-[8px] uppercase tracking-[0.18em] text-bone/35">Episode</span>
                    <select
                      value={episodeId}
                      onChange={(event) => setEpisodeId(event.target.value)}
                      className="w-full rounded-sm border border-white/12 bg-[#0b0911] px-3 py-2.5 text-[12px] text-bone/80 focus:border-lav/45 focus:outline-none"
                    >
                      {selected?.episodes.map((episode) => (
                        <option key={episode.id} value={episode.id}>
                          S{episode.season} · E{episode.number} — {episode.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span className="mb-1 block text-[8px] uppercase tracking-[0.18em] text-bone/35">Room name</span>
                    <input
                      value={roomName}
                      onChange={(event) => setRoomName(event.target.value)}
                      placeholder="Friday screening"
                      className="w-full rounded-sm border border-white/12 bg-[#0b0911] px-3 py-2.5 text-[12px] text-bone/80 focus:border-lav/45 focus:outline-none"
                    />
                  </label>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
                  <div className="flex gap-1">
                    {(['private', 'link'] as const).map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setPrivacy(option)}
                        className={cn(
                          'rounded-full border px-3 py-1.5 text-[8px] uppercase tracking-[0.14em] transition',
                          privacy === option
                            ? 'border-lav/40 bg-lav/[0.07] text-lav'
                            : 'border-white/10 text-bone/30',
                        )}
                      >
                        {option === 'private' ? 'Private' : 'Invite link'}
                      </button>
                    ))}
                  </div>
                  <Button size="sm" disabled={busy || !episodeId} onClick={() => void create()}>
                    {busy ? 'Opening…' : 'Create room'}
                  </Button>
                </div>
                <p className="mt-3 text-[9px] leading-relaxed text-bone/25">
                  The invite link is the room code. Only signed-in members with the code can enter,
                  and the host controls playback.
                </p>
              </div>
            )}
          </section>

          <aside className="space-y-5">
            <div className="rounded-[6px] border border-white/[0.08] bg-white/[0.018] p-5">
              <p className="eyebrow mb-2">Join with a code</p>
              <p className="text-[10.5px] leading-relaxed text-bone/35">
                Six characters, case-insensitive. The host shares it directly or through the invite
                link.
              </p>
              <div className="mt-3 flex gap-2">
                <input
                  value={code}
                  onChange={(event) => setCode(event.target.value.toUpperCase())}
                  maxLength={12}
                  placeholder="A1B2C3"
                  aria-label="Room code"
                  className="min-w-0 flex-1 rounded-sm border border-white/12 bg-[#0b0911] px-3 py-2.5 font-mono text-sm tracking-[0.2em] text-bone/85 uppercase placeholder:text-bone/20 focus:border-lav/45 focus:outline-none"
                />
                <Button size="sm" disabled={!user || joining || code.trim().length < 4} onClick={() => void join()}>
                  {joining ? 'Joining…' : 'Join'}
                </Button>
              </div>
              {!user && (
                <p className="mt-2 text-[8.5px] uppercase tracking-[0.12em] text-bone/25">
                  <Link to="/login" className="text-lav">Sign in</Link> before joining
                </p>
              )}
            </div>

            <div className="rounded-[6px] border border-white/[0.08] p-5">
              <p className="eyebrow mb-3">What syncs</p>
              <ul className="space-y-2.5 text-[10.5px] leading-relaxed text-bone/40">
                <li className="flex gap-2">
                  <ArrowRight size={10} className="mt-1 shrink-0 text-lav/50" /> Play, pause, seek and
                  episode changes from the host.
                </li>
                <li className="flex gap-2">
                  <ArrowRight size={10} className="mt-1 shrink-0 text-lav/50" /> Chat and stickers,
                  rate-limited and persisted.
                </li>
                <li className="flex gap-2">
                  <ArrowRight size={10} className="mt-1 shrink-0 text-lav/50" /> Connection state is
                  polled every two seconds; drift over 1.2 seconds is corrected.
                </li>
                <li className="flex gap-2">
                  <ArrowRight size={10} className="mt-1 shrink-0 text-lav/50" /> Closing a room stops
                  membership; the transcript is retained for moderation.
                </li>
              </ul>
            </div>

            {selected?.demo && (
              <div className="rounded-[6px] border border-ember/20 bg-ember/[0.03] p-4">
                <p className="text-[8px] uppercase tracking-[0.16em] text-ember/70">Demo disclosure</p>
                <p className="mt-1.5 text-[10px] leading-relaxed text-bone/35">
                  “{selected.title}” is a public engineering test pattern, not anime and not licensed
                  anime content. Real rooms use only titles with recorded distribution rights.
                </p>
              </div>
            )}
          </aside>
        </div>

        <section className="mt-10 grid gap-3 sm:grid-cols-3">
          {titles.map((title) => (
            <div key={title.id} className="flex gap-3 rounded-[5px] border border-white/[0.07] p-3">
              <div className="h-16 w-11 shrink-0 overflow-hidden rounded-[2px] bg-plum">
                {title.poster ? (
                  <SmartImage src={title.poster} alt="" className="h-full w-full" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-lav/30">
                    <Film size={14} />
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-[11px] text-bone/70">{title.title}</p>
                <p className="mt-1 text-[8px] uppercase tracking-[0.14em] text-bone/25">
                  {title.episodes.length} episode{title.episodes.length === 1 ? '' : 's'} ·{' '}
                  {title.demo ? 'demo' : title.licenseStatus}
                </p>
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  )
}
