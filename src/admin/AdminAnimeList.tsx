import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi, ApiError } from '../lib/adminApi'
import type { AdminAnimeSummary } from '../lib/adminTypes'
import { usePageTitle } from '../lib/usePageTitle'
import { timeAgo } from '../lib/format'
import { AdminButton, ErrorNote, Input, Select, SuccessNote } from './ui'

const LICENSE_LABEL: Record<string, string> = {
  unlicensed: 'Unlicensed',
  cleared: 'Cleared',
  owned: 'Owned',
  demo: 'Demo',
  expired: 'Expired',
}

export default function AdminAnimeList() {
  usePageTitle('Admin Studio · catalogue', { noindex: true })
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [sort, setSort] = useState('updated')
  const [items, setItems] = useState<AdminAnimeSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = () => {
    setLoading(true)
    adminApi
      .anime({ q: q.trim() || undefined, status: status || undefined, sort })
      .then((payload) => {
        setItems(payload.items)
        setError('')
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Could not load titles.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    const timer = setTimeout(load, q ? 300 : 0)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, status, sort])

  const togglePublish = async (item: AdminAnimeSummary) => {
    setBusyId(item.id)
    try {
      await adminApi.updateAnime(item.id, { published: !item.published })
      setNotice(`${item.title} ${item.published ? 'unpublished' : 'published'} — audit recorded.`)
      load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Publish failed.')
    } finally {
      setBusyId(null)
    }
  }

  const restore = async (item: AdminAnimeSummary) => {
    setBusyId(item.id)
    try {
      await adminApi.updateAnime(item.id, { archived: false })
      setNotice(`${item.title} restored to the working catalogue as a draft.`)
      load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Restore failed.')
    } finally {
      setBusyId(null)
    }
  }

  const archive = async (item: AdminAnimeSummary) => {
    if (!window.confirm(`Archive "${item.title}"? It disappears from the public catalogue; its records remain.`)) return
    setBusyId(item.id)
    try {
      await adminApi.archiveAnime(item.id)
      setNotice(`${item.title} archived.`)
      load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Archive failed.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[9px] uppercase tracking-[0.3em] text-lav">Catalogue</p>
          <h1 className="mt-2 font-display text-[clamp(1.6rem,2.6vw,2.2rem)] font-semibold tracking-[-0.03em]">
            Anime records
          </h1>
          <p className="mt-1 text-[11px] text-tertiary">
            {items.length} record{items.length === 1 ? '' : 's'} in this view.
          </p>
        </div>
        <Link
          to="/admin/anime/new"
          className="inline-flex h-9 items-center rounded-full bg-bone px-4 text-[9px] font-semibold uppercase tracking-[0.16em] text-ink"
        >
          Add anime
        </Link>
      </header>

      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_170px_170px]">
        <Input
          value={q}
          onChange={(event) => setQ(event.target.value)}
          placeholder="Search title, studio or genre…"
          aria-label="Search catalogue"
        />
        <Select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter by status">
          <option value="">All states</option>
          <option value="published">Published</option>
          <option value="draft">Drafts</option>
          <option value="unlicensed">Unlicensed</option>
          <option value="archived">Archived</option>
        </Select>
        <Select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort titles">
          <option value="updated">Recently updated</option>
          <option value="title">Title A–Z</option>
          <option value="year">Newest release</option>
          <option value="episodes">Most episodes</option>
        </Select>
      </div>

      <ErrorNote>{error}</ErrorNote>
      <SuccessNote>{notice}</SuccessNote>

      {loading && items.length === 0 ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="skeleton h-16 rounded-[5px]" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-[6px] border border-white/[0.08] p-10 text-center">
          <p className="font-serif text-xl italic text-secondary">No records match.</p>
          <p className="mt-1 text-[11px] text-label">Clear the search or add the first title.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-[6px] border border-white/[0.07]">
          <table className="w-full min-w-[820px] border-collapse text-left">
            <thead>
              <tr className="border-b border-white/[0.07] bg-white/[0.02] text-[8px] uppercase tracking-[0.18em] text-label">
                <th className="px-3 py-2.5 font-normal">Title</th>
                <th className="px-3 py-2.5 font-normal">Structure</th>
                <th className="px-3 py-2.5 font-normal">Rights</th>
                <th className="px-3 py-2.5 font-normal">State</th>
                <th className="px-3 py-2.5 font-normal">Updated</th>
                <th className="px-3 py-2.5 text-right font-normal">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-b border-white/[0.04] last:border-0 hover:bg-white/[0.015]">
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-3">
                      <div className="h-12 w-8 shrink-0 overflow-hidden rounded-[3px] bg-plum">
                        {item.poster ? (
                          <img src={item.poster} alt="" loading="lazy" className="h-full w-full object-cover" />
                        ) : null}
                      </div>
                      <div className="min-w-0">
                        <Link to={`/admin/anime/${item.id}`} className="block truncate text-[12px] text-bone hover:text-lav">
                          {item.title}
                        </Link>
                        <p className="mt-0.5 truncate text-[9px] text-label">
                          {[item.year, item.studio, item.demo ? 'demo' : null].filter(Boolean).join(' · ') || '—'}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-[10px] text-tertiary">
                    {item.seasons} season{item.seasons === 1 ? '' : 's'} · {item.episodes} ep
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={
                        item.license.status === 'cleared' || item.license.status === 'owned'
                          ? 'rounded-full border border-lav/30 px-2 py-0.5 text-[8px] uppercase tracking-[0.12em] text-lav'
                          : 'rounded-full border border-white/10 px-2 py-0.5 text-[8px] uppercase tracking-[0.12em] text-label'
                      }
                    >
                      {LICENSE_LABEL[item.license.status] || item.license.status}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={
                        item.published
                          ? 'text-[9px] uppercase tracking-[0.14em] text-lav'
                          : 'text-[9px] uppercase tracking-[0.14em] text-ember'
                      }
                    >
                      {item.archived ? 'archived' : item.published ? 'published' : 'draft'}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-[9px] text-label">
                    {timeAgo(new Date(item.updatedAt).getTime())}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center justify-end gap-1.5">
                      {item.archived ? (
                        <AdminButton
                          size="sm"
                          variant="outline"
                          disabled={busyId === item.id}
                          onClick={() => void restore(item)}
                        >
                          Restore
                        </AdminButton>
                      ) : (
                        <AdminButton
                          size="sm"
                          variant="outline"
                          disabled={busyId === item.id}
                          onClick={() => void togglePublish(item)}
                        >
                          {item.published ? 'Unpublish' : 'Publish'}
                        </AdminButton>
                      )}
                      <Link
                        to={`/admin/anime/${item.id}`}
                        className="inline-flex h-8 items-center rounded-full border border-white/12 px-3 text-[9px] uppercase tracking-[0.14em] text-secondary hover:border-lav/40 hover:text-bone"
                      >
                        Edit
                      </Link>
                      {!item.archived && (
                        <AdminButton
                          size="sm"
                          variant="danger"
                          disabled={busyId === item.id}
                          onClick={() => void archive(item)}
                        >
                          Archive
                        </AdminButton>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
