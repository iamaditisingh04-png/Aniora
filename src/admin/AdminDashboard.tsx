import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi, ApiError } from '../lib/adminApi'
import type { AdminOverview } from '../lib/adminTypes'
import { usePageTitle } from '../lib/usePageTitle'
import { timeAgo } from '../lib/format'
import { AdminButton, AdminCard, AreaChart, ErrorNote, Stat } from './ui'

export default function AdminDashboard() {
  usePageTitle('Admin Studio · overview', { noindex: true })
  const [data, setData] = useState<AdminOverview | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = () => {
    setLoading(true)
    setError('')
    adminApi
      .overview()
      .then((payload) => {
        setData(payload)
        setLoading(false)
      })
      .catch((err: unknown) => {
        setError(err instanceof ApiError ? err.message : 'The dashboard could not load.')
        setLoading(false)
      })
  }

  useEffect(() => {
    load()
  }, [])

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="skeleton h-8 w-52 rounded-sm" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="skeleton h-24 rounded-[5px]" />
          ))}
        </div>
        <div className="skeleton h-64 rounded-[6px]" />
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="rounded-[6px] border border-white/[0.08] p-8 text-center">
        <p className="font-serif text-xl italic text-bone/70">The studio could not read the catalogue.</p>
        <ErrorNote>{error}</ErrorNote>
        <AdminButton className="mt-4" onClick={load}>
          Retry
        </AdminButton>
      </div>
    )
  }

  if (!data) return null
  const { totals, storage } = data
  const localOnly = storage.providers.find((provider) => provider.name === storage.active)

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[9px] uppercase tracking-[0.3em] text-lav/55">Admin Studio · overview</p>
          <h1 className="mt-2 font-display text-[clamp(1.7rem,3vw,2.5rem)] font-semibold tracking-[-0.03em] text-bone">
            The state of the archive
          </h1>
          <p className="mt-1.5 text-[11px] text-bone/40">
            Every figure is read from stored records and the playback log — nothing is decorative.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <AdminButton variant="outline" size="sm" onClick={load} disabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh'}
          </AdminButton>
          <Link
            to="/admin/anime/new"
            className="inline-flex h-9 items-center rounded-full bg-bone px-4 text-[9px] font-semibold uppercase tracking-[0.16em] text-ink"
          >
            New anime
          </Link>
        </div>
      </header>

      {error && <ErrorNote>{error}</ErrorNote>}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Anime titles" value={totals.titles} note={`${totals.seasons} seasons · ${totals.episodes} episodes`} />
        <Stat label="Published" value={totals.published} tone="good" note={`${totals.draft} in draft`} />
        <Stat
          label="Video assets"
          value={totals.videoAssets}
          note={`${totals.totalAssets} assets total`}
        />
        <Stat
          label="Pending uploads"
          value={totals.pendingUploads}
          tone={totals.pendingUploads ? 'warn' : 'default'}
          note={`${totals.failedJobs} failed processing job(s)`}
        />
        <Stat
          label="Registered users"
          value={totals.registeredUsers}
          note="Public accounts are not enabled yet"
        />
        <Stat
          label="Playback sessions"
          value={totals.uniqueSessions}
          note="Derived from real player telemetry"
        />
        <Stat
          label="Storage"
          value={storage.active}
          note={
            !localOnly || !localOnly.configured
              ? 'Provider not configured'
              : storage.active === 'local'
                ? 'Local development disk'
                : 'Remote provider'
          }
        />
        <Stat
          label="Transcoding"
          value={storage.processing.configured ? 'connected' : 'not configured'}
          tone={storage.processing.configured ? 'good' : 'warn'}
          note={storage.processing.configured ? 'Jobs dispatched' : 'No HLS or thumbnails yet'}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <AdminCard title="Catalogue growth · 8 weeks">
          <AreaChart data={data.growth} valueKey="total" label="Titles on record" />
        </AdminCard>

        <AdminCard title="Upload activity · 14 days">
          <AreaChart data={data.uploads} valueKey="uploads" label="Files received" />
        </AdminCard>

        <AdminCard title="Streaming activity · 14 days">
          {data.playback.some((day) => day.views > 0) ? (
            <AreaChart data={data.playback} valueKey="seconds" label="Seconds watched" suffix="s" />
          ) : (
            <p className="py-8 text-center text-[11px] leading-relaxed text-bone/30">
              No playback events recorded yet. Start the test pattern from a title&apos;s Watch page and
              this chart fills with real telemetry.
            </p>
          )}
        </AdminCard>

        <AdminCard title="Most watched">
          {data.popular.length === 0 ? (
            <p className="py-8 text-center text-[11px] text-bone/30">Nothing watched yet.</p>
          ) : (
            <ul className="space-y-3">
              {data.popular.map((item) => {
                const max = Math.max(...data.popular.map((row) => row.seconds), 1)
                return (
                  <li key={item.title}>
                    <div className="flex items-baseline justify-between gap-3 text-[11px]">
                      <span className="truncate text-bone/70">{item.title}</span>
                      <span className="font-mono text-[9px] text-bone/35">
                        {Math.round(item.seconds)}s · {item.events} events
                      </span>
                    </div>
                    <div className="mt-1 h-1 rounded-full bg-white/[0.06]">
                      <div
                        className="h-1 rounded-full bg-lav/70"
                        style={{ width: `${Math.max(4, (item.seconds / max) * 100)}%` }}
                      />
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </AdminCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <AdminCard
          title="Recent activity"
          action={
            <Link to="/admin/audit" className="text-[9px] uppercase tracking-[0.16em] text-lav/60 hover:text-bone">
              Full audit log →
            </Link>
          }
        >
          {data.recent.length === 0 ? (
            <p className="py-6 text-center text-[11px] text-bone/30">No content changes yet.</p>
          ) : (
            <ul className="divide-y divide-white/[0.05]">
              {data.recent.slice(0, 8).map((event) => (
                <li key={event.id} className="flex items-start justify-between gap-4 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[11px] text-bone/70">
                      <span className="text-lav/70">{event.action}</span> · {event.detail || event.target}
                    </p>
                    <p className="mt-0.5 truncate text-[9px] text-bone/25">{event.actor}</p>
                  </div>
                  <span className="shrink-0 text-[9px] text-bone/25">{timeAgo(new Date(event.at).getTime())}</span>
                </li>
              ))}
            </ul>
          )}
        </AdminCard>

        <AdminCard title="Infrastructure status">
          <ul className="space-y-3">
            {storage.providers.map((provider) => (
              <li key={provider.name} className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] capitalize text-bone/70">
                    {provider.name}
                    {provider.name === storage.active && (
                      <span className="ml-2 rounded-full border border-lav/30 px-1.5 py-0.5 text-[7px] uppercase tracking-[0.14em] text-lav/70">
                        active
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-[9px] leading-relaxed text-bone/25">{provider.note}</p>
                </div>
                <span
                  className={
                    provider.configured
                      ? 'shrink-0 rounded-full bg-lav/10 px-2 py-0.5 text-[7.5px] uppercase tracking-[0.14em] text-lav'
                      : 'shrink-0 rounded-full bg-ember/10 px-2 py-0.5 text-[7.5px] uppercase tracking-[0.14em] text-ember/80'
                  }
                >
                  {provider.configured ? 'ready' : 'missing keys'}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t border-white/[0.06] pt-3 text-[9.5px] leading-relaxed text-bone/30">
            {storage.processing.note}
          </p>
          <Link to="/admin/media" className="mt-3 inline-block text-[9px] uppercase tracking-[0.16em] text-lav/60 hover:text-bone">
            Open media centre →
          </Link>
        </AdminCard>
      </div>

      <p className="text-[9.5px] leading-relaxed text-bone/25">{data.usersNote}</p>
    </div>
  )
}
