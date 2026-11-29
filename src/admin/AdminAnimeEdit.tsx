import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { adminApi, ApiError, uploadAsset } from '../lib/adminApi'
import type { AdminAnime, AdminAsset, AdminEpisode, AdminSeason } from '../lib/adminTypes'
import { usePageTitle } from '../lib/usePageTitle'
import { AdminButton, AdminCard, ErrorNote, Field, Input, Select, SuccessNote, Textarea, Toggle } from './ui'

const STATUSES = ['RELEASING', 'FINISHED', 'NOT_YET_RELEASED', 'CANCELLED', 'HIATUS']
const FORMATS = ['TV', 'MOVIE', 'OVA', 'ONA', 'SPECIAL', 'MUSIC']
const LICENSES = ['unlicensed', 'cleared', 'owned', 'demo', 'expired']

interface AnimeForm {
  sourceId: string
  title: string
  romajiTitle: string
  synopsis: string
  year: string
  status: string
  format: string
  genres: string
  studio: string
  poster: string
  banner: string
  trailerUrl: string
  published: boolean
  licenseStatus: string
  licenseHolder: string
  licenseTerritory: string
  licenseExpires: string
  licenseNotes: string
}

const EMPTY: AnimeForm = {
  sourceId: '',
  title: '',
  romajiTitle: '',
  synopsis: '',
  year: '',
  status: 'FINISHED',
  format: 'TV',
  genres: '',
  studio: '',
  poster: '',
  banner: '',
  trailerUrl: '',
  published: false,
  licenseStatus: 'unlicensed',
  licenseHolder: '',
  licenseTerritory: '',
  licenseExpires: '',
  licenseNotes: '',
}

const toForm = (anime: AdminAnime): AnimeForm => ({
  sourceId: anime.sourceId ? String(anime.sourceId) : '',
  title: anime.title,
  romajiTitle: anime.romajiTitle,
  synopsis: anime.synopsis,
  year: anime.year ? String(anime.year) : '',
  status: anime.status,
  format: anime.format,
  genres: anime.genres.join(', '),
  studio: anime.studio,
  poster: anime.poster || '',
  banner: anime.banner || '',
  trailerUrl: anime.trailerUrl || '',
  published: anime.published,
  licenseStatus: anime.license?.status || 'unlicensed',
  licenseHolder: anime.license?.holder || '',
  licenseTerritory: anime.license?.territory || '',
  licenseExpires: anime.license?.expiresAt || '',
  licenseNotes: anime.license?.notes || '',
})

