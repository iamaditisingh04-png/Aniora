import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '../lib/cn'
import { timeAgo } from '../lib/format'
import { useLibrary } from '../lib/library'
import { usePreferences } from '../lib/preferences'
import { activityLine, STATUS_META, STATUS_ORDER } from '../lib/status'
import type { LibraryEntry } from '../lib/types'
import { usePageTitle } from '../lib/usePageTitle'
import { ButtonLink } from '../components/ui/Button'
import { useAuth } from '../lib/auth'
import { useOnboarding } from '../onboarding/OnboardingContext'
import { ArrowRight, Check, Gear, Sparkle, Star, Trash } from '../components/ui/Icons'
import { ProgressBar } from '../components/ui/SaveButton'
import { SmartImage } from '../components/ui/SmartImage'
import { AnimeCard } from '../components/anime/AnimeCard'
import { communityApi, type CommunityProfile as CommunityProfilePayload } from '../lib/communityApi'

const AVATARS = [
  'from-purple/60 via-plum-deep to-ink text-lav',
  'from-ember/40 via-plum-deep to-ink text-ember',
  'from-grape/60 via-plum-deep to-ink text-bone',
  'from-lav/25 via-plum-deep to-ink text-lav',
]

const EASE = [0.22, 1, 0.36, 1] as const

function EntryList({
  entries,
  empty,
  showScore = false,
}: {
  entries: LibraryEntry[]
  empty: string
  showScore?: boolean
}) {
  if (!entries.length) {
    return <p className="mt-4 text-[11px] leading-relaxed text-bone/30">{empty}</p>
  }

  return (
    <ul className="mt-3">
      {entries.map((entry) => (
        <li key={entry.id}>
          <Link
            to={`/anime/${entry.id}`}
            className="group flex items-center gap-3 border-b border-white/[0.05] py-2.5"
          >
            <SmartImage src={entry.cover} alt="" className="h-14 w-10 shrink-0 rounded-[2px]" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[11.5px] text-bone/75 transition group-hover:text-lav">
                {entry.title}
              </span>
              <span className="mt-1 block text-[8px] uppercase tracking-[0.16em] text-bone/25">
                {showScore && entry.rating != null
                  ? `Your score ${entry.rating}/10 · ${timeAgo(entry.updatedAt)}`
                  : `Episode ${entry.progress}${entry.episodes ? ` / ${entry.episodes}` : ''}`}
              </span>
              {!showScore && (
                <span className="mt-1.5 block">
                  <ProgressBar current={entry.progress} total={entry.episodes} />
                </span>
              )}
            </span>
            <ArrowRight size={11} className="shrink-0 text-bone/20 transition group-hover:text-lav" />
          </Link>
        </li>
      ))}
    </ul>
  )
}

