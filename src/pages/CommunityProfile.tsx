import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ApiError } from '../lib/adminApi'
import { useAuth } from '../lib/auth'
import { cn } from '../lib/cn'
import { timeAgo } from '../lib/format'
import { communityApi, type CommunityProfile as ProfilePayload } from '../lib/communityApi'
import { usePageTitle } from '../lib/usePageTitle'
import { SmartImage } from '../components/ui/SmartImage'
import { Button } from '../components/ui/Button'
import { ArrowLeft, ArrowRight, Check, Film, Star } from '../components/ui/Icons'

const AVATARS = [
  'from-purple/60 via-plum-deep to-ink text-lav',
  'from-ember/40 via-plum-deep to-ink text-ember',
  'from-grape/60 via-plum-deep to-ink text-bone',
  'from-lav/25 via-plum-deep to-ink text-lav',
]

const titleHref = (id: string | number) =>
  String(id).startsWith('anime_') ? `/watch/${id}` : `/anime/${id}`

function ToggleRow({
  label,
  note,
  checked,
  onChange,
}: {
  label: string
  note: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-start justify-between gap-4 border-b border-white/[0.06] py-3 text-left last:border-0"
    >
      <span>
        <span className="block text-[10.5px] text-bone/70">{label}</span>
        <span className="mt-0.5 block text-[9px] leading-relaxed text-bone/25">{note}</span>
      </span>
      <span
        className={cn(
          'relative mt-0.5 h-5 w-9 shrink-0 rounded-full border transition',
          checked ? 'border-lav/50 bg-lav/25' : 'border-white/15 bg-white/[0.04]',
        )}
      >
        <span
          className={cn(
            'absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full transition-all',
            checked ? 'left-[18px] bg-lav' : 'left-[3px] bg-bone/40',
          )}
        />
      </span>
    </button>
  )
}

