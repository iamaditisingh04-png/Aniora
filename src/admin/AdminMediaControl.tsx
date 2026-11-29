import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi, ApiError } from '../lib/adminApi'
import type { OwnerMedia, OwnerMediaResponse } from '../lib/adminTypes'
import { usePageTitle } from '../lib/usePageTitle'
import { timeAgo } from '../lib/format'
import { AdminButton, AdminCard, ErrorNote, Field, Input, Select, Stat, SuccessNote, Textarea } from './ui'

const LICENSE_TYPES = ['', 'owned', 'licensed', 'promotional', 'public-domain', 'creative-commons', 'other']
const PERMISSIONS = ['', 'authorized', 'territory-restricted', 'not-authorized']
const SLOTS = ['', 'default', 'seasonal', 'event', 'featured']

const bytesLabel = (bytes: number) =>
  bytes > 1024 * 1024 * 1024
    ? `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
    : bytes > 1024 * 1024
      ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.round(bytes / 1024)} KB`

interface FormState {
  title: string
  description: string
  animeSourceId: string
  language: string
  collection: string
  licenseOwner: string
  licenseType: string
  distributionPermission: string
  licenseExpiry: string
  sourceAttribution: string
  usageRestrictions: string
  homepageSlot: string
  status: 'draft' | 'published'
}

const toForm = (media: OwnerMedia): FormState => ({
  title: media.title,
  description: media.description,
  animeSourceId: media.animeSourceId || '',
  language: media.language,
  collection: media.collection,
  licenseOwner: media.licenseOwner,
  licenseType: media.licenseType,
  distributionPermission: media.distributionPermission,
  licenseExpiry: media.licenseExpiry ? media.licenseExpiry.slice(0, 10) : '',
  sourceAttribution: media.sourceAttribution,
  usageRestrictions: media.usageRestrictions,
  homepageSlot: media.homepageSlot || '',
  status: media.status === 'published' ? 'published' : 'draft',
})

