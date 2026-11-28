import { db, newId, nowIso } from './db.mjs'
import { getContent, saveContent } from './store.mjs'
import { signedPath } from './media.mjs'

/**
 * Owner media library metadata. Files stay in the configured storage provider;
 * SQLite holds the editorial metadata, rights record and publication state.
 */

export const MEDIA_CATEGORIES = new Set(['homepage', 'trailer', 'episode', 'other'])
export const HOMEPAGE_SLOTS = new Set(['', 'default', 'seasonal', 'event', 'featured'])
export const LICENSE_TYPES = new Set([
  '',
  'owned',
  'licensed',
  'promotional',
  'public-domain',
  'creative-commons',
  'other',
])
export const DISTRIBUTION_PERMISSIONS = new Set(['', 'authorized', 'territory-restricted', 'not-authorized'])

const VIDEO_KINDS = new Set(['hero-video', 'trailer', 'episode-video'])

const text = (value, max = 500) => (typeof value === 'string' ? value.trim().slice(0, max) : '')
const numberOrNull = (value, min = 0, max = 99999) => {
  if (value === '' || value == null) return null
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return null
  return Math.max(min, Math.min(max, Math.round(parsed)))
}

const parseIds = (value) => {
  try {
    const parsed = JSON.parse(value || '[]')
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string') : []
  } catch {
    return []
  }
}

export function categoryForKind(kind) {
  if (kind === 'hero-image' || kind === 'hero-video') return 'homepage'
  if (kind === 'trailer') return 'trailer'
  if (kind === 'episode-video') return 'episode'
  return 'other'
}