function AccountStrip() {
  const { user, syncing, lastSyncedAt, syncNow, signOut, error } = useAuth()
  const { startTour } = useOnboarding()
  if (!user) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-white/[0.08] bg-white/[0.02] px-4 py-3">
        <p className="text-[11px] text-bone/45">
          Browsing as a guest — your shelf stays in this browser. Create an account to sync it.
        </p>
        <div className="flex items-center gap-2">
          <Link to="/register" className="text-[9px] uppercase tracking-[0.16em] text-lav hover:text-bone">
            Create account
          </Link>
          <Link
            to="/login"
            className="rounded-full border border-white/15 px-4 py-1.5 text-[9px] uppercase tracking-[0.16em] text-bone/70 hover:border-lav/40 hover:text-bone"
          >
            Sign in
          </Link>
          <button
            type="button"
            onClick={() => startTour({ replay: true })}
            className="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.16em] text-bone/35 transition hover:text-bone"
          >
            <Sparkle size={11} /> App tour
          </button>
        </div>
      </div>
    )
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-lav/20 bg-lav/[0.04] px-4 py-3">
      <div>
        <p className="text-[10px] uppercase tracking-[0.16em] text-lav/80">
          Signed in · {user.email}
        </p>
        <p className="mt-0.5 text-[9.5px] text-bone/35">
          {error
            ? error
            : syncing
              ? 'Syncing your shelf…'
              : lastSyncedAt
                ? `Shelf synced ${timeAgo(lastSyncedAt)}`
                : 'Account connected'}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => void syncNow()}
          disabled={syncing}
          className="rounded-full border border-white/15 px-4 py-1.5 text-[9px] uppercase tracking-[0.16em] text-bone/65 transition hover:border-lav/40 hover:text-bone disabled:opacity-40"
        >
          Sync now
        </button>
        <button
          type="button"
          onClick={() => startTour({ replay: true })}
          className="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.16em] text-bone/35 transition hover:text-bone"
        >
          <Sparkle size={11} /> Replay app tour
        </button>
        <button
          type="button"
          onClick={() => void signOut()}
          className="text-[9px] uppercase tracking-[0.16em] text-bone/35 hover:text-bone"
        >
          Sign out
        </button>
      </div>
    </div>
  )
}

function CommunityStrip({ userId }: { userId: string }) {
  const [data, setData] = useState<CommunityProfilePayload | null>(null)
  useEffect(() => {
    communityApi
      .profile(userId)
      .then(setData)
      .catch(() => setData(null))
  }, [userId])
  if (!data) return null
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-white/[0.08] bg-white/[0.02] px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <p className="text-[8px] uppercase tracking-[0.2em] text-bone/30">Community</p>
        <p className="text-[10.5px] text-bone/55">
          {data.stats.comments} comments · {data.stats.arguments} arguments · {data.stats.debateVotes} debate votes
        </p>
        {data.badges.slice(0, 3).map((badge) => (
          <span key={badge.id} className="flex items-center gap-1 rounded-full border border-lav/20 bg-lav/[0.04] px-2 py-0.5 text-[7.5px] uppercase tracking-[0.12em] text-lav/70">
            <Star size={8} /> {badge.label}
          </span>
        ))}
      </div>
      <Link
        to={`/community/u/${userId}`}
        className="flex items-center gap-1.5 text-[8.5px] uppercase tracking-[0.16em] text-lav-dim transition hover:text-bone"
      >
        Public community page <ArrowRight size={10} />
      </Link>
    </div>
  )
}

