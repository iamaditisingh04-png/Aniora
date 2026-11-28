import { useEffect, useRef, useState } from 'react'
import { adminApi, ApiError, uploadAsset } from '../lib/adminApi'
import type { AdminAnimeSummary, AdminAsset, AssetKind, StorageInfo } from '../lib/adminTypes'
import { usePageTitle } from '../lib/usePageTitle'
import { timeAgo } from '../lib/format'
import { AdminButton, AdminCard, ErrorNote, Field, Input, Select, Stat, SuccessNote } from './ui'

const KINDS: { value: AssetKind; label: string; accept: string; hint: string }[] = [
  { value: 'poster', label: 'Anime poster', accept: 'image/jpeg,image/png,image/webp', hint: 'JPG, PNG or WebP · 8 MB' },
  { value: 'banner', label: 'Background artwork', accept: 'image/jpeg,image/png,image/webp', hint: 'JPG, PNG or WebP · 8 MB' },
  { value: 'character', label: 'Character image', accept: 'image/jpeg,image/png,image/webp', hint: 'JPG, PNG or WebP · 8 MB' },
  { value: 'thumbnail', label: 'Episode thumbnail', accept: 'image/jpeg,image/png,image/webp', hint: 'JPG, PNG or WebP · 8 MB' },
  { value: 'trailer', label: 'Trailer video', accept: 'video/mp4,video/webm', hint: 'MP4 or WebM · 250 MB' },
  { value: 'episode-video', label: 'Licensed episode video', accept: 'video/mp4,video/webm', hint: 'MP4 or WebM · 250 MB' },
  { value: 'subtitle', label: 'Subtitle file', accept: '.vtt,.srt,text/vtt', hint: 'WebVTT or SRT · 1 MB' },
]

const labelOf = (kind: AssetKind) => KINDS.find((item) => item.value === kind)?.label || kind