export function rowFromMedia(row) {
  if (!row) return null
  return {
    id: row.id,
    assetId: row.asset_id,
    category: row.category,
    title: row.title,
    description: row.description,
    animeId: row.anime_id,
    animeSourceId: row.anime_source_id,
    seasonNumber: row.season_number,
    episodeNumber: row.episode_number,
    language: row.language,
    collection: row.collection,
    thumbnailAssetId: row.thumbnail_asset_id,
    subtitleAssetIds: parseIds(row.subtitle_asset_ids),
    status: row.status,
    licenseOwner: row.license_owner,
    licenseType: row.license_type,
    distributionPermission: row.distribution_permission,
    licenseExpiry: row.license_expiry,
    sourceAttribution: row.source_attribution,
    usageRestrictions: row.usage_restrictions,
    homepageSlot: row.homepage_slot || '',
    homepageFeatured: Boolean(row.homepage_featured),
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function findMediaById(id) {
  return rowFromMedia(db.prepare('SELECT * FROM official_media WHERE id = ?').get(String(id || '')))
}

export function findMediaByAssetId(assetId) {
  return rowFromMedia(db.prepare('SELECT * FROM official_media WHERE asset_id = ?').get(String(assetId || '')))
}

export function normalizeMetadata(input, existing = {}) {
  const source = input && typeof input === 'object' ? input : {}
  const pick = (key, fallback) => (source[key] !== undefined ? source[key] : fallback)
  const category = MEDIA_CATEGORIES.has(source.category) ? source.category : existing.category || 'other'
  const status = source.status === 'published' || source.status === 'draft' ? source.status : existing.status || 'draft'
  const licenseType = LICENSE_TYPES.has(source.licenseType)
    ? source.licenseType
    : existing.licenseType || ''
  const distributionPermission = DISTRIBUTION_PERMISSIONS.has(source.distributionPermission)
    ? source.distributionPermission
    : existing.distributionPermission || ''
  const homepageSlot = HOMEPAGE_SLOTS.has(source.homepageSlot)
    ? source.homepageSlot
    : existing.homepageSlot || ''
  return {
    category,
    title: text(pick('title', existing.title || ''), 160),
    description: text(pick('description', existing.description || ''), 2000),
    animeId: text(pick('animeId', existing.animeId || ''), 80) || null,
    animeSourceId: text(pick('animeSourceId', existing.animeSourceId || ''), 30) || null,
    seasonNumber: numberOrNull(pick('seasonNumber', existing.seasonNumber)),
    episodeNumber: numberOrNull(pick('episodeNumber', existing.episodeNumber)),
    language: text(pick('language', existing.language || ''), 16),
    collection: text(pick('collection', existing.collection || ''), 80),
    thumbnailAssetId: text(pick('thumbnailAssetId', existing.thumbnailAssetId || ''), 80) || null,
    subtitleAssetIds: Array.isArray(pick('subtitleAssetIds', existing.subtitleAssetIds || []))
      ? pick('subtitleAssetIds', existing.subtitleAssetIds || [])
          .map((id) => text(id, 80))
          .filter(Boolean)
          .slice(0, 12)
      : existing.subtitleAssetIds || [],
    status,
    licenseOwner: text(pick('licenseOwner', existing.licenseOwner || ''), 160),
    licenseType,
    distributionPermission,
    licenseExpiry: text(pick('licenseExpiry', existing.licenseExpiry || ''), 40) || null,
    sourceAttribution: text(pick('sourceAttribution', existing.sourceAttribution || ''), 300),
    usageRestrictions: text(pick('usageRestrictions', existing.usageRestrictions || ''), 500),
    homepageSlot,
    homepageFeatured: Boolean(pick('homepageFeatured', existing.homepageFeatured || false)),
  }
}

export function publicationError(media) {
  if (!media || media.status !== 'published') return null
  if (!media.licenseOwner) return 'Record the rights holder before publishing.'
  if (!media.licenseType) return 'Choose a licence type before publishing.'
  if (!['authorized', 'territory-restricted'].includes(media.distributionPermission)) {
    return 'Publication requires confirmed distribution permission.'
  }
  if (media.licenseExpiry) {
    const expiry = Date.parse(media.licenseExpiry)
    if (Number.isFinite(expiry) && expiry < Date.now()) {
      return 'The recorded licence has expired. Update the expiry date before publishing.'
    }
  }
  if (media.category === 'homepage' && !media.animeSourceId) {
    return 'A homepage background must be associated with an anime and its AniList id.'
  }
  return null
}

export function assetForMedia(media) {
  if (!media) return null
  return (getContent().assets || []).find((asset) => asset.id === media.assetId) || null
}

function publicAssetUrl(asset) {
  if (!asset) return null
  if (asset.provider === 'local') {
    if (asset.kind === 'hero-image' || asset.kind === 'hero-video') return `/media/hero/${asset.id}`
    if (['poster', 'banner', 'character', 'thumbnail'].includes(asset.kind)) return `/media/files/${asset.id}`
    return signedPath(asset.id, 900)
  }
  return asset.url || null
}

function animeTitle(animeId, sourceId) {
  const content = getContent()
  const byId = animeId ? content.anime.find((item) => item.id === animeId) : null
  const bySource = !byId && sourceId
    ? content.anime.find((item) => String(item.sourceId) === String(sourceId))
    : null
  return (byId || bySource)?.title || null
}

function viewForMedia(media) {
  const asset = assetForMedia(media)
  const thumbnail = media.thumbnailAssetId
    ? (getContent().assets || []).find((item) => item.id === media.thumbnailAssetId)
    : null
  return {
    ...media,
    animeTitle: animeTitle(media.animeId, media.animeSourceId),
    filename: asset?.filename || null,
    kind: asset?.kind || null,
    mime: asset?.mime || null,
    bytes: asset?.bytes || 0,
    provider: asset?.provider || null,
    previewUrl: publicAssetUrl(asset),
    thumbnailUrl: thumbnail ? publicAssetUrl(thumbnail) : null,
    processing: asset?.processing || null,
    assetExists: Boolean(asset),
  }
}

export function getMediaView(id) {
  const media = findMediaById(id)
  return media ? viewForMedia(media) : null
}

export function listMedia({ q = '', category = '', status = '', collection = '', sort = 'updated' } = {}) {
  let rows = db.prepare('SELECT * FROM official_media').all().map(rowFromMedia)
  const query = String(q).trim().toLowerCase()
  if (query) {
    rows = rows.filter((media) => {
      const asset = assetForMedia(media)
      return [media.title, media.description, media.collection, asset?.filename, media.animeSourceId]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query))
    })
  }
  if (MEDIA_CATEGORIES.has(category)) rows = rows.filter((media) => media.category === category)
  if (['draft', 'published', 'archived'].includes(status)) rows = rows.filter((media) => media.status === status)
  if (collection) rows = rows.filter((media) => media.collection === collection)
  const views = rows.map(viewForMedia)
  const sorters = {
    updated: (a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)),
    title: (a, b) => a.title.localeCompare(b.title),
    size: (a, b) => (b.bytes || 0) - (a.bytes || 0),
    category: (a, b) => a.category.localeCompare(b.category) || String(b.updatedAt).localeCompare(String(a.updatedAt)),
  }
  return views.sort(sorters[sort] || sorters.updated)
}