export default function CommunityProfile() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const reduce = useReducedMotion()
  const [profile, setProfile] = useState<ProfilePayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [favorites, setFavorites] = useState('')
  const [characters, setCharacters] = useState('')

  usePageTitle(profile ? `${profile.user.name} · community profile` : 'Community profile')

  const load = () => {
    setLoading(true)
    communityApi
      .profile(id)
      .then((payload) => {
        setProfile(payload)
        setFavorites(payload.settings.favoriteAnime.join(', '))
        setCharacters(payload.settings.favoriteCharacters.join(', '))
        setError('')
      })
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : 'This community profile could not be loaded.'),
      )
      .finally(() => setLoading(false))
  }

  useEffect(load, [id])

  const save = async () => {
    if (!profile) return
    setBusy(true)
    setError('')
    try {
      await communityApi.saveProfile({
        public: profile.settings.public,
        showLibrary: profile.settings.showLibrary,
        showActivity: profile.settings.showActivity,
        favoriteAnime: favorites
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
          .slice(0, 8),
        favoriteCharacters: characters
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
          .slice(0, 8),
      })
      setNotice('Visibility and favorites saved.')
      setEditing(false)
      load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The profile was not saved.')
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="shell pb-24 pt-[130px]">
        <div className="skeleton h-28 w-full rounded-[6px]" />
        <div className="skeleton mt-4 h-48 w-full rounded-[6px]" />
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="shell flex min-h-[70vh] flex-col items-center justify-center py-24 text-center">
        <p className="eyebrow mb-3">Community profile</p>
        <h1 className="font-display text-3xl font-semibold text-bone">Nothing public here</h1>
        <p className="mt-3 max-w-sm text-[11.5px] leading-relaxed text-bone/40">
          {error || 'This member keeps their community profile private.'}
        </p>
        <Link
          to="/community"
          className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 text-[9px] uppercase tracking-[0.18em] text-bone/65 hover:border-lav/45"
        >
          <ArrowLeft size={11} /> Community
        </Link>
      </div>
    )
  }

  const activeAnime = profile.library.filter((entry) => entry.status === 'watching').slice(0, 6)
  const otherAnime = profile.library.filter((entry) => entry.status !== 'watching').slice(0, 6)

  return (
    <div className="pb-24 pt-[104px]">
      <header className="relative overflow-hidden border-b border-white/[0.06] pb-10 pt-8">
        <div className="pointer-events-none absolute left-1/4 top-0 h-[320px] w-[520px] rounded-full bg-purple/15 blur-[120px]" />
        <div className="shell relative">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <motion.div
                initial={reduce ? false : { opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className={cn(
                  'flex h-[92px] w-[92px] shrink-0 items-center justify-center rounded-full border border-lav/25 bg-gradient-to-br font-display text-2xl font-bold uppercase',
                  AVATARS[Math.abs(profile.user.avatar) % AVATARS.length],
                )}
              >
                {profile.user.name.slice(0, 1)}
              </motion.div>
              <div>
                <p className="eyebrow">Community profile</p>
                <h1 className="mt-2 font-display text-[clamp(1.8rem,4vw,3rem)] font-bold leading-none tracking-[-0.03em] text-bone">
                  {profile.user.name}
                </h1>
                <p className="mt-2 flex flex-wrap items-center gap-2 text-[8.5px] uppercase tracking-[0.16em] text-bone/30">
                  <span>member since {new Date(profile.memberSince).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}</span>
                  {profile.user.role === 'admin' && <span className="text-lav/70">Archivist</span>}
                  {!profile.settings.public && <span className="text-ember/60">private profile</span>}
                </p>
                {profile.bio && <p className="mt-2 max-w-lg font-serif text-sm italic text-bone/45">{profile.bio}</p>}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {profile.self ? (
                <Button variant="outline" size="sm" onClick={() => setEditing((value) => !value)}>
                  {editing ? 'Close settings' : 'Privacy & favorites'}
                </Button>
              ) : user ? (
                <button
                  type="button"
                  onClick={() => {
                    void communityApi.block(profile.user.id).then(load).catch(() => undefined)
                  }}
                  className={cn(
                    'rounded-full border px-4 py-2 text-[8.5px] uppercase tracking-[0.16em] transition',
                    profile.blocked
                      ? 'border-lav/40 text-lav'
                      : 'border-white/12 text-bone/40 hover:border-ember/35 hover:text-ember',
                  )}
                >
                  {profile.blocked ? 'Unblock member' : 'Block member'}
                </button>
              ) : null}
              <Link
                to="/community"
                className="rounded-full border border-white/12 px-4 py-2 text-[8.5px] uppercase tracking-[0.16em] text-bone/45 hover:text-bone"
              >
                Community
              </Link>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 border-t border-white/[0.07] pt-5 sm:grid-cols-5">
            {[
              { label: 'Comments', value: profile.stats.comments },
              { label: 'Arguments', value: profile.stats.arguments },
              { label: 'Debate votes', value: profile.stats.debateVotes },
              { label: 'Requests', value: profile.stats.requests },
              { label: 'Reactions', value: profile.stats.reactionsGiven },
            ].map((stat) => (
              <div key={stat.label}>
                <p className="font-display text-2xl font-semibold leading-none text-bone/90">{stat.value}</p>
                <p className="mt-1.5 text-[8px] uppercase tracking-[0.18em] text-bone/25">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </header>

      <div className="shell mt-8">
        {notice && (
          <p role="status" className="mb-5 rounded-sm border border-lav/25 bg-lav/[0.05] px-4 py-3 text-[11px] text-lav/85">
            {notice}
          </p>
        )}
        {error && (
          <p role="alert" className="mb-5 rounded-sm border border-red-400/25 bg-red-400/[0.06] px-4 py-3 text-[11px] text-red-200/80">
            {error}
          </p>
        )}

        {editing && profile.self && (
          <section className="mb-6 rounded-[6px] border border-lav/20 bg-lav/[0.02] p-5">
            <p className="eyebrow mb-2">Privacy controls</p>
            <p className="text-[10.5px] leading-relaxed text-bone/35">
              These switches control the public community page only. Your ANIORA account and shelf
              stay yours.
            </p>
            <div className="mt-2">
              <ToggleRow
                label="Public community profile"
                note="Off hides the profile, activity, badges and favorites from everyone except you."
                checked={profile.settings.public}
                onChange={(value) =>
                  setProfile({ ...profile, settings: { ...profile.settings, public: value } })
                }
              />
              <ToggleRow
                label="Show my library"
                note="Displays up to twelve recent shelf entries with progress."
                checked={profile.settings.showLibrary}
                onChange={(value) =>
                  setProfile({ ...profile, settings: { ...profile.settings, showLibrary: value } })
                }
              />
              <ToggleRow
                label="Show recent community activity"
                note="Displays your latest visible comments and which thread they belong to."
                checked={profile.settings.showActivity}
                onChange={(value) =>
                  setProfile({ ...profile, settings: { ...profile.settings, showActivity: value } })
                }
              />
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label>
                <span className="mb-1 block text-[8px] uppercase tracking-[0.18em] text-bone/35">
                  Favorite anime (comma separated)
                </span>
                <input
                  value={favorites}
                  onChange={(event) => setFavorites(event.target.value)}
                  placeholder="Frieren, Monogatari, …"
                  className="w-full rounded-sm border border-white/12 bg-[#0b0911] px-3 py-2.5 text-[12px] text-bone/80 focus:border-lav/45 focus:outline-none"
                />
              </label>
              <label>
                <span className="mb-1 block text-[8px] uppercase tracking-[0.18em] text-bone/35">
                  Favorite characters
                </span>
                <input
                  value={characters}
                  onChange={(event) => setCharacters(event.target.value)}
                  placeholder="Frieren, Luffy, …"
                  className="w-full rounded-sm border border-white/12 bg-[#0b0911] px-3 py-2.5 text-[12px] text-bone/80 focus:border-lav/45 focus:outline-none"
                />
              </label>
            </div>
            <div className="mt-4 flex justify-end">
              <Button size="sm" disabled={busy} onClick={() => void save()}>
                {busy ? 'Saving…' : 'Save profile settings'}
              </Button>
            </div>
          </section>
        )}

        <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:gap-12">
          <div className="space-y-10">
            <section>
              <div className="flex items-end justify-between border-b border-white/[0.08] pb-3">
                <div>
                  <p className="eyebrow mb-1.5">Favorites</p>
                  <h2 className="font-display text-xl font-semibold text-bone">
                    What they <span className="font-serif italic text-lav">return to</span>
                  </h2>
                </div>
              </div>
              {profile.favorites.anime.length === 0 && profile.favorites.characters.length === 0 ? (
                <p className="mt-4 text-[11px] leading-relaxed text-bone/30">
                  No favorites listed yet.
                </p>
              ) : (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {profile.favorites.anime.map((item) => (
                    <span key={item} className="rounded-full border border-lav/20 bg-lav/[0.05] px-3 py-1 text-[9px] uppercase tracking-[0.12em] text-lav/80">
                      {item}
                    </span>
                  ))}
                  {profile.favorites.characters.map((item) => (
                    <span key={item} className="rounded-full border border-ember/20 bg-ember/[0.04] px-3 py-1 text-[9px] uppercase tracking-[0.12em] text-ember/80">
                      {item}
                    </span>
                  ))}
                </div>
              )}
            </section>

            <section>
              <div className="flex items-end justify-between border-b border-white/[0.08] pb-3">
                <div>
                  <p className="eyebrow mb-1.5">Public list</p>
                  <h2 className="font-display text-xl font-semibold text-bone">On the shelf</h2>
                </div>
                <span className="text-[8px] uppercase tracking-[0.14em] text-bone/20">
                  {profile.settings.showLibrary || profile.self ? `${profile.library.length} shown` : 'hidden'}
                </span>
              </div>
              {profile.library.length === 0 ? (
                <p className="mt-4 text-[11px] leading-relaxed text-bone/30">
                  {profile.settings.showLibrary || profile.self
                    ? 'Nothing on the public shelf yet.'
                    : 'This member keeps their library private.'}
                </p>
              ) : (
                <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
                  {[...activeAnime, ...otherAnime].slice(0, 8).map((entry) => (
                    <Link key={entry.id} to={titleHref(entry.id)} className="group">
                      <div className="aspect-[2/3] overflow-hidden rounded-[3px] border border-white/10 bg-plum">
                        {entry.cover ? (
                          <SmartImage
                            src={entry.cover}
                            alt=""
                            className="h-full w-full"
                            imgClassName="transition duration-700 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-lav/30">
                            <Film size={16} />
                          </div>
                        )}
                      </div>
                      <p className="mt-1.5 truncate text-[9.5px] text-bone/55 group-hover:text-lav">{entry.title}</p>
                      <p className="text-[7.5px] uppercase tracking-[0.12em] text-bone/20">
                        {entry.status} · {entry.progress}{entry.episodes ? `/${entry.episodes}` : ''}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            <section>
              <div className="flex items-end justify-between border-b border-white/[0.08] pb-3">
                <div>
                  <p className="eyebrow mb-1.5">Recent activity</p>
                  <h2 className="font-display text-xl font-semibold text-bone">In the conversation</h2>
                </div>
              </div>
              {profile.activity.length === 0 ? (
                <p className="mt-4 text-[11px] leading-relaxed text-bone/30">
                  {profile.settings.showActivity || profile.self
                    ? 'No visible comments yet.'
                    : 'This member keeps their activity private.'}
                </p>
              ) : (
                <ul className="mt-2">
                  {profile.activity.map((item) => (
                    <li key={item.id} className="border-b border-white/[0.05] py-3">
                      <p className="text-[8px] uppercase tracking-[0.14em] text-bone/25">
                        {item.title} · {timeAgo(Date.parse(item.createdAt))}
                      </p>
                      <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-bone/50">{item.excerpt}</p>
                      <Link
                        to={
                          item.debateSlug
                            ? `/community/debates/${item.debateSlug}`
                            : item.animeId
                              ? titleHref(item.animeId)
                              : '/community'
                        }
                        className="mt-1 inline-flex items-center gap-1 text-[8px] uppercase tracking-[0.14em] text-lav/45 hover:text-lav"
                      >
                        Open thread <ArrowRight size={9} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <aside className="space-y-6">
            <section className="rounded-[6px] border border-white/[0.08] p-5">
              <p className="eyebrow mb-3">Badges</p>
              {profile.badges.length === 0 ? (
                <p className="text-[10.5px] leading-relaxed text-bone/30">
                  No badges yet. They unlock from real activity: comments, arguments, votes,
                  completed titles, hosted rooms and filed requests.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {profile.badges.map((badge) => (
                    <li key={badge.id} className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-lav/25 bg-lav/[0.06] text-lav/70">
                        <Star size={10} />
                      </span>
                      <span>
                        <span className="block text-[10px] font-semibold uppercase tracking-[0.1em] text-bone/65">
                          {badge.label}
                        </span>
                        <span className="block text-[9px] leading-relaxed text-bone/25">{badge.line}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-[6px] border border-white/[0.08] p-5">
              <p className="eyebrow mb-2">Safety</p>
              <p className="text-[10px] leading-relaxed text-bone/35">
                Blocking hides a member's comments and room messages from your view. Use the report
                action inside any comment to send it to the moderation queue.
              </p>
              <Link
                to="/community/guidelines"
                className="mt-3 inline-flex items-center gap-1.5 text-[8.5px] uppercase tracking-[0.14em] text-lav/55 hover:text-lav"
              >
                Community guidelines <ArrowRight size={10} />
              </Link>
            </section>

            {profile.self && (
              <section className="rounded-[6px] border border-lav/20 bg-lav/[0.03] p-5">
                <p className="flex items-center gap-2 text-[8px] uppercase tracking-[0.16em] text-lav/70">
                  <Check size={10} /> This is your public page
                </p>
                <p className="mt-2 text-[10px] leading-relaxed text-bone/35">
                  Others see exactly what is rendered here. Toggle privacy to change it.
                </p>
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="mt-3 text-[8.5px] uppercase tracking-[0.14em] text-lav hover:text-bone"
                >
                  Adjust visibility
                </button>
              </section>
            )}
          </aside>
        </div>
      </div>
    </div>
  )
}