const bytesLabel = (bytes: number) =>
  bytes > 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`

export default function AdminMedia() {
  usePageTitle('Admin Studio · media centre', { noindex: true })
  const [storage, setStorage] = useState<StorageInfo | null>(null)
  const [assets, setAssets] = useState<AdminAsset[]>([])
  const [anime, setAnime] = useState<AdminAnimeSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [kind, setKind] = useState<AssetKind>('poster')
  const [animeId, setAnimeId] = useState('')
  const [language, setLanguage] = useState('en')
  const [label, setLabel] = useState('English')
  const [file, setFile] = useState<File | null>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [uploadError, setUploadError] = useState('')
  const [lastUploaded, setLastUploaded] = useState<AdminAsset | null>(null)
  const [dragging, setDragging] = useState(false)
  const [filter, setFilter] = useState('')
  const controllerRef = useRef<AbortController | null>(null)

  const load = () => {
    setLoading(true)
    Promise.all([adminApi.storage(), adminApi.assets(), adminApi.anime()])
      .then(([storageInfo, assetInfo, animeInfo]) => {
        setStorage(storageInfo)
        setAssets(assetInfo.assets)
        setAnime(animeInfo.items)
        setError('')
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Could not load media.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  const doUpload = async () => {
    if (!file) return
    if (file.size > 250 * 1024 * 1024) {
      setUploadError('That file is larger than the 250 MB hard limit. Nothing was uploaded.')
      return
    }
    setUploadError('')
    setNotice('')
    setProgress(0)
    setLastUploaded(null)
    const controller = new AbortController()
    controllerRef.current = controller
    try {
      const asset = await uploadAsset(
        file,
        {
          kind,
          animeId: animeId || undefined,
          language: kind === 'subtitle' ? language : undefined,
          label: kind === 'subtitle' ? label : undefined,
        },
        setProgress,
        controller.signal,
      )
      setLastUploaded(asset)
      setNotice(`${asset.filename} stored by ${asset.provider}.`)
      setFile(null)
      load()
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setNotice('Upload cancelled. No asset record was created.')
      } else {
        setUploadError(err instanceof ApiError ? err.message : 'Upload failed.')
      }
    } finally {
      setProgress(null)
      controllerRef.current = null
    }
  }

  const remove = async (asset: AdminAsset) => {
    if (!window.confirm(`Delete ${asset.filename}? Files still referenced by an episode are protected.`)) return
    try {
      await adminApi.deleteAsset(asset.id)
      setNotice('Asset deleted.')
      load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete asset.')
    }
  }

  const visible = filter ? assets.filter((asset) => asset.kind === filter) : assets
  const activeProvider = storage?.providers.find((provider) => provider.name === storage.active)
  const uploadBlocked = Boolean(activeProvider && !activeProvider.configured)

  return (
    <div className="space-y-5">
      <header>
        <p className="text-[9px] uppercase tracking-[0.3em] text-lav/55">Media</p>
        <h1 className="mt-2 font-display text-[clamp(1.6rem,2.6vw,2.2rem)] font-semibold tracking-[-0.03em]">
          Upload centre
        </h1>
        <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-bone/40">
          Files are validated on the server by content, not by extension. A successful response means
          bytes were written to the active provider — nothing is reported as uploaded otherwise.
        </p>
      </header>

      <ErrorNote>{error}</ErrorNote>

      {storage && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat
            label="Active storage"
            value={storage.active}
            note={activeProvider?.configured ? 'Receiving uploads' : 'Provider credentials missing'}
            tone={activeProvider?.configured ? 'good' : 'warn'}
          />
          <Stat
            label="Video processing"
            value={storage.processing.configured ? 'connected' : 'not configured'}
            tone={storage.processing.configured ? 'good' : 'warn'}
            note={storage.processing.configured ? 'Transcoding jobs dispatched' : 'No HLS / thumbnails'}
          />
          <Stat label="Stored assets" value={assets.length} note={`${assets.filter((a) => a.kind === 'episode-video').length} video files`} />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <AdminCard title="Upload a file">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Asset type">
              <Select value={kind} onChange={(event) => setKind(event.target.value as AssetKind)}>
                {KINDS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Attach to anime (optional)">
              <Select value={animeId} onChange={(event) => setAnimeId(event.target.value)}>
                <option value="">Unattached</option>
                {anime.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </Select>
            </Field>
            {kind === 'subtitle' && (
              <>
                <Field label="Track label">
                  <Input value={label} onChange={(event) => setLabel(event.target.value)} />
                </Field>
                <Field label="Language code">
                  <Input value={language} onChange={(event) => setLanguage(event.target.value)} />
                </Field>
              </>
            )}
          </div>

          <label
            onDragOver={(event) => {
              event.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault()
              setDragging(false)
              const dropped = event.dataTransfer.files?.[0]
              if (dropped) setFile(dropped)
            }}
            className={
              'mt-3 flex cursor-pointer flex-col items-center justify-center rounded-[6px] border border-dashed px-5 py-9 text-center transition ' +
              (dragging ? 'border-lav/60 bg-lav/[0.06]' : 'border-white/15 hover:border-lav/40 hover:bg-white/[0.02]')
            }
          >
            <input
              type="file"
              accept={KINDS.find((item) => item.value === kind)?.accept}
              className="sr-only"
              onChange={(event) => {
                setFile(event.target.files?.[0] || null)
                setUploadError('')
              }}
            />
            <p className="text-[11px] text-bone/60">
              {file ? file.name : 'Drop a file here, or click to choose'}
            </p>
            <p className="mt-1 text-[9px] uppercase tracking-[0.16em] text-bone/25">
              {file ? bytesLabel(file.size) : KINDS.find((item) => item.value === kind)?.hint}
            </p>
          </label>

          {progress != null && (
            <div className="mt-3">
              <div className="flex items-center justify-between text-[9px] text-bone/40">
                <span>Uploading · {progress}%</span>
                <button type="button" className="underline" onClick={() => controllerRef.current?.abort()}>
                  cancel
                </button>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-white/10">
                <div className="h-1.5 rounded-full bg-lav transition-[width]" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <AdminButton onClick={() => void doUpload()} disabled={!file || progress != null || uploadBlocked}>
              Upload asset
            </AdminButton>
            {file && progress == null && (
              <AdminButton variant="ghost" size="sm" onClick={() => setFile(null)}>
                Clear
              </AdminButton>
            )}
            {uploadBlocked && (
              <span className="text-[9px] text-ember/80">
                Active provider is not configured. Configure it before uploading.
              </span>
            )}
          </div>

          <ErrorNote>{uploadError}</ErrorNote>
          <SuccessNote>{notice}</SuccessNote>

          {lastUploaded && (
            <div className="mt-3 flex items-center gap-3 rounded-sm border border-white/[0.08] p-2.5">
              {lastUploaded.url && lastUploaded.kind !== 'subtitle' ? (
                <img src={lastUploaded.url} alt="" className="h-14 w-14 rounded-[3px] object-cover" />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-[3px] bg-white/[0.04] text-[8px] uppercase text-bone/35">
                  {lastUploaded.kind === 'subtitle' ? 'VTT' : 'file'}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-[11px] text-bone/75">{lastUploaded.filename}</p>
                <p className="mt-0.5 text-[9px] text-bone/30">
                  {lastUploaded.processing?.status || 'stored'} · {bytesLabel(lastUploaded.bytes)} ·{' '}
                  {lastUploaded.provider}
                </p>
                {lastUploaded.processing?.message && (
                  <p className="mt-0.5 text-[9px] leading-relaxed text-ember/70">
                    {lastUploaded.processing.message}
                  </p>
                )}
              </div>
            </div>
          )}
        </AdminCard>

        <AdminCard title="Provider readiness">
          <ul className="space-y-3">
            {storage?.providers.map((provider) => (
              <li key={provider.name}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] capitalize text-bone/70">{provider.name}</p>
                  <span
                    className={
                      provider.configured
                        ? 'text-[8px] uppercase tracking-[0.14em] text-lav'
                        : 'text-[8px] uppercase tracking-[0.14em] text-ember/80'
                    }
                  >
                    {provider.configured ? 'configured' : 'missing'}
                  </span>
                </div>
                <p className="mt-0.5 text-[9px] leading-relaxed text-bone/25">{provider.note}</p>
                {!provider.configured && (
                  <p className="mt-1 font-mono text-[8px] leading-relaxed text-bone/20">
                    {provider.missing.join(' · ')}
                  </p>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t border-white/[0.06] pt-3 text-[9px] leading-relaxed text-bone/30">
            {storage?.processing.note}
          </p>
          <p className="mt-2 text-[9px] leading-relaxed text-bone/25">
            Uploaded videos are stored as progressive files unless a transcoding provider is configured.
            They are not HLS-ready.
          </p>
        </AdminCard>
      </div>

      <AdminCard
        title="Stored assets"
        action={
          <Select value={filter} onChange={(event) => setFilter(event.target.value)} className="max-w-[190px] py-1.5 text-[10px]">
            <option value="">All asset types</option>
            {KINDS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </Select>
        }
      >
        {loading && assets.length === 0 ? (
          <div className="skeleton h-24 rounded-sm" />
        ) : visible.length === 0 ? (
          <p className="py-6 text-center text-[11px] text-bone/30">No assets uploaded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left">
              <thead>
                <tr className="text-[8px] uppercase tracking-[0.16em] text-bone/30">
                  <th className="py-2 font-normal">Asset</th>
                  <th className="py-2 font-normal">Type</th>
                  <th className="py-2 font-normal">Provider</th>
                  <th className="py-2 font-normal">State</th>
                  <th className="py-2 font-normal">Uploaded</th>
                  <th className="py-2 text-right font-normal">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((asset) => (
                  <tr key={asset.id} className="border-t border-white/[0.05]">
                    <td className="py-2.5 pr-3">
                      <p className="max-w-[240px] truncate text-[11px] text-bone/70">{asset.filename}</p>
                      <p className="text-[9px] text-bone/25">{bytesLabel(asset.bytes)}</p>
                    </td>
                    <td className="py-2.5 pr-3 text-[9.5px] text-bone/45">{labelOf(asset.kind)}</td>
                    <td className="py-2.5 pr-3 font-mono text-[9px] text-bone/35">{asset.provider}</td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={
                          ['ready', 'stored'].includes(asset.processing?.status || '')
                            ? 'text-[9px] uppercase tracking-[0.12em] text-lav'
                            : asset.processing?.status === 'failed'
                              ? 'text-[9px] uppercase tracking-[0.12em] text-ember'
                              : 'text-[9px] uppercase tracking-[0.12em] text-bone/40'
                        }
                      >
                        {asset.processing?.status || 'stored'}
                      </span>
                      {asset.processing?.message && (
                        <p className="max-w-[220px] text-[8px] leading-relaxed text-ember/60">
                          {asset.processing.message}
                        </p>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-[9px] text-bone/30">{timeAgo(new Date(asset.createdAt).getTime())}</td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => void remove(asset)}
                        className="text-[8.5px] uppercase tracking-[0.14em] text-bone/30 hover:text-ember"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>
    </div>
  )
}