export function mediaStats() {
  const views = listMedia()
  const videos = views.filter((media) => VIDEO_KINDS.has(media.kind))
  const backgrounds = views.filter((media) => media.category === 'homepage')
  const trailers = views.filter((media) => media.category === 'trailer')
  const episodes = views.filter((media) => media.category === 'episode')
  const licensedEpisodes = episodes.filter(
    (media) =>
      media.licenseOwner &&
      ['authorized', 'territory-restricted'].includes(media.distributionPermission),
  )
  const providers = {}
  let bytes = 0
  for (const media of views) {
    bytes += media.bytes || 0
    if (media.provider) providers[media.provider] = (providers[media.provider] || 0) + (media.bytes || 0)
  }
  return {
    total: views.length,
    videos: videos.length,
    backgrounds: backgrounds.length,
    trailers: trailers.length,
    episodes: episodes.length,
    licensedEpisodes: licensedEpisodes.length,
    published: views.filter((media) => media.status === 'published').length,
    draft: views.filter((media) => media.status === 'draft').length,
    archived: views.filter((media) => media.status === 'archived').length,
    processing: views.filter((media) =>
      ['queued', 'processing'].includes(media.processing?.status),
    ).length,
    failed: views.filter((media) => media.processing?.status === 'failed').length,
    storageBytes: bytes,
    storageByProvider: providers,
  }
}

function syncAsset(media, asset) {
  if (!asset) return
  asset.label = media.title || asset.label
  asset.animeId = media.animeId || asset.animeId || null
  asset.animeSourceId = media.animeSourceId || asset.animeSourceId || null
  asset.collection = media.collection || null
  if (asset.kind === 'hero-image' || asset.kind === 'hero-video') {
    const published = media.status === 'published'
    asset.heroPublished = published
    if (!published) {
      asset.heroDefault = false
    } else if (media.homepageSlot === 'default') {
      asset.heroDefault = true
      for (const other of getContent().assets || []) {
        if (
          other.id !== asset.id &&
          (other.kind === 'hero-image' || other.kind === 'hero-video') &&
          String(other.animeSourceId || '') === String(media.animeSourceId || '')
        ) {
          other.heroDefault = false
        }
      }
    } else {
      asset.heroDefault = false
    }
  }
}