function EpisodeRow({
  episode,
  animeId,
  videoAssets,
  subtitleAssets,
  onSaved,
}: {
  episode: AdminEpisode
  animeId: string
  videoAssets: AdminAsset[]
  subtitleAssets: AdminAsset[]
  onSaved: () => void
}) {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    title: episode.title,
    description: episode.description,
    number: String(episode.number),
    duration: episode.duration ? String(episode.duration) : '',
    published: episode.published,
    available: episode.available,
    sourceUrl: episode.source?.url || '',
    videoAssetId: episode.videoAssetId || '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [progress, setProgress] = useState<number | null>(null)
  const [subtitleAsset, setSubtitleAsset] = useState(subtitleAssets[0]?.id || '')
  const [subtitleLanguage, setSubtitleLanguage] = useState('en')
  const [subtitleLabel, setSubtitleLabel] = useState('English')
  const [cancel, setCancel] = useState<AbortController | null>(null)

  const save = async () => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await adminApi.updateEpisode(episode.id, {
        title: form.title,
        description: form.description,
        number: Number(form.number) || episode.number,
        duration: form.duration ? Number(form.duration) : null,
        published: form.published,
        available: form.available,
        sourceUrl: form.sourceUrl,
        ...(form.sourceUrl ? {} : { videoAssetId: form.videoAssetId || null }),
      })
      setNotice('Episode saved.')
      onSaved()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save episode.')
    } finally {
      setBusy(false)
    }
  }

  const upload = async (file: File, kind: 'episode-video' | 'thumbnail' | 'subtitle') => {
    setError('')
    setNotice('')
    setProgress(0)
    const controller = new AbortController()
    setCancel(controller)
    try {
      const asset = await uploadAsset(
        file,
        { kind, animeId, episodeId: episode.id, language: subtitleLanguage, label: subtitleLabel },
        setProgress,
        controller.signal,
      )
      setNotice(`${kind} uploaded · ${(asset.bytes / 1024).toFixed(0)} KB stored by ${asset.provider}.`)
      onSaved()
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') setNotice('Upload cancelled.')
      else setError(err instanceof ApiError ? err.message : 'Upload failed.')
    } finally {
      setProgress(null)
      setCancel(null)
    }
  }

  const attachSubtitle = async () => {
    if (!subtitleAsset) return
    setBusy(true)
    try {
      await adminApi.attachSubtitle(episode.id, {
        assetId: subtitleAsset,
        label: subtitleLabel,
        language: subtitleLanguage,
      })
      setNotice('Subtitle track attached.')
      onSaved()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not attach subtitle.')
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!window.confirm(`Delete episode ${episode.number}? This cannot be undone.`)) return
    setBusy(true)
    try {
      await adminApi.deleteEpisode(episode.id)
      onSaved()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete episode.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rounded-[5px] border border-white/[0.07] bg-white/[0.015]">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-3 py-2.5 text-left"
      >
        <span className="font-mono text-[9px] text-label">{String(episode.number).padStart(2, '0')}</span>
        <span className="min-w-0 flex-1 truncate text-[11.5px] text-secondary">{episode.title}</span>
        <span className="hidden text-[8px] uppercase tracking-[0.14em] text-label sm:inline">
          {episode.available ? 'available' : 'unavailable'} · {episode.published ? 'published' : 'draft'}
        </span>
        <span className="text-[9px] text-label">{open ? '−' : '+'}</span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="space-y-3 border-t border-white/[0.06] p-3">
              <div className="grid gap-3 sm:grid-cols-[90px_minmax(0,1fr)]">
                <Field label="Number">
                  <Input
                    type="number"
                    min={1}
                    value={form.number}
                    onChange={(event) => setForm({ ...form, number: event.target.value })}
                  />
                </Field>
                <Field label="Title">
                  <Input
                    value={form.title}
                    onChange={(event) => setForm({ ...form, title: event.target.value })}
                  />
                </Field>
              </div>
              <Field label="Description">
                <Textarea
                  value={form.description}
                  onChange={(event) => setForm({ ...form, description: event.target.value })}
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Duration (minutes)">
                  <Input
                    type="number"
                    min={1}
                    value={form.duration}
                    onChange={(event) => setForm({ ...form, duration: event.target.value })}
                  />
                </Field>
                <Field label="Licensed source URL" hint="https + HLS or MP4">
                  <Input
                    value={form.sourceUrl}
                    onChange={(event) => setForm({ ...form, sourceUrl: event.target.value })}
                    placeholder="https://…/master.m3u8"
                  />
                </Field>
              </div>
              <Field label="or stored video asset">
                <Select
                  value={form.videoAssetId}
                  onChange={(event) => setForm({ ...form, videoAssetId: event.target.value })}
                >
                  <option value="">No stored video</option>
                  {videoAssets.map((asset) => (
                    <option key={asset.id} value={asset.id}>
                      {asset.filename} · {Math.round(asset.bytes / 1024)} KB · {asset.processing?.status || 'stored'}
                    </option>
                  ))}
                </Select>
              </Field>
              <div className="flex flex-wrap items-center gap-4">
                <Toggle
                  checked={form.published}
                  onChange={(value) => setForm({ ...form, published: value })}
                  label="Published"
                />
                <Toggle
                  checked={form.available}
                  onChange={(value) => setForm({ ...form, available: value })}
                  label="Available"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-3">
                <label className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-full border border-white/15 px-3 text-[8.5px] uppercase tracking-[0.14em] text-secondary hover:border-lav/40 hover:text-bone">
                  Upload video
                  <input
                    type="file"
                    accept="video/mp4,video/webm"
                    className="sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0]
                      if (file) void upload(file, 'episode-video')
                      event.target.value = ''
                    }}
                  />
                </label>
                <label className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-full border border-white/15 px-3 text-[8.5px] uppercase tracking-[0.14em] text-secondary hover:border-lav/40 hover:text-bone">
                  Upload thumbnail
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0]
                      if (file) void upload(file, 'thumbnail')
                      event.target.value = ''
                    }}
                  />
                </label>
                <label className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-full border border-white/15 px-3 text-[8.5px] uppercase tracking-[0.14em] text-secondary hover:border-lav/40 hover:text-bone">
                  Upload subtitles
                  <input
                    type="file"
                    accept=".vtt,.srt,text/vtt"
                    className="sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0]
                      if (file) void upload(file, 'subtitle')
                      event.target.value = ''
                    }}
                  />
                </label>
                {progress != null && (
                  <span className="flex items-center gap-2 text-[9px] text-tertiary">
                    {progress}%
                    <button type="button" onClick={() => cancel?.abort()} className="underline">
                      cancel
                    </button>
                  </span>
                )}
              </div>

              <div className="rounded-sm bg-black/20 p-2.5">
                <p className="text-[8px] uppercase tracking-[0.18em] text-label">
                  Subtitle tracks ({episode.subtitles.length})
                </p>
                <ul className="mt-1.5 space-y-1">
                  {episode.subtitles.map((track) => (
                    <li key={track.id} className="flex items-center justify-between gap-2 text-[10px] text-tertiary">
                      <span>
                        {track.label} · {track.language}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void adminApi
                            .removeSubtitle(episode.id, track.id)
                            .then(onSaved)
                            .catch((err: unknown) =>
                              setError(err instanceof ApiError ? err.message : 'Could not remove track.'),
                            )
                        }
                        className="text-[8px] uppercase tracking-[0.12em] text-label hover:text-ember"
                      >
                        remove
                      </button>
                    </li>
                  ))}
                  {episode.subtitles.length === 0 && (
                    <li className="text-[9.5px] text-label">No subtitle tracks yet.</li>
                  )}
                </ul>
                <div className="mt-2 flex flex-wrap items-end gap-2">
                  <Select
                    aria-label="Subtitle asset"
                    value={subtitleAsset}
                    onChange={(event) => setSubtitleAsset(event.target.value)}
                    className="max-w-[220px]"
                  >
                    <option value="">Choose an uploaded .vtt / .srt</option>
                    {subtitleAssets.map((asset) => (
                      <option key={asset.id} value={asset.id}>
                        {asset.filename}
                      </option>
                    ))}
                  </Select>
                  <Input
                    aria-label="Subtitle label"
                    value={subtitleLabel}
                    onChange={(event) => setSubtitleLabel(event.target.value)}
                    className="max-w-[130px]"
                  />
                  <Input
                    aria-label="Subtitle language"
                    value={subtitleLanguage}
                    onChange={(event) => setSubtitleLanguage(event.target.value)}
                    className="max-w-[90px]"
                  />
                  <AdminButton size="sm" variant="outline" disabled={!subtitleAsset || busy} onClick={() => void attachSubtitle()}>
                    Attach track
                  </AdminButton>
                </div>
              </div>

              <ErrorNote>{error}</ErrorNote>
              <SuccessNote>{notice}</SuccessNote>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <AdminButton size="sm" variant="danger" onClick={() => void remove()} disabled={busy}>
                  Delete episode
                </AdminButton>
                <AdminButton size="sm" onClick={() => void save()} disabled={busy}>
                  {busy ? 'Saving…' : 'Save episode'}
                </AdminButton>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function SeasonBlock({
  season,
  anime,
  assets,
  onChanged,
}: {
  season: AdminSeason
  anime: AdminAnime
  assets: AdminAsset[]
  onChanged: () => void
}) {
  const [title, setTitle] = useState(season.title)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [episodeTitle, setEpisodeTitle] = useState('')

  const videoAssets = assets.filter((asset) => asset.kind === 'episode-video')
  const subtitleAssets = assets.filter((asset) => asset.kind === 'subtitle')

  const saveSeason = async (patch: Record<string, unknown>) => {
    setBusy(true)
    setError('')
    try {
      await adminApi.updateSeason(season.id, patch)
      onChanged()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update season.')
    } finally {
      setBusy(false)
    }
  }

  const addEpisode = async () => {
    setBusy(true)
    setError('')
    try {
      await adminApi.createEpisode(season.id, {
        title: episodeTitle.trim() || undefined,
        number: (season.episodes[season.episodes.length - 1]?.number || 0) + 1,
      })
      setEpisodeTitle('')
      onChanged()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not add episode.')
    } finally {
      setBusy(false)
    }
  }

  const removeSeason = async () => {
    if (!window.confirm(`Delete "${season.title}" and its ${season.episodes.length} episodes?`)) return
    setBusy(true)
    try {
      await adminApi.deleteSeason(season.id)
      onChanged()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete season.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AdminCard
      title={`Season ${season.number}`}
      action={
        <div className="flex items-center gap-3">
          <Toggle
            checked={season.published}
            onChange={(value) => void saveSeason({ published: value })}
            label="Published"
          />
          <AdminButton size="sm" variant="danger" onClick={() => void removeSeason()} disabled={busy}>
            Delete
          </AdminButton>
        </div>
      }
    >
      <div className="flex flex-wrap items-end gap-2">
        <Input
          aria-label="Season title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          onBlur={() => {
            if (title !== season.title) void saveSeason({ title })
          }}
          className="max-w-xs"
        />
        <p className="text-[9px] text-label">
          {season.episodes.length} episode{season.episodes.length === 1 ? '' : 's'}
        </p>
      </div>

      <div className="mt-4 space-y-2">
        {season.episodes.map((episode) => (
          <EpisodeRow
            key={episode.id}
            episode={episode}
            animeId={anime.id}
            videoAssets={videoAssets}
            subtitleAssets={subtitleAssets}
            onSaved={onChanged}
          />
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-white/[0.06] pt-3">
        <Input
          aria-label="New episode title"
          placeholder="New episode title (optional)"
          value={episodeTitle}
          onChange={(event) => setEpisodeTitle(event.target.value)}
          className="max-w-xs"
        />
        <AdminButton size="sm" variant="outline" onClick={() => void addEpisode()} disabled={busy}>
          Add episode
        </AdminButton>
      </div>
      <ErrorNote>{error}</ErrorNote>
    </AdminCard>
  )
}

export default function AdminAnimeEdit() {
  const { id } = useParams()
  const isNew = !id || id === 'new'
  usePageTitle(isNew ? 'Admin Studio · new anime' : 'Admin Studio · edit anime', {
    noindex: true,
  })
  const navigate = useNavigate()
  const [anime, setAnime] = useState<AdminAnime | null>(null)
  const [form, setForm] = useState<AnimeForm>(EMPTY)
  const [assets, setAssets] = useState<AdminAsset[]>([])
  const [loading, setLoading] = useState(!isNew)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const cancelRef = useRef<AbortController | null>(null)

  const load = () => {
    if (isNew || !id) return
    setLoading(true)
    Promise.all([adminApi.getAnime(id), adminApi.assets()])
      .then(([payload, assetPayload]) => {
        setAnime(payload.anime)
        setForm(toForm(payload.anime))
        setAssets(assetPayload.assets)
        setError('')
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Could not load this title.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const payload = () => ({
    sourceId: form.sourceId ? Number(form.sourceId) : null,
    title: form.title,
    romajiTitle: form.romajiTitle,
    synopsis: form.synopsis,
    year: form.year ? Number(form.year) : null,
    status: form.status,
    format: form.format,
    genres: form.genres.split(',').map((value) => value.trim()).filter(Boolean),
    studio: form.studio,
    poster: form.poster,
    banner: form.banner,
    trailerUrl: form.trailerUrl,
    published: form.published,
    license: {
      status: form.licenseStatus,
      holder: form.licenseHolder,
      territory: form.licenseTerritory,
      expiresAt: form.licenseExpires,
      notes: form.licenseNotes,
    },
  })

  const save = async () => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (isNew) {
        if (!form.title.trim()) throw new ApiError('A title is required.', 400)
        const created = await adminApi.createAnime(payload())
        navigate(`/admin/anime/${created.anime.id}`, { replace: true })
        setNotice('Title created.')
      } else if (anime) {
        const updated = await adminApi.updateAnime(anime.id, payload())
        setAnime(updated.anime)
        setForm(toForm(updated.anime))
        setNotice('Saved — audit recorded.')
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save title.')
    } finally {
      setBusy(false)
    }
  }

  const addSeason = async () => {
    if (!anime) return
    setBusy(true)
    try {
      await adminApi.createSeason(anime.id, { number: anime.seasons.length + 1 })
      load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create season.')
    } finally {
      setBusy(false)
    }
  }

  const uploadImage = async (file: File, kind: 'poster' | 'banner') => {
    setError('')
    setUploadProgress(0)
    const controller = new AbortController()
    cancelRef.current = controller
    try {
      const asset = await uploadAsset(
        file,
        { kind, animeId: anime?.id },
        setUploadProgress,
        controller.signal,
      )
      setForm((current) => ({ ...current, [kind]: asset.url || '' }))
      setNotice(`${kind} uploaded. Save the title to attach it.`)
      if (anime) {
        const updated = await adminApi.getAnime(anime.id)
        setAssets((await adminApi.assets()).assets)
        void updated
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') setNotice('Upload cancelled.')
      else setError(err instanceof ApiError ? err.message : 'Upload failed.')
    } finally {
      setUploadProgress(null)
      cancelRef.current = null
    }
  }

  if (loading) {
    return (
      <div className="space-y-3">
        <div className="skeleton h-8 w-64 rounded-sm" />
        <div className="skeleton h-96 rounded-[6px]" />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link to="/admin/anime" className="text-[9px] uppercase tracking-[0.2em] text-label hover:text-bone">
            ← Catalogue
          </Link>
          <h1 className="mt-2 font-display text-[clamp(1.5rem,2.6vw,2.1rem)] font-semibold tracking-[-0.03em]">
            {isNew ? 'New anime' : anime?.title}
          </h1>
          {anime && (
            <p className="mt-1 text-[9px] uppercase tracking-[0.16em] text-label">
              {anime.demo ? 'Demo record · ' : ''}
              {anime.license.status} rights · {anime.published ? 'published' : 'draft'}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {anime && (
            <Link
              to={`/watch/${anime.id}`}
              className="inline-flex h-9 items-center rounded-full border border-white/15 px-4 text-[9px] uppercase tracking-[0.14em] text-secondary hover:border-lav/40 hover:text-bone"
            >
              Open watch page
            </Link>
          )}
          <AdminButton onClick={() => void save()} disabled={busy}>
            {busy ? 'Saving…' : isNew ? 'Create title' : 'Save changes'}
          </AdminButton>
        </div>
      </header>

      <ErrorNote>{error}</ErrorNote>
      <SuccessNote>{notice}</SuccessNote>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <AdminCard title="Core record">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Title" className="sm:col-span-2">
                <Input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
              </Field>
              <Field label="Romaji / native title" className="sm:col-span-2">
                <Input
                  value={form.romajiTitle}
                  onChange={(event) => setForm({ ...form, romajiTitle: event.target.value })}
                />
              </Field>
              <Field label="Synopsis" className="sm:col-span-2">
                <Textarea
                  value={form.synopsis}
                  onChange={(event) => setForm({ ...form, synopsis: event.target.value })}
                />
              </Field>
              <Field label="Release year">
                <Input
                  type="number"
                  min={1900}
                  max={2100}
                  value={form.year}
                  onChange={(event) => setForm({ ...form, year: event.target.value })}
                />
              </Field>
              <Field
                label="AniList id"
                hint="links the public anime page and Watch button"
                className="sm:col-span-2"
              >
                <Input
                  inputMode="numeric"
                  value={form.sourceId}
                  onChange={(event) =>
                    setForm({ ...form, sourceId: event.target.value.replace(/[^\d]/g, '') })
                  }
                  placeholder="e.g. 16498 — leave empty for studio-only records"
                />
              </Field>
              <div className="sm:col-span-2 -mt-1 text-[9px] leading-relaxed text-label">
                Titles with an AniList id and a published, licensed episode appear on the matching
                public anime page&apos;s Watch button and in the sitemap. Without one they remain
                reachable only at their own Watch URL.
              </div>
              <Field label="Studio">
                <Input value={form.studio} onChange={(event) => setForm({ ...form, studio: event.target.value })} />
              </Field>
              <Field label="Status">
                <Select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
                  {STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Format">
                <Select value={form.format} onChange={(event) => setForm({ ...form, format: event.target.value })}>
                  {FORMATS.map((format) => (
                    <option key={format} value={format}>
                      {format}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Genres" hint="comma separated" className="sm:col-span-2">
                <Input value={form.genres} onChange={(event) => setForm({ ...form, genres: event.target.value })} />
              </Field>
              <Field label="Trailer URL" className="sm:col-span-2">
                <Input
                  value={form.trailerUrl}
                  onChange={(event) => setForm({ ...form, trailerUrl: event.target.value })}
                  placeholder="https://…"
                />
              </Field>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-white/[0.06] pt-3">
              <Toggle
                checked={form.published}
                onChange={(value) => setForm({ ...form, published: value })}
                label="Published"
              />
              <span className="text-[9px] text-label">
                Publishing requires published seasons and episodes with a licensed source.
              </span>
            </div>
          </AdminCard>

          {!isNew && anime && (
            <AdminCard
              title="Seasons and episodes"
              action={
                <AdminButton size="sm" variant="outline" onClick={() => void addSeason()} disabled={busy}>
                  Add season
                </AdminButton>
              }
            >
              <div className="space-y-4">
                {anime.seasons.length === 0 && (
                  <p className="text-[11px] text-label">No seasons yet. Add one to start structuring episodes.</p>
                )}
                {anime.seasons.map((season) => (
                  <SeasonBlock key={season.id} season={season} anime={anime} assets={assets} onChanged={load} />
                ))}
              </div>
            </AdminCard>
          )}

          {isNew && (
            <p className="text-[10.5px] leading-relaxed text-label">
              Create the title first, then add seasons, episodes and media on this page.
            </p>
          )}
        </div>

        <div className="space-y-4">
          <AdminCard title="Artwork">
            <div className="grid grid-cols-2 gap-3">
              {(['poster', 'banner'] as const).map((kind) => (
                <div key={kind}>
                  <p className="mb-1 text-[8px] uppercase tracking-[0.18em] text-label">{kind}</p>
                  <div className="aspect-[2/3] w-full overflow-hidden rounded-[3px] bg-plum">
                    {form[kind] ? (
                      <img src={form[kind]} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-[9px] text-label">none</div>
                    )}
                  </div>
                  <label className="mt-1.5 flex h-7 cursor-pointer items-center justify-center rounded-full border border-white/12 text-[8px] uppercase tracking-[0.12em] text-tertiary hover:border-lav/40 hover:text-bone">
                    Upload
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={(event) => {
                        const file = event.target.files?.[0]
                        if (file) void uploadImage(file, kind)
                        event.target.value = ''
                      }}
                    />
                  </label>
                  <Input
                    aria-label={`${kind} URL`}
                    placeholder="or paste a URL"
                    value={form[kind]}
                    onChange={(event) => setForm({ ...form, [kind]: event.target.value })}
                    className="mt-1 text-[9.5px]"
                  />
                </div>
              ))}
            </div>
            {uploadProgress != null && (
              <div className="mt-2 flex items-center gap-2 text-[9px] text-tertiary">
                <div className="h-1 flex-1 rounded-full bg-white/10">
                  <div className="h-1 rounded-full bg-lav" style={{ width: `${uploadProgress}%` }} />
                </div>
                {uploadProgress}%
                <button type="button" onClick={() => cancelRef.current?.abort()} className="underline">
                  cancel
                </button>
              </div>
            )}
          </AdminCard>

          <AdminCard title="Distribution rights">
            <div className="space-y-3">
              <Field label="Licence status">
                <Select
                  value={form.licenseStatus}
                  onChange={(event) => setForm({ ...form, licenseStatus: event.target.value })}
                >
                  {LICENSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Rights holder">
                <Input
                  value={form.licenseHolder}
                  onChange={(event) => setForm({ ...form, licenseHolder: event.target.value })}
                />
              </Field>
              <Field label="Territory">
                <Input
                  value={form.licenseTerritory}
                  onChange={(event) => setForm({ ...form, licenseTerritory: event.target.value })}
                />
              </Field>
              <Field label="Expires">
                <Input
                  type="date"
                  value={form.licenseExpires}
                  onChange={(event) => setForm({ ...form, licenseExpires: event.target.value })}
                />
              </Field>
              <Field label="Notes">
                <Textarea
                  value={form.licenseNotes}
                  onChange={(event) => setForm({ ...form, licenseNotes: event.target.value })}
                />
              </Field>
              <p className="text-[9.5px] leading-relaxed text-label">
                Playback is refused unless the status is <strong className="text-tertiary">cleared</strong>,{' '}
                <strong className="text-tertiary">owned</strong> or <strong className="text-tertiary">demo</strong>.
                Recording a licence here is an assertion of rights, not proof of them.
              </p>
            </div>
          </AdminCard>
        </div>
      </div>
    </div>
  )
}
