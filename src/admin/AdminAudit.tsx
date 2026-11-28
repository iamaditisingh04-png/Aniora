import { useEffect, useState } from 'react'
import { adminApi, ApiError } from '../lib/adminApi'
import type { AuditEvent } from '../lib/adminTypes'
import { usePageTitle } from '../lib/usePageTitle'
import { AdminButton, ErrorNote } from './ui'

export default function AdminAudit() {
  usePageTitle('Admin Studio · audit log', { noindex: true })
  const [events, setEvents] = useState<AuditEvent[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = () => {
    setLoading(true)
    adminApi
      .audit()
      .then((payload) => {
        setEvents(payload.events)
        setError('')
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Could not read the audit log.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  return (
    <div className="space-y-4">
      <header className="flex items-end justify-between gap-4">
        <div>
          <p className="text-[9px] uppercase tracking-[0.3em] text-lav/55">Accountability</p>
          <h1 className="mt-2 font-display text-[clamp(1.6rem,2.6vw,2.2rem)] font-semibold tracking-[-0.03em]">
            Audit log
          </h1>
          <p className="mt-1 text-[11px] text-bone/40">
            Every content, media and authentication change, newest first.
          </p>
        </div>
        <AdminButton variant="outline" size="sm" onClick={load} disabled={loading}>
          Refresh
        </AdminButton>
      </header>

      <ErrorNote>{error}</ErrorNote>

      {loading && events.length === 0 ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton h-12 rounded-sm" />
          ))}
        </div>
      ) : events.length === 0 ? (
        <p className="rounded-[6px] border border-white/[0.07] py-10 text-center text-[11px] text-bone/30">
          No administrative actions recorded yet.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-[6px] border border-white/[0.07]">
          <table className="w-full min-w-[680px] text-left">
            <thead>
              <tr className="border-b border-white/[0.07] bg-white/[0.02] text-[8px] uppercase tracking-[0.16em] text-bone/30">
                <th className="px-3 py-2.5 font-normal">When</th>
                <th className="px-3 py-2.5 font-normal">Actor</th>
                <th className="px-3 py-2.5 font-normal">Action</th>
                <th className="px-3 py-2.5 font-normal">Detail</th>
                <th className="px-3 py-2.5 font-normal">Target</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr key={event.id} className="border-b border-white/[0.04] last:border-0">
                  <td className="whitespace-nowrap px-3 py-2.5 text-[9.5px] text-bone/35">
                    {new Date(event.at).toLocaleString()}
                  </td>
                  <td className="px-3 py-2.5 text-[10px] text-bone/55">{event.actor}</td>
                  <td className="px-3 py-2.5">
                    <span className="rounded-full border border-white/10 px-2 py-0.5 font-mono text-[8.5px] text-lav/70">
                      {event.action}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-[10px] text-bone/55">{event.detail || '—'}</td>
                  <td className="px-3 py-2.5 font-mono text-[8px] text-bone/25">{event.target}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