export default function Profile() {
  usePageTitle('Profile & statistics', { noindex: true })
  const { profile, updateProfile, entries, stats, favorites, continueWatching } = useLibrary()
  const { prefs } = usePreferences()
  const { user } = useAuth()
  const reduce = useReducedMotion()

  const [editing, setEditing] = useState(false)

  const avatar = profile.avatar ?? 0
  const completed = entries
    .filter((entry) => entry.status === 'completed')
    .sort((a, b) => b.updatedAt - a.updatedAt)
  const planned = entries
    .filter((entry) => entry.status === 'planned')
    .sort((a, b) => b.addedAt - a.addedAt)
  const watching = continueWatching
  const recent = [...entries].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 5)
  const genreSource = stats.topGenres
  const maxGenre = Math.max(1, ...genreSource.map((genre) => genre.count))
  const favoriteGenres = prefs.genres.length ? prefs.genres : genreSource.map((genre) => genre.genre).slice(0, 5)

  return (
    <div className="pt-[104px]">
      <header className="relative overflow-hidden pb-10 pt-10 md:pt-14">
        <div className="pointer-events-none absolute left-1/4 top-0 h-[360px] w-[560px] rounded-full bg-purple/15 blur-[130px]" />
        <div className="shell relative flex flex-col gap-9 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-7 sm:flex-row sm:items-center">
            <motion.div
              initial={reduce ? false : { opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.8, ease: EASE }}
              className={cn(
                'relative flex h-[108px] w-[108px] shrink-0 items-center justify-center rounded-full border border-lav/25 bg-gradient-to-br',
                AVATARS[avatar % AVATARS.length],
              )}
            >
              <span className="font-display text-3xl font-bold uppercase">
                {profile.name.slice(0, 1) || 'A'}
              </span>
              <span className="absolute -inset-2 rounded-full border border-white/[0.06]" />
            </motion.div>

            <div className="min-w-0">
              <p className="eyebrow mb-3">Your profile</p>
              {editing ? (
                <div className="space-y-2.5">
                  <input
                    value={profile.name}
                    onChange={(event) => updateProfile({ name: event.target.value })}
                    aria-label="Display name"
                    className="w-full border-b border-white/20 bg-transparent font-display text-[clamp(1.8rem,4vw,3rem)] font-bold leading-tight text-bone focus:border-lav/60 focus:outline-none"
                  />
                  <input
                    value={profile.handle}
                    onChange={(event) =>
                      updateProfile({ handle: event.target.value.replace(/\s+/g, '').toLowerCase() })
                    }
                    aria-label="Handle"
                    className="w-full border-b border-white/10 bg-transparent text-xs uppercase tracking-[0.2em] text-lav-dim focus:border-lav/60 focus:outline-none"
                  />
                  <input
                    value={profile.tagline}
                    onChange={(event) => updateProfile({ tagline: event.target.value })}
                    aria-label="Short bio"
                    className="w-full border-b border-white/10 bg-transparent font-serif text-sm italic text-bone/60 focus:border-lav/60 focus:outline-none"
                  />
                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-[8px] uppercase tracking-[0.2em] text-bone/30">Avatar</span>
                    {AVATARS.map((swatch, index) => (
                      <button
                        key={swatch}
                        type="button"
                        onClick={() => updateProfile({ avatar: index })}
                        aria-label={`Avatar option ${index + 1}`}
                        aria-pressed={avatar === index}
                        className={cn(
                          'h-7 w-7 rounded-full border bg-gradient-to-br transition',
                          swatch,
                          avatar === index ? 'border-lav' : 'border-white/15',
                        )}
                      />
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  <h1 className="font-display text-[clamp(1.9rem,4.4vw,3.1rem)] font-bold leading-[0.98] tracking-[-0.03em] text-bone">
                    {profile.name || 'Unnamed reader'}
                  </h1>
                  <p className="mt-2 text-[10px] uppercase tracking-[0.24em] text-lav-dim">
                    @{profile.handle || 'reader'}
                  </p>
                  <p className="mt-3 max-w-sm font-serif text-base italic text-bone/45">
                    {profile.tagline}
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setEditing((value) => !value)}
              className="flex h-10 items-center gap-2 rounded-full border border-white/15 px-5 text-[9.5px] uppercase tracking-[0.18em] text-bone/70 transition hover:border-lav/45 hover:text-bone"
            >
              {editing ? (
                <>
                  <Check size={12} /> Done editing
                </>
              ) : (
                'Edit profile'
              )}
            </button>
            <ButtonLink to="/stats" variant="subtle" size="sm" icon={<ArrowRight size={12} />}>
              Statistics
            </ButtonLink>
            <Link
              to={user ? `/community/u/${user.id}` : '/community'}
              className="flex h-9 items-center rounded-full border border-white/12 px-4 text-[9px] uppercase tracking-[0.16em] text-bone/50 transition hover:border-lav/40 hover:text-bone"
            >
              Community
            </Link>
            <Link
              to="/settings"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/12 text-bone/45 transition hover:border-lav/40 hover:text-bone"
              aria-label="Personalization settings"
            >
              <Gear size={14} />
            </Link>
          </div>
        </div>
      </header>

      <div className="shell">
        <AccountStrip />
        {user && <CommunityStrip userId={user.id} />}
      </div>

      <div
        data-tour="profile-stats"
        className="shell mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6"
      >
        {[
          { label: 'Titles tracked', value: stats.total, note: `${stats.watching} watching` },
          { label: 'Episodes logged', value: stats.episodes, note: `${stats.hours} hours` },
          { label: 'Completed', value: stats.completed, note: `${stats.completion}% of shelf` },
          {
            label: 'Mean score',
            value: stats.meanRating ? stats.meanRating.toFixed(1) : '—',
            note: stats.rated ? `${stats.rated} rated` : 'rate a title',
          },
          { label: 'Favorites', value: stats.favorites, note: 'marked by you' },
          { label: 'Watchlist', value: stats.planned, note: `${stats.dropped} dropped` },
        ].map((stat, index) => (
          <motion.div
            key={stat.label}
            initial={reduce ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: index * 0.05 }}
            className="rounded-[4px] border border-white/[0.08] bg-charcoal/35 p-4"
          >
            <p className="text-[8px] uppercase tracking-[0.22em] text-bone/30">{stat.label}</p>
            <p className="mt-2.5 font-display text-[1.6rem] font-semibold leading-none text-bone/90">
              {typeof stat.value === 'number' ? stat.value.toLocaleString() : stat.value}
            </p>
            <p className="mt-1.5 text-[8.5px] uppercase tracking-[0.14em] text-bone/25">{stat.note}</p>
          </motion.div>
        ))}
      </div>

      {favorites.length > 0 && (
        <section className="shell mt-14">
          <div className="flex items-end justify-between border-b border-white/[0.08] pb-4">
            <div>
              <p className="eyebrow mb-2">Favorite anime</p>
              <h2 className="font-display text-[clamp(1.4rem,2.4vw,2rem)] font-semibold tracking-[-0.02em] text-bone">
                The ones you <span className="font-serif italic text-lav">keep returning to</span>
              </h2>
            </div>
            <Link
              to="/library?tab=favorites"
              className="hidden items-center gap-2 text-[9px] uppercase tracking-[0.18em] text-lav-dim transition hover:text-bone sm:flex"
            >
              All favorites <ArrowRight size={11} />
            </Link>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
            {favorites.slice(0, 5).map((entry) => (
              <div key={entry.id}>
                <AnimeCard anime={entry} showSave={false} className="w-full" />
                <p className="mt-2 flex items-center gap-1.5 text-[8.5px] uppercase tracking-[0.14em] text-bone/25">
                  <Star size={9} className="text-ember" /> {entry.rating ? `${entry.rating}/10` : 'favorite'}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="shell mt-14 grid gap-10 lg:grid-cols-2 lg:gap-14">
        <section>
          <div className="flex items-end justify-between border-b border-white/[0.08] pb-4">
            <h2 className="font-display text-xl font-semibold tracking-[-0.01em] text-bone">
              Currently watching
            </h2>
            <span className="text-[9px] uppercase tracking-[0.18em] text-bone/25">
              {watching.length} in progress
            </span>
          </div>
          <EntryList
            entries={watching.slice(0, 4)}
            empty="Nothing in progress. Open a record and log its first episode."
          />
        </section>

        <section>
          <div className="flex items-end justify-between border-b border-white/[0.08] pb-4">
            <h2 className="font-display text-xl font-semibold tracking-[-0.01em] text-bone">
              Completed
            </h2>
            <span className="text-[9px] uppercase tracking-[0.18em] text-bone/25">
              {completed.length} finished
            </span>
          </div>
          {completed.length ? (
            <EntryList entries={completed.slice(0, 4)} empty="" showScore />
          ) : (
            <p className="mt-4 text-[11px] leading-relaxed text-bone/30">
              No completed titles yet. Mark a shelf as completed and it appears here.
            </p>
          )}
        </section>
      </div>

      <div className="shell mt-14 grid gap-10 lg:grid-cols-[1.1fr_0.9fr_0.9fr] lg:gap-12">
        <section>
          <div className="flex items-end justify-between border-b border-white/[0.08] pb-4">
            <div>
              <p className="eyebrow mb-2">Taste signature</p>
              <h2 className="font-display text-xl font-semibold tracking-[-0.01em] text-bone">
                Favorite genres
              </h2>
            </div>
            <Link
              to="/settings"
              className="text-[8.5px] uppercase tracking-[0.16em] text-lav-dim transition hover:text-bone"
            >
              Edit
            </Link>
          </div>

          {favoriteGenres.length ? (
            <>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {favoriteGenres.map((genre) => (
                  <Link
                    key={genre}
                    to={`/discover?genre=${encodeURIComponent(genre)}`}
                    className="rounded-full border border-lav/20 bg-lav/[0.05] px-2.5 py-1 text-[8.5px] uppercase tracking-[0.14em] text-lav/80 transition hover:border-lav/45"
                  >
                    {genre}
                  </Link>
                ))}
              </div>
              <div className="mt-5 space-y-3.5">
                {genreSource.slice(0, 4).map((genre, index) => (
                  <div key={genre.genre}>
                    <div className="mb-1.5 flex items-baseline justify-between">
                      <span className="text-[11px] text-bone/60">{genre.genre}</span>
                      <span className="text-[9px] tabular-nums text-bone/25">{genre.count}</span>
                    </div>
                    <div className="h-[2px] w-full overflow-hidden bg-white/[0.07]">
                      <motion.div
                        className="h-full bg-gradient-to-r from-grape/80 to-lav/70"
                        initial={{ width: 0 }}
                        whileInView={{ width: `${(genre.count / maxGenre) * 100}%` }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.9, delay: index * 0.06, ease: EASE }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-4 font-serif text-sm italic text-bone/35">
                {genreSource[0]
                  ? `${genreSource[0].genre} first, then ${genreSource[1]?.genre.toLowerCase() ?? 'whatever the night allows'}.`
                  : 'Still forming.'}
              </p>
            </>
          ) : (
            <p className="mt-4 text-[11px] leading-relaxed text-bone/30">
              Save a few titles and this chart starts reading your taste back to you.
            </p>
          )}
        </section>

        <section>
          <div className="flex items-end justify-between border-b border-white/[0.08] pb-4">
            <h2 className="font-display text-xl font-semibold tracking-[-0.01em] text-bone">Shelves</h2>
            <span className="text-[9px] uppercase tracking-[0.18em] text-bone/25">
              {stats.completion}% complete
            </span>
          </div>
          <div className="mt-5 space-y-3">
            {STATUS_ORDER.map((status) => (
              <div
                key={status}
                className="flex items-center justify-between border-b border-white/[0.05] pb-2.5"
              >
                <span className="flex items-center gap-2 text-[10px] uppercase tracking-[0.14em] text-bone/40">
                  <span className={cn('h-1 w-1 rounded-full', STATUS_META[status].dot)} />
                  {STATUS_META[status].label}
                </span>
                <span className="font-display text-sm text-bone/80">{stats.shelfCounts[status]}</span>
              </div>
            ))}
            <div className="flex items-center justify-between pt-1">
              <span className="flex items-center gap-2 text-[10px] uppercase tracking-[0.14em] text-bone/40">
                <span className="h-1 w-1 rounded-full bg-lav" />
                Favorites
              </span>
              <span className="font-display text-sm text-bone/80">{stats.favorites}</span>
            </div>
          </div>
          <div className="mt-5">
            <p className="text-[8px] uppercase tracking-[0.18em] text-bone/25">Watchlist</p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-bone/40">
              {planned.length
                ? `${planned.slice(0, 2).map((entry) => entry.title).join(', ')}${planned.length > 2 ? ` and ${planned.length - 2} more` : ''} waiting.`
                : 'Nothing queued for later yet.'}
            </p>
            <Link
              to="/library?tab=planned"
              className="mt-2 inline-flex items-center gap-1.5 text-[8.5px] uppercase tracking-[0.16em] text-lav-dim transition hover:text-bone"
            >
              Open watchlist <ArrowRight size={10} />
            </Link>
          </div>
        </section>

        <section>
          <div className="flex items-end justify-between border-b border-white/[0.08] pb-4">
            <h2 className="font-display text-xl font-semibold tracking-[-0.01em] text-bone">Profile</h2>
            <span className="text-[9px] uppercase tracking-[0.18em] text-bone/25">Local only</span>
          </div>
          <div className="mt-4 rounded-[4px] border border-white/[0.07] p-4">
            <p className="flex items-center gap-2 text-[8.5px] uppercase tracking-[0.18em] text-bone/30">
              <Gear size={10} /> Visibility
            </p>
            <p className="mt-2 text-[12px] capitalize text-bone/70">{prefs.profileVisibility} profile</p>
            <p className="mt-1.5 text-[10px] leading-relaxed text-bone/30">
              {prefs.profileVisibility === 'private'
                ? 'Nothing leaves this browser. No account, no public page.'
                : 'Marked shareable, though the data still lives only on this device.'}
            </p>
            <Link
              to="/settings"
              className="mt-3 inline-flex items-center gap-1.5 text-[8.5px] uppercase tracking-[0.16em] text-lav-dim transition hover:text-bone"
            >
              Personalization <ArrowRight size={10} />
            </Link>
          </div>
          <div className="mt-4 rounded-[4px] border border-white/[0.07] p-4">
            <p className="text-[8.5px] uppercase tracking-[0.18em] text-bone/30">Since</p>
            <p className="mt-2 text-[12px] text-bone/70">
              {new Date(
                entries.length ? Math.min(...entries.map((entry) => entry.addedAt)) : profile.since,
              ).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            </p>
            <p className="mt-1.5 text-[10px] leading-relaxed text-bone/30">
              {stats.total ? `${stats.episodes} episodes logged across ${stats.total} titles.` : 'Your shelf is still blank.'}
            </p>
          </div>
        </section>
      </div>

      <section className="shell mt-14">
        <div className="flex items-end justify-between border-b border-white/[0.08] pb-4">
          <h2 className="font-display text-xl font-semibold tracking-[-0.01em] text-bone">
            Recent activity
          </h2>
          <Link
            to="/stats"
            className="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.18em] text-lav-dim transition hover:text-bone"
          >
            Full statistics <ArrowRight size={11} />
          </Link>
        </div>
        {recent.length === 0 ? (
          <p className="mt-5 flex items-center gap-2 text-[11px] text-bone/30">
            <Trash size={12} /> No activity yet. Progress you log appears here.
          </p>
        ) : (
          <ul className="mt-4 grid gap-x-10 lg:grid-cols-2">
            {recent.map((entry) => (
              <li key={entry.id}>
                <Link
                  to={`/anime/${entry.id}`}
                  className="group flex items-center gap-3 border-b border-white/[0.05] py-3"
                >
                  <SmartImage src={entry.cover} alt="" className="h-12 w-8 shrink-0 rounded-[2px]" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] text-bone/75 transition group-hover:text-lav">
                      {entry.title}
                    </span>
                    <span className="mt-0.5 block text-[9px] uppercase tracking-[0.16em] text-bone/25">
                      {activityLine(entry.status, entry.progress)} · {timeAgo(entry.updatedAt)}
                    </span>
                  </span>
                  <ArrowRight size={12} className="shrink-0 text-bone/20" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="shell mt-16 pb-10">
        <p className="border-t border-white/[0.07] pt-6 text-[9px] uppercase tracking-[0.2em] text-bone/20">
          Profile, preferences and progress are stored locally in this browser · ANIORA holds no
          account data
        </p>
      </div>
    </div>
  )
}