export default function AdminMediaControl() {
  usePageTitle('Admin Studio · media control', { noindex: true })
  const [data, setData] = useState<OwnerMediaResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [q, setQ] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('')
  const [selectedId, setSelectedId] = useState('')
  const [form, setForm] = useState<FormState | null>(null)
  const [busy, setBusy] = useState(false)

  const load = (keepSelection = true) => {
    setLoading(true)
    adminApi
      .ownerMedia({
        q: q.trim() || undefined,
        category: category || undefined,
        status: status || undefined,
      })
      .then((payload) => {
        setData(payload)
        setError('')
        setSelectedId((current) => {
          const next = keepSelection && payload.items.some((item) => item.id === current)
            ? current
            : payload.items[0]?.id || ''
          return next
        })
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Could not load owner media.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    const timer = setTimeout(() => load(), q ? 250 : 0)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, category, status])

  const selected = data?.items.find((item) => item.id === selectedId) || null

  useEffect(() => {
    setForm(selected ? toForm(selected) : null)
    setNotice('')
  }, [selected?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    if (!selected || !form) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const payload = await adminApi.updateOwnerMedia(selected.id, {
        title: form.title,
        description: form.description,
        animeSourceId: form.animeSourceId,
        language: form.language,
        collection: form.collection,
        licenseOwner: form.licenseOwner,
        licenseType: form.licenseType,
        distributionPermission: form.distributionPermission,
        licenseExpiry: form.licenseExpiry || null,
        sourceAttribution: form.sourceAttribution,
        usageRestrictions: form.usageRestrictions,
        homepageSlot: form.homepageSlot,
        status: form.status,
      })
      setNotice(`${payload.media.title} saved.`)
      load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save this media record.')
    } finally {
      setBusy(false)
    }
  }

  const archive = async () => {
    if (!selected) return
    if (!window.confirm(`Archive "${selected.title}"? It stays stored but leaves public use.`)) return
    setBusy(true)
    try {
      await adminApi.updateOwnerMedia(selected.id, { status: 'archived' })
      setNotice('Media archived.')
      load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not archive this media record.')
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!selected) return
    if (
      !window.confirm(
        `Delete "${selected.title}" and its stored file? Media attached to an episode is protected by the server.`,
      )
    ) {
      return
    }
    setBusy(true)
    try {
      await adminApi.deleteOwnerMedia(selected.id)
      setSelectedId('')
      setNotice('Media deleted.')
      load(false)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete this media record.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[9px] uppercase tracking-[0.3em] text-lav">Owner media</p>
          <h1 className="mt-2 font-display text-[clamp(1.6rem,2.6vw,2.2rem)] font-semibold tracking-[-0.03em]">
            Media control
          </h1>
          <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-tertiary">
            Rights and publication state for every stored file. Records live in SQLite; bytes stay in
            the active storage provider. Publishing is refused until the rights holder, licence type
            and distribution permission are recorded.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/admin/hero"
            className="inline-flex h-9 items-center rounded-full border border-white/15 px-4 text-[9px] uppercase tracking-[0.14em] text-secondary hover:border-lav/40 hover:text-bone"
          >
            Hero uploads
          </Link>
          <AdminButton variant="outline" size="sm" onClick={() => load()}>
            Refresh
          </AdminButton>
        </div>
      </header>

      <ErrorNote>{error}</ErrorNote>
      <SuccessNote>{notice}</SuccessNote>

      {data ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Media records" value={data.stats.total} note={`${data.stats.videos} videos`} />
          <Stat
            label="Published"
            value={data.stats.published}
            tone="good"
            note={`${data.stats.draft} draft · ${data.stats.archived} archived`}
          />
          <Stat
            label="Licensed episodes"
            value={data.stats.licensedEpisodes}
            note={`${data.stats.episodes} episode files`}
          />
          <Stat label="Stored bytes" value={bytesLabel(data.stats.storageBytes)} note={data.storage.active} />
        </div>
      ) : null}

      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_160px_160px]">
        <Input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search title, file or AniList id…" aria-label="Search media" />
        <Select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filter by category">
          <option value="">All categories</option>
          <option value="homepage">Homepage</option>
          <option value="trailer">Trailer</option>
          <option value="episode">Episode</option>
          <option value="other">Other</option>
        </Select>
        <Select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter by status">
          <option value="">All states</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="archived">Archived</option>
        </Select>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
        <AdminCard title={`Library · ${data?.items.length ?? 0}`}>
          {loading && !data ? (
            <div className="skeleton h-40 rounded-sm" />
          ) : !data || data.items.length === 0 ? (
            <p className="py-8 text-center text-[11px] leading-relaxed text-label">
              No official media records in this view. Uploads made in Hero scenes or from an episode
              appear here automatically.
            </p>
          ) : (
            <div className="space-y-1.5">
              {data.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={
                    'grid w-full grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-3 rounded-sm border p-2 text-left transition ' +
                    (item.id === selectedId
                      ? 'border-lav/35 bg-lav/[0.045]'
                      : 'border-white/[0.06] hover:border-white/15')
                  }
                >
                  <span className="relative flex h-10 w-16 items-center justify-center overflow-hidden rounded-[2px] bg-black/40">
                    {item.thumbnailUrl || (item.provider === 'local' && item.kind === 'hero-image') ? (
                      <img src={item.thumbnailUrl || item.previewUrl || ''} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <span className="text-[7px] uppercase tracking-[0.12em] text-label">
                        {item.category}
                      </span>
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[11px] text-secondary">{item.title}</span>
                    <span className="mt-0.5 block truncate text-[8.5px] text-label">
                      {item.filename || 'file missing'} · {item.category} · AniList{' '}
                      {item.animeSourceId || '—'} · {timeAgo(Date.parse(item.updatedAt))}
                    </span>
                  </span>
                  <span
                    className={
                      item.status === 'published'
                        ? 'rounded-full border border-lav/30 px-2 py-0.5 text-[7.5px] uppercase tracking-[0.12em] text-lav'
                        : item.status === 'archived'
                          ? 'rounded-full border border-white/10 px-2 py-0.5 text-[7.5px] uppercase tracking-[0.12em] text-label'
                          : 'rounded-full border border-ember/25 px-2 py-0.5 text-[7.5px] uppercase tracking-[0.12em] text-ember'
                    }
                  >
                    {item.status}
                  </span>
                </button>
              ))}
            </div>
          )}
        </AdminCard>

        <AdminCard title="Rights and publication">
          {!selected || !form ? (
            <p className="py-10 text-center text-[11px] leading-relaxed text-label">
              Select a media record to edit its rights, status and metadata.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="rounded-sm border border-white/[0.07] bg-black/20 p-2.5">
                <p className="truncate text-[11px] text-secondary">{selected.filename || 'Missing file'}</p>
                <p className="mt-0.5 text-[8.5px] text-label">
                  {selected.kind || 'unknown'} · {bytesLabel(selected.bytes)} · {selected.provider || '—'} ·{' '}
                  {selected.assetExists ? 'file present' : 'file missing'}
                </p>
                {selected.processing?.message && (
                  <p className="mt-1 text-[8.5px] leading-relaxed text-ember">{selected.processing.message}</p>
                )}
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <Field label="Status">
                  <Select
                    value={form.status}
                    onChange={(event) => setForm({ ...form, status: event.target.value as FormState['status'] })}
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                  </Select>
                </Field>
                <Field label="Category">
                  <Input value={selected.category} disabled />
                </Field>
              </div>

              <Field label="Title">
                <Input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
              </Field>
              <Field label="Description">
                <Textarea
                  value={form.description}
                  onChange={(event) => setForm({ ...form, description: event.target.value })}
                  className="min-h-[60px]"
                />
              </Field>

              <div className="grid gap-2 sm:grid-cols-2">
                <Field label="AniList anime id">
                  <Input
                    value={form.animeSourceId}
                    onChange={(event) =>
                      setForm({ ...form, animeSourceId: event.target.value.replace(/[^\d]/g, '') })
                    }
                  />
                </Field>
                <Field label="Homepage slot">
                  <Select
                    value={form.homepageSlot}
                    onChange={(event) => setForm({ ...form, homepageSlot: event.target.value })}
                  >
                    {SLOTS.map((slot) => (
                      <option key={slot || 'none'} value={slot}>
                        {slot || 'none'}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Language">
                  <Input value={form.language} onChange={(event) => setForm({ ...form, language: event.target.value })} />
                </Field>
                <Field label="Collection">
                  <Input value={form.collection} onChange={(event) => setForm({ ...form, collection: event.target.value })} />
                </Field>
              </div>

              <div className="border-t border-white/[0.06] pt-3">
                <p className="text-[8px] uppercase tracking-[0.18em] text-label">Rights record</p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <Field label="Rights holder">
                    <Input
                      value={form.licenseOwner}
                      onChange={(event) => setForm({ ...form, licenseOwner: event.target.value })}
                    />
                  </Field>
                  <Field label="Licence type">
                    <Select
                      value={form.licenseType}
                      onChange={(event) => setForm({ ...form, licenseType: event.target.value })}
                    >
                      {LICENSE_TYPES.map((type) => (
                        <option key={type || 'none'} value={type}>
                          {type || 'not recorded'}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Distribution permission">
                    <Select
                      value={form.distributionPermission}
                      onChange={(event) => setForm({ ...form, distributionPermission: event.target.value })}
                    >
                      {PERMISSIONS.map((permission) => (
                        <option key={permission || 'none'} value={permission}>
                          {permission || 'not recorded'}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Licence expiry">
                    <Input
                      type="date"
                      value={form.licenseExpiry}
                      onChange={(event) => setForm({ ...form, licenseExpiry: event.target.value })}
                    />
                  </Field>
                </div>
                <Field label="Source attribution" className="mt-2">
                  <Input
                    value={form.sourceAttribution}
                    onChange={(event) => setForm({ ...form, sourceAttribution: event.target.value })}
                  />
                </Field>
                <Field label="Usage restrictions" className="mt-2">
                  <Textarea
                    value={form.usageRestrictions}
                    onChange={(event) => setForm({ ...form, usageRestrictions: event.target.value })}
                    className="min-h-[52px]"
                  />
                </Field>
              </div>

              <div className="flex flex-wrap gap-2">
                <AdminButton disabled={busy} onClick={() => void save()}>
                  {busy ? 'Saving…' : 'Save record'}
                </AdminButton>
                <AdminButton variant="outline" size="sm" disabled={busy} onClick={() => void archive()}>
                  Archive
                </AdminButton>
                <AdminButton variant="danger" size="sm" disabled={busy} onClick={() => void remove()}>
                  Delete
                </AdminButton>
              </div>
            </div>
          )}
        </AdminCard>
      </div>

      <p className="text-[9px] leading-relaxed text-label">
        New files are uploaded from{' '}
        <Link to="/admin/hero" className="text-lav hover:text-lav">
          Hero scenes
        </Link>{' '}
        or from a title&apos;s episode editor. This page never invents storage: it only changes records
        for files that already exist in the active provider.
      </p>
    </div>
  )
}