export function saveMedia(media, actor = '') {
  const existing = findMediaById(media.id)
  const at = nowIso()
  if (existing) {
    db.prepare(
      `UPDATE official_media SET
        asset_id = ?, category = ?, title = ?, description = ?, anime_id = ?, anime_source_id = ?,
        season_number = ?, episode_number = ?, language = ?, collection = ?,
        thumbnail_asset_id = ?, subtitle_asset_ids = ?, status = ?, license_owner = ?,
        license_type = ?, distribution_permission = ?, license_expiry = ?,
        source_attribution = ?, usage_restrictions = ?, homepage_slot = ?,
        homepage_featured = ?, updated_at = ?
       WHERE id = ?`,
    ).run(
      media.assetId,
      media.category,
      media.title,
      media.description,
      media.animeId,
      media.animeSourceId,
      media.seasonNumber,
      media.episodeNumber,
      media.language,
      media.collection,
      media.thumbnailAssetId,
      JSON.stringify(media.subtitleAssetIds || []),
      media.status,
      media.licenseOwner,
      media.licenseType,
      media.distributionPermission,
      media.licenseExpiry,
      media.sourceAttribution,
      media.usageRestrictions,
      media.homepageSlot,
      media.homepageFeatured ? 1 : 0,
      at,
      media.id,
    )
  } else {
    db.prepare(
      `INSERT INTO official_media
        (id, asset_id, category, title, description, anime_id, anime_source_id,
         season_number, episode_number, language, collection, thumbnail_asset_id,
         subtitle_asset_ids, status, license_owner, license_type, distribution_permission,
         license_expiry, source_attribution, usage_restrictions, homepage_slot,
         homepage_featured, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      media.id,
      media.assetId,
      media.category,
      media.title,
      media.description,
      media.animeId,
      media.animeSourceId,
      media.seasonNumber,
      media.episodeNumber,
      media.language,
      media.collection,
      media.thumbnailAssetId,
      JSON.stringify(media.subtitleAssetIds || []),
      media.status,
      media.licenseOwner,
      media.licenseType,
      media.distributionPermission,
      media.licenseExpiry,
      media.sourceAttribution,
      media.usageRestrictions,
      media.homepageSlot,
      media.homepageFeatured ? 1 : 0,
      actor || '',
      at,
      at,
    )
  }
  const saved = findMediaById(media.id)
  const asset = assetForMedia(saved)
  syncAsset(saved, asset)
  saveContent()
  return saved
}

export function createMediaForAsset(asset, metadata, actor) {
  const existing = findMediaByAssetId(asset.id)
  if (existing) return existing
  const now = nowIso()
  const normalized = normalizeMetadata(
    {
      ...metadata,
      category: metadata?.category || categoryForKind(asset.kind),
      title:
        metadata?.title ||
        asset.label ||
        String(asset.filename || 'Untitled media').replace(/\.[^.]+$/, ''),
      animeId: metadata?.animeId ?? asset.animeId ?? null,
      animeSourceId: metadata?.animeSourceId ?? asset.animeSourceId ?? null,
      status: metadata?.status || 'draft',
    },
    {},
  )
  const media = {
    id: newId('media'),
    assetId: asset.id,
    ...normalized,
    createdBy: actor || '',
    createdAt: now,
    updatedAt: now,
  }
  return saveMedia(media, actor)
}

export function updateMedia(media, patch, actor) {
  const normalized = normalizeMetadata(patch, media)
  const error = publicationError(normalized)
  if (error) return { error }
  return { media: saveMedia({ ...media, ...normalized }, actor) }
}

export function archiveMedia(media, actor) {
  return saveMedia(
    { ...media, status: 'archived', homepageFeatured: false, homepageSlot: '', title: media.title },
    actor,
  )
}

export function deleteMediaRecord(media) {
  db.prepare('DELETE FROM official_media WHERE id = ?').run(media.id)
}

/** Ensure older hero assets appear in the owner dashboard instead of vanishing. */
export function ensureMediaForAsset(asset, actor = 'legacy') {
  if (!asset) return null
  const existing = findMediaByAssetId(asset.id)
  if (existing) return existing
  if (!['hero-image', 'hero-video', 'trailer', 'episode-video'].includes(asset.kind)) return null
  return createMediaForAsset(
    asset,
    {
      category: categoryForKind(asset.kind),
      title: asset.label || asset.filename,
      animeId: asset.animeId,
      animeSourceId: asset.animeSourceId,
      status: asset.heroPublished ? 'published' : 'draft',
      homepageSlot: asset.heroDefault ? 'default' : '',
    },
    actor,
  )
}