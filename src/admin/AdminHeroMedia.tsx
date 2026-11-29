import { useEffect, useRef, useState } from 'react'
import { adminApi, ApiError, uploadAsset } from '../lib/adminApi'
import type { AdminAnimeSummary, AdminHeroMedia } from '../lib/adminTypes'
import { usePageTitle } from '../lib/usePageTitle'
import { timeAgo } from '../lib/format'
import { AdminButton, AdminCard, ErrorNote, Field, Input, Select, Stat, SuccessNote, Toggle } from './ui'

const KNOWN_FEATURED = [
  { sourceId: '1735', title: 'Naruto Shippuden' },
  { sourceId: '16498', title: 'Attack on Titan' },
  { sourceId: '113415', title: 'Jujutsu Kaisen' },
  { sourceId: '154587', title: 'Frieren: Beyond Journey’s End' },
  { sourceId: '101922', title: 'Demon Slayer: Kimetsu no Yaiba' },
]

const bytesLabel = (bytes: number) =>
  bytes > 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`

export default function AdminHeroMedia() {
  usePageTitle('Admin Studio · hero media', { noindex: true })
  const [items, setItems] = useState<AdminHeroMedia[]>([])
  const [anime, setAnime] = useState<AdminAnimeSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [kind, setKind] = useState<'hero-image' | 'hero-video'>('hero-image')
  const [animeId, setAnimeId] = useState('')
  const [sourceId, setSourceId] = useState('')
  const [label, setLabel] = useState('')
  const [licenseOwner, setLicenseOwner] = useState('')
  const [licenseType, setLicenseType] = useState('')
  const [permission, setPermission] = useState('')
  const [attribution, setAttribution] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [publishNow, setPublishNow] = useState(true)
  const [makeDefault, setMakeDefault] = useState(true)
  const [progress, setProgress] = useState<number | null>(null)
  const [uploadError, setUploadError] = useState('')
  const [dragging, setDragging] = useState(false)
  const [previewId, setPreviewId] = useState('')
  const controllerRef = useRef<AbortController | null>(null)
  const formRef = useRef<HTMLDivElement>(null)

  const load = () => {
    setLoading(true)
    Promise.all([adminApi.heroMedia(), adminApi.anime()])
      .then(([heroInfo, animeInfo]) => {
        setItems(heroInfo.items)
        setAnime(animeInfo.items)
        setPreviewId((current) => current || heroInfo.items[0]?.id || '')
        setError('')
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Could not load hero media.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  const selectedAnime = anime.find((item) => item.id === animeId)
  const effectiveSourceId = sourceId || (selectedAnime?.sourceId ? String(selectedAnime.sourceId) : '')
  const preview = items.find((item) => item.id === previewId) || items[0]
  const defaultCount = items.filter((item) => item.isDefault && item.published).length
  const publishedCount = items.filter((item) => item.published).length

  const chooseAnime = (id: string) => {
    setAnimeId(id)
    const found = anime.find((item) => item.id === id)
    if (found?.sourceId) setSourceId(String(found.sourceId))
  }

  const doUpload = async () => {
    if (!file) return
    if (!effectiveSourceId) {
      setUploadError('Choose a catalogue title or enter the anime’s AniList id.')
      return
    }
    if (!/^\d+$/.test(effectiveSourceId)) {
      setUploadError('The AniList id must be numeric.')
      return
    }
    if (file.size > 250 * 1024 * 1024) {
      setUploadError('That file is larger than the 250 MB hard limit. Nothing was uploaded.')
      return
    }
    if (publishNow || makeDefault) {
      if (!licenseOwner.trim() || !licenseType || !permission) {
        setUploadError(
          'Record the rights holder, licence type and distribution permission before publishing. Nothing was uploaded.',
        )
        return
      }
    }

    setUploadError('')
    setNotice('')
    setProgress(0)
    const controller = new AbortController()
    controllerRef.current = controller

    try {
      const asset = await uploadAsset(
        file,
        {
          kind,
          animeId: animeId || undefined,
          animeSourceId: effectiveSourceId,
          label: label || KNOWN_FEATURED.find((item) => item.sourceId === effectiveSourceId)?.title,
        },
        setProgress,
        controller.signal,
      )
      if (publishNow || makeDefault) {
        await adminApi.updateHeroMedia(asset.id, {
          published: publishNow || makeDefault,
          isDefault: makeDefault,
          label: label || undefined,
          licenseOwner: licenseOwner.trim(),
          licenseType,
          distributionPermission: permission,
          sourceAttribution: attribution.trim(),
        })
      }
      setNotice(
        `${file.name} stored and ${makeDefault ? 'set as the default' : publishNow ? 'published' : 'saved as a draft'} for ${label || effectiveSourceId}.`,
      )
      setFile(null)
      setPreviewId(asset.id)
      load()
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setNotice('Upload cancelled. No media record was created.')
      } else {
        setUploadError(err instanceof ApiError ? err.message : 'Upload failed.')
      }
    } finally {
      setProgress(null)
      controllerRef.current = null
    }
  }

  const patch = async (item: AdminHeroMedia, body: { published?: boolean; isDefault?: boolean }) => {
    setError('')
    try {
      await adminApi.updateHeroMedia(item.id, body)
      setNotice(
        body.isDefault
          ? 'Default hero scene updated.'
          : body.published === false
            ? 'Hero media unpublished; the anime fallback is live again.'
            : 'Hero media updated.',
      )
      load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update hero media.')
    }
  }

  const remove = async (item: AdminHeroMedia) => {
    if (!window.confirm(`Remove ${item.filename} from the hero library? The anime fallback will be used.`)) return
    try {
      await adminApi.deleteHeroMedia(item.id)
      setNotice('Hero media removed. The anime-specific fallback remains in use.')
      if (previewId === item.id) setPreviewId('')
      load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not remove hero media.')
    }
  }

  const stageReplacement = (item: AdminHeroMedia) => {
    setKind(item.kind === 'hero-video' ? 'hero-video' : 'hero-image')
    setAnimeId(item.animeId || '')
    setSourceId(item.sourceId || '')
    setLabel(item.animeTitle || item.label || '')
    setFile(null)
    setUploadError('')
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="space-y-5">
      <header>
        <p className="text-[9px] uppercase tracking-[0.3em] text-lav">Media</p>
        <h1 className="mt-2 font-display text-[clamp(1.6rem,2.6vw,2.2rem)] font-semibold tracking-[-0.03em]">
          Hero media control
        </h1>
        <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-tertiary">
          Pin a licensed still or short muted clip to an AniList id. The public hero only uses media
          that matches the featured title; everything else falls back to that title’s local artwork or
          official banner. Uploads and changes require an administrator session.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Hero assets" value={items.length} note={`${publishedCount} published`} />
        <Stat
          label="Default scenes"
          value={defaultCount}
          note="One default per anime id"
          tone={defaultCount > 0 ? 'good' : 'warn'}
        />
        <Stat
          label="Featured fallback"
          value="5 / 5"
          note="Local art is used until owner media exists"
          tone="good"
        />
      </div>

      <ErrorNote>{error}</ErrorNote>
      <SuccessNote>{notice}</SuccessNote>

      <div ref={formRef} className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_390px]">
        <AdminCard title="Add or replace hero media">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Media type">
              <Select value={kind} onChange={(event) => setKind(event.target.value as 'hero-image' | 'hero-video')}>
                <option value="hero-image">Still image</option>
                <option value="hero-video">Muted video</option>
              </Select>
            </Field>
            <Field label="Catalogue title" hint="optional">
              <Select value={animeId} onChange={(event) => chooseAnime(event.target.value)}>
                <option value="">Choose from the catalogue</option>
                {anime.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                    {item.sourceId ? ` · ${item.sourceId}` : ''}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="AniList id" hint="required">
              <Input
                value={sourceId}
                onChange={(event) => setSourceId(event.target.value.replace(/[^\d]/g, ''))}
                placeholder="e.g. 16498"
                inputMode="numeric"
                list="aniora-featured-ids"
              />
              <datalist id="aniora-featured-ids">
                {KNOWN_FEATURED.map((item) => (
                  <option key={item.sourceId} value={item.sourceId}>
                    {item.title}
                  </option>
                ))}
              </datalist>
            </Field>
            <Field label="Scene label" hint="optional">
              <Input
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                placeholder="e.g. Forest clearing"
              />
            </Field>
            <Field label="Rights holder" hint="required to publish">
              <Input
                value={licenseOwner}
                onChange={(event) => setLicenseOwner(event.target.value)}
                placeholder="Studio or licensor"
              />
            </Field>
            <Field label="Licence type" hint="required to publish">
              <Select value={licenseType} onChange={(event) => setLicenseType(event.target.value)}>
                <option value="">Not recorded</option>
                <option value="owned">Owned</option>
                <option value="licensed">Licensed</option>
                <option value="promotional">Promotional</option>
                <option value="public-domain">Public domain</option>
                <option value="creative-commons">Creative Commons</option>
                <option value="other">Other</option>
              </Select>
            </Field>
            <Field label="Distribution permission" hint="required to publish">
              <Select value={permission} onChange={(event) => setPermission(event.target.value)}>
                <option value="">Not recorded</option>
                <option value="authorized">Authorized</option>
                <option value="territory-restricted">Territory restricted</option>
                <option value="not-authorized">Not authorized</option>
              </Select>
            </Field>
            <Field label="Source attribution" hint="optional">
              <Input
                value={attribution}
                onChange={(event) => setAttribution(event.target.value)}
                placeholder="e.g. © Studio / used with permission"
              />
            </Field>
          </div>

          <div className="mt-3 flex flex-wrap gap-4">
            <Toggle checked={publishNow} onChange={setPublishNow} label="Publish now" />
            <Toggle checked={makeDefault} onChange={setMakeDefault} label="Set as default" />
          </div>
          <p className="mt-2 text-[9px] leading-relaxed text-label">
            Recommended clip budget: 8–15 seconds, 1080p or 720p, muted by the player. Files are capped
            at 250 MB; stills at 8 MB.
          </p>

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
            className={cnDrop(dragging)}
          >
            <input
              type="file"
              accept={kind === 'hero-video' ? 'video/mp4,video/webm' : 'image/jpeg,image/png,image/webp'}
              className="sr-only"
              onChange={(event) => {
                setFile(event.target.files?.[0] || null)
                setUploadError('')
              }}
            />
            <p className="text-[11px] text-secondary">{file ? file.name : 'Drop a still or clip here, or click to choose'}</p>
            <p className="mt-1 text-[9px] uppercase tracking-[0.16em] text-label">
              {file
                ? bytesLabel(file.size)
                : kind === 'hero-video'
                  ? 'MP4 or WebM · 250 MB'
                  : 'JPG, PNG or WebP · 8 MB'}
            </p>
          </label>

          {progress != null && (
            <div className="mt-3">
              <div className="flex items-center justify-between text-[9px] text-tertiary">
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
            <AdminButton onClick={() => void doUpload()} disabled={!file || progress != null}>
              {makeDefault ? 'Upload & set default' : publishNow ? 'Upload & publish' : 'Upload draft'}
            </AdminButton>
            {file && progress == null && (
              <AdminButton variant="ghost" size="sm" onClick={() => setFile(null)}>
                Clear file
              </AdminButton>
            )}
          </div>

          <ErrorNote>{uploadError}</ErrorNote>
        </AdminCard>

        <AdminCard
          title="Preview"
          action={
            preview ? (
              <span className="text-[8px] uppercase tracking-[0.16em] text-label">
                {preview.type} · {preview.published ? 'published' : 'draft'}
              </span>
            ) : undefined
          }
        >
          {preview ? (
            <div>
              <div className="relative aspect-video overflow-hidden rounded-[4px] border border-white/10 bg-ink">
                {preview.type === 'video' ? (
                  <video
                    key={preview.id}
                    src={preview.url}
                    poster={undefined}
                    muted
                    loop
                    playsInline
                    controls
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <img src={preview.url} alt="" className="h-full w-full object-cover" />
                )}
                <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(7,6,10,0.72),transparent_65%)]" />
                <div className="pointer-events-none absolute bottom-3 left-3 right-3">
                  <p className="text-[8px] uppercase tracking-[0.24em] text-lav">Hero preview</p>
                  <p className="mt-1 truncate text-sm text-bone">
                    {preview.animeTitle || preview.label || 'Unlabelled anime'}
                  </p>
                  <p className="mt-0.5 text-[9px] text-tertiary">
                    AniList {preview.sourceId || '—'} · {preview.isDefault ? 'default' : 'not default'}
                  </p>
                </div>
              </div>
              <p className="mt-2 truncate text-[9px] text-label">
                {preview.filename} · {bytesLabel(preview.bytes)}
              </p>
            </div>
          ) : (
            <div className="flex aspect-video items-center justify-center rounded-[4px] border border-dashed border-white/10 text-center">
              <p className="max-w-[230px] text-[10px] leading-relaxed text-label">
                Select a hero asset to preview it against its anime id.
              </p>
            </div>
          )}
        </AdminCard>
      </div>

      <AdminCard
        title="Hero library"
        action={
          <span className="text-[8px] uppercase tracking-[0.16em] text-label">
            {loading ? 'loading' : `${items.length} assets`}
          </span>
        }
      >
        {items.length === 0 ? (
          <div className="py-8 text-center">
            <p className="font-serif text-xl italic text-tertiary">The original artwork is live.</p>
            <p className="mx-auto mt-2 max-w-md text-[10px] leading-relaxed text-label">
              No owner media is attached yet. Every featured title is using its matching local artwork;
              titles without local art use their official banner.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {items.map((item) => (
              <div
                key={item.id}
                className={
                  'grid gap-3 rounded-[5px] border p-3 sm:grid-cols-[88px_minmax(0,1fr)_auto] sm:items-center ' +
                  (item.id === preview?.id ? 'border-lav/30 bg-lav/[0.035]' : 'border-white/[0.07]')
                }
              >
                <button
                  type="button"
                  onClick={() => setPreviewId(item.id)}
                  className="relative aspect-video overflow-hidden rounded-[3px] border border-white/10 bg-ink"
                  aria-label={`Preview ${item.filename}`}
                >
                  {item.type === 'video' ? (
                    <video src={item.url} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                  ) : (
                    <img src={item.url} alt="" className="h-full w-full object-cover" />
                  )}
                </button>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-[11px] text-secondary">{item.animeTitle || item.label || item.filename}</p>
                    <span className="text-[8px] uppercase tracking-[0.14em] text-label">{item.type}</span>
                    {item.isDefault && (
                      <span className="rounded-full border border-lav/30 bg-lav/10 px-2 py-0.5 text-[7.5px] uppercase tracking-[0.14em] text-lav">
                        default
                      </span>
                    )}
                    {!item.published && (
                      <span className="rounded-full border border-white/12 px-2 py-0.5 text-[7.5px] uppercase tracking-[0.14em] text-label">
                        draft
                      </span>
                    )}
                  </div>
                  <p className="mt-1 truncate text-[9px] text-label">
                    AniList {item.sourceId || '—'} · {item.filename} · {bytesLabel(item.bytes)} · {timeAgo(new Date(item.createdAt).getTime())}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 sm:justify-end">
                  <AdminButton size="sm" variant="ghost" onClick={() => setPreviewId(item.id)}>
                    Preview
                  </AdminButton>
                  {!item.isDefault && (
                    <AdminButton size="sm" variant="outline" onClick={() => void patch(item, { isDefault: true })}>
                      Set default
                    </AdminButton>
                  )}
                  <AdminButton
                    size="sm"
                    variant="outline"
                    onClick={() => void patch(item, { published: !item.published })}
                  >
                    {item.published ? 'Unpublish' : 'Publish'}
                  </AdminButton>
                  <AdminButton size="sm" variant="ghost" onClick={() => stageReplacement(item)}>
                    Replace
                  </AdminButton>
                  <AdminButton size="sm" variant="danger" onClick={() => void remove(item)}>
                    Remove
                  </AdminButton>
                </div>
              </div>
            ))}
          </div>
        )}
      </AdminCard>
    </div>
  )
}

function cnDrop(dragging: boolean) {
  return (
    'mt-3 flex cursor-pointer flex-col items-center justify-center rounded-[6px] border border-dashed px-5 py-8 text-center transition ' +
    (dragging ? 'border-lav/60 bg-lav/[0.06]' : 'border-white/15 hover:border-lav/40 hover:bg-white/[0.02]')
  )
}
