import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { communityApi, type Debate, type CommunityRequest } from '../lib/communityApi'
import { usePageTitle } from '../lib/usePageTitle'
import { ButtonLink } from '../components/ui/Button'
import { ArrowRight, Clock, Film, Sparkle, Star } from '../components/ui/Icons'

const EASE = [0.22, 1, 0.36, 1] as const

const DESTINATIONS = [
  {
    to: '/community/debates',
    index: '01',
    label: 'Debate Arena',
    description: 'Pick a side, vote, and argue the case. Community opinion, never a verdict.',
    stat: 'openDebates' as const,
    unit: 'debates open',
  },
  {
    to: '/community/requests',
    index: '02',
    label: 'Request Corner',
    description: 'Missing seasons, subtitle tracks, metadata fixes or platform ideas — file it and follow it.',
    stat: 'requests' as const,
    unit: 'requests filed',
  },
  {
    to: '/community/watch',
    index: '03',
    label: 'Watch Together',
    description: 'A private room, a shared pause, and a chat that keeps pace with the episode.',
    stat: 'rooms' as const,
    unit: 'rooms open',
  },
  {
    to: '/community/feedback',
    index: '04',
    label: 'Feedback',
    description: 'Bugs, feature ideas, wrong metadata and ratings, with a real status trail.',
    stat: 'feedback' as const,
    unit: 'reports sent',
  },
]

function destinationLink(animeId: string | null, debateSlug: string | null) {
  if (debateSlug) return `/community/debates/${debateSlug}`
  if (!animeId) return '/community'
  return animeId.startsWith('anime_') ? `/watch/${animeId}` : `/anime/${animeId}`
}

export default function Community() {
  usePageTitle('Community · discussions, debates and watch rooms')
  const reduce = useReducedMotion()
  const [data, setData] = useState<Awaited<ReturnType<typeof communityApi.overview>> | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    communityApi
      .overview()
      .then(setData)
      .catch(() => setError('The community hub could not reach the archive.'))
  }, [])

  const stats = data?.stats

  return (
    <div className="pb-24 pt-[104px]">
      <header className="relative overflow-hidden pb-14 pt-10 md:pb-20 md:pt-16">
        <div className="pointer-events-none absolute -left-20 top-0 h-[520px] w-[680px] rounded-full bg-purple/20 blur-[140px]" />
        <div className="pointer-events-none absolute -right-24 top-24 h-[420px] w-[420px] rounded-full bg-ember/[0.08] blur-[120px]" />
        <div className="shell relative">
          <motion.p
            initial={reduce ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EASE }}
            className="eyebrow"
          >
            Community · the social layer
          </motion.p>
          <motion.h1
            initial={reduce ? false : { opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.06, ease: EASE }}
            className="mt-4 max-w-4xl font-display text-[clamp(2.4rem,6vw,5.2rem)] font-extrabold uppercase leading-[0.92] tracking-[-0.045em] text-bone"
          >
            Your anime universe.
            <br />
            <span className="font-serif font-normal normal-case italic tracking-[-0.01em] text-lav">
              Your story.
            </span>
          </motion.h1>
          <motion.p
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.16 }}
            className="mt-6 max-w-2xl text-[13px] leading-[1.8] text-bone/45"
          >
            Discussions under every title, a proper arena for the arguments, a request desk for
            what the archive is missing, and rooms where the episode runs at the same second for
            everyone. Everything here is written by people, not seeded to look busy.
          </motion.p>
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.24 }}
            className="mt-8 flex flex-wrap items-center gap-2.5"
          >
            <ButtonLink to="/community/debates" icon={<ArrowRight size={12} />}>
              Enter the arena
            </ButtonLink>
            <ButtonLink to="/community/watch" variant="outline" icon={<Film size={12} />}>
              Watch together
            </ButtonLink>
            <Link
              to="/community/guidelines"
              className="ml-1 text-[9px] uppercase tracking-[0.18em] text-bone/30 transition hover:text-lav"
            >
              House rules
            </Link>
          </motion.div>

          <div className="mt-12 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-white/[0.08] pt-6 sm:grid-cols-4">
            {[
              { label: 'Written comments', value: stats?.comments ?? 0 },
              { label: 'Debates', value: stats?.debates ?? 0 },
              { label: 'Requests filed', value: stats?.requests ?? 0 },
              { label: 'Rooms open now', value: stats?.rooms ?? 0 },
            ].map((item) => (
              <div key={item.label}>
                <p className="font-display text-[clamp(1.5rem,2.6vw,2.2rem)] font-semibold leading-none text-bone/90">
                  {item.value.toLocaleString()}
                </p>
                <p className="mt-2 text-[8.5px] uppercase tracking-[0.2em] text-bone/30">{item.label}</p>
              </div>
            ))}
          </div>
        </div>
      </header>

      {error && (
        <div className="shell mb-8">
          <p role="alert" className="rounded-sm border border-red-400/25 bg-red-400/[0.06] px-4 py-3 text-[11px] text-red-200/80">
            {error}
          </p>
        </div>
      )}

      <section className="shell">
        <div className="grid gap-3 md:grid-cols-2">
          {DESTINATIONS.map((destination, index) => (
            <motion.div
              key={destination.to}
              initial={reduce ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.6, delay: index * 0.05, ease: EASE }}
            >
              <Link
                to={destination.to}
                className="group relative flex h-full flex-col justify-between overflow-hidden rounded-[6px] border border-white/[0.08] bg-gradient-to-br from-white/[0.035] to-transparent p-6 transition hover:border-lav/30 sm:p-7"
              >
                <span className="pointer-events-none absolute -right-10 -top-14 h-44 w-44 rounded-full bg-purple/10 blur-3xl transition group-hover:bg-purple/20" />
                <div className="relative flex items-start justify-between gap-4">
                  <div>
                    <p className="font-mono text-[9px] tracking-[0.3em] text-lav/35">{destination.index}</p>
                    <h2 className="mt-3 font-display text-[clamp(1.3rem,2vw,1.7rem)] font-semibold tracking-[-0.02em] text-bone">
                      {destination.label}
                    </h2>
                    <p className="mt-2 max-w-sm text-[11.5px] leading-relaxed text-bone/40">
                      {destination.description}
                    </p>
                  </div>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 text-bone/30 transition group-hover:border-lav/40 group-hover:text-lav">
                    <ArrowRight size={13} />
                  </span>
                </div>
                <p className="relative mt-6 flex items-center gap-2 text-[8.5px] uppercase tracking-[0.18em] text-bone/25">
                  <Sparkle size={9} className="text-lav/40" />
                  {stats ? stats[destination.stat] : '—'} {destination.unit}
                </p>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      <div className="shell mt-16 grid gap-10 lg:grid-cols-[1.25fr_0.75fr] lg:gap-14">
        <section>
          <div className="flex items-end justify-between border-b border-white/[0.08] pb-4">
            <div>
              <p className="eyebrow mb-2">Latest from the threads</p>
              <h2 className="font-display text-xl font-semibold tracking-[-0.01em] text-bone">
                Recent <span className="font-serif italic text-lav">discussion</span>
              </h2>
            </div>
            <Link to="/discover" className="text-[8.5px] uppercase tracking-[0.16em] text-lav-dim hover:text-bone">
              Find a title
            </Link>
          </div>
          {data && data.recentComments.length === 0 ? (
            <div className="mt-6 rounded-sm border border-dashed border-white/10 p-6">
              <p className="font-display text-lg text-bone/65">No comments yet — and no invented ones.</p>
              <p className="mt-2 max-w-md text-[11px] leading-relaxed text-bone/30">
                Open any anime record, scroll to its discussion, and be the first voice there. The
                count above only moves when a real person writes.
              </p>
              <Link
                to="/discover"
                className="mt-4 inline-flex items-center gap-2 text-[9px] uppercase tracking-[0.16em] text-lav"
              >
                Browse the archive <ArrowRight size={11} />
              </Link>
            </div>
          ) : (
            <ul className="mt-2">
              {data?.recentComments.map((comment) => (
                <li key={comment.id}>
                  <Link
                    to={destinationLink(comment.animeId, comment.debateSlug)}
                    className="group flex gap-3 border-b border-white/[0.05] py-4"
                  >
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-[11px] font-semibold text-lav/70">
                      {comment.user.name.slice(0, 1)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                        <span className="text-[11px] font-semibold text-bone/75">{comment.user.name}</span>
                        <span className="text-[8.5px] uppercase tracking-[0.14em] text-bone/25">
                          on {comment.title}
                        </span>
                        {comment.spoiler && (
                          <span className="rounded-full border border-ember/25 px-1.5 py-0.5 text-[7px] uppercase tracking-[0.12em] text-ember/70">
                            spoiler
                          </span>
                        )}
                      </span>
                      <span className="mt-1 line-clamp-2 block text-[11.5px] leading-relaxed text-bone/40 transition group-hover:text-bone/60">
                        {comment.excerpt}
                      </span>
                      <span className="mt-1.5 block text-[8px] uppercase tracking-[0.14em] text-bone/20">
                        {new Date(comment.createdAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </span>
                    <ArrowRight size={12} className="mt-1 shrink-0 text-bone/15 transition group-hover:text-lav" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="space-y-8">
          <section>
            <div className="flex items-end justify-between border-b border-white/[0.08] pb-4">
              <h2 className="font-display text-xl font-semibold tracking-[-0.01em] text-bone">
                In the arena
              </h2>
              <Link to="/community/debates" className="text-[8.5px] uppercase tracking-[0.16em] text-lav-dim hover:text-bone">
                All debates
              </Link>
            </div>
            <ul className="mt-2">
              {(data?.debates ?? []).slice(0, 3).map((debate: Debate) => (
                <li key={debate.id} className="border-b border-white/[0.05] py-3.5">
                  <Link to={`/community/debates/${debate.slug}`} className="group block">
                    <p className="flex items-center gap-2 text-[8px] uppercase tracking-[0.16em] text-bone/25">
                      {debate.featured && <Star size={8} className="text-ember" />}
                      {debate.category}
                      {debate.closed && ' · closed'}
                    </p>
                    <p className="mt-1.5 text-[12px] leading-snug text-bone/70 transition group-hover:text-lav">
                      {debate.title}
                    </p>
                    <p className="mt-1 text-[9px] uppercase tracking-[0.14em] text-bone/25">
                      {debate.totalVotes} votes · {debate.argumentCount} arguments
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <div className="flex items-end justify-between border-b border-white/[0.08] pb-4">
              <h2 className="font-display text-xl font-semibold tracking-[-0.01em] text-bone">
                On the desk
              </h2>
              <Link to="/community/requests" className="text-[8.5px] uppercase tracking-[0.16em] text-lav-dim hover:text-bone">
                Request corner
              </Link>
            </div>
            <ul className="mt-2">
              {(data?.requests ?? []).slice(0, 3).map((request: CommunityRequest) => (
                <li key={request.id} className="flex items-start gap-3 border-b border-white/[0.05] py-3.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 text-[10px] tabular-nums text-lav/60">
                    {request.votes}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[11.5px] text-bone/70">{request.title}</p>
                    <p className="mt-1 text-[8px] uppercase tracking-[0.14em] text-bone/25">
                      {request.statusLabel} · {request.category}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            {data?.requests.length === 0 && (
              <p className="mt-4 text-[11px] leading-relaxed text-bone/30">
                Nothing on the desk yet. Ask for the season, the subtitle track or the feature you
                actually want.
              </p>
            )}
          </section>
        </aside>
      </div>

      <section className="shell mt-16">
        <div className="relative overflow-hidden rounded-[6px] border border-white/[0.08] px-6 py-8 sm:px-10">
          <div className="pointer-events-none absolute right-0 top-0 h-56 w-56 rounded-full bg-purple/15 blur-3xl" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="eyebrow mb-2">House rules</p>
              <p className="max-w-xl font-serif text-lg italic leading-relaxed text-bone/65">
                “Argue the story. Protect the person. Mark the spoiler. Leave the room cleaner than
                you found it.”
              </p>
            </div>
            <Link
              to="/community/guidelines"
              className="inline-flex shrink-0 items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 text-[9px] uppercase tracking-[0.18em] text-bone/65 transition hover:border-lav/45 hover:text-bone"
            >
              Read the guidelines <ArrowRight size={11} />
            </Link>
          </div>
        </div>
      </section>

      <p className="shell mt-10 flex items-center gap-2 text-[8.5px] uppercase tracking-[0.18em] text-bone/20">
        <Clock size={10} /> Counts are live from the database — no simulated activity
      </p>
    </div>
  )
}
