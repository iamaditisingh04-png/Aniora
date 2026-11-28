import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { DATA_DIR, STORAGE_DIR } from './store.mjs'

const FILES_DIR = path.join(STORAGE_DIR, 'files')
fs.mkdirSync(FILES_DIR, { recursive: true })

/* -------------------------------------------------------------------------- */
/* Provider-independent storage layer                                         */
/* -------------------------------------------------------------------------- */

const env = (key) => process.env[key] || ''

export const PROVIDER_ENV = {
  local: [],
  r2: ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET', 'R2_PUBLIC_BASE_URL'],
  stream: ['CLOUDFLARE_STREAM_ACCOUNT_ID', 'CLOUDFLARE_STREAM_API_TOKEN'],
  supabase: ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_BUCKET'],
}

const missingFor = (provider) => PROVIDER_ENV[provider].filter((key) => !env(key))

class ProviderNotConfigured extends Error {
  constructor(provider) {
    super(`Storage provider "${provider}" is not configured. Missing: ${missingFor(provider).join(', ') || 'credentials'}`)
    this.code = 'PROVIDER_NOT_CONFIGURED'
    this.missing = missingFor(provider)
  }
}

/**
 * Local disk provider — the development default. Files never leave this machine
 * and are only reachable through signed URLs.
 */
const localProvider = {
  name: 'local',
  configured: () => true,
  available: true,
  async put({ assetId, extension, buffer }) {
    const key = `${assetId}.${extension}`
    await fs.promises.writeFile(path.join(FILES_DIR, key), buffer)
    return { key, url: `/media/signed/${assetId}` }
  },
  async remove(key) {
    try {
      await fs.promises.unlink(path.join(FILES_DIR, key))
    } catch {
      /* already gone */
    }
  },
  filePath(key) {
    return path.join(FILES_DIR, path.basename(key))
  },
}

/**
 * Remote providers share one interface. They are intentionally inert until
 * credentials exist — uploads fail loudly rather than pretending to succeed.
 */
function remoteProvider(name) {
  return {
    name,
    // Adapters are defined so a provider can be added without changing the
    // upload API. They must not claim to be live before their SDK/HTTP calls
    // are implemented and tested.
    available: false,
    configured: () => missingFor(name).length === 0,
    async put() {
      throw new ProviderNotConfigured(name)
    },
    async remove() {
      throw new ProviderNotConfigured(name)
    },
  }
}

const PROVIDERS = {
  local: localProvider,
  r2: remoteProvider('r2'),
  stream: remoteProvider('stream'),
  supabase: remoteProvider('supabase'),
}

export function activeProviderName() {
  const requested = env('MEDIA_PROVIDER') || 'local'
  const provider = PROVIDERS[requested]
  if (!provider || !provider.available || !provider.configured()) return 'local'
  return requested
}

export function storageStatus() {
  const active = activeProviderName()
  const requested = env('MEDIA_PROVIDER') || 'local'
  return {
    active,
    requested,
    providers: Object.entries(PROVIDERS).map(([name, provider]) => ({
      name,
      configured: provider.available && provider.configured(),
      available: provider.available,
      credentialsPresent: missingFor(name).length === 0,
      missing: missingFor(name),
      note:
        name === 'local'
          ? 'Disk storage under the persistent volume. Suitable for production only when the volume is durable and backed up.'
          : name === 'stream'
            ? 'Adapter interface only in this build. Cloudflare Stream ingest/transcoding cannot be enabled until the adapter is implemented.'
            : name === 'r2'
              ? 'Adapter interface only in this build. R2 credentials can be prepared, but uploads remain on local disk.'
              : 'Adapter interface only in this build. Supabase Storage uploads remain disabled.',
    })),
    processing: {
      configured: Boolean(env('VIDEO_PROCESSOR_URL')),
      provider: env('VIDEO_PROCESSOR_URL') ? 'external' : null,
      missing: ['VIDEO_PROCESSOR_URL', 'VIDEO_PROCESSOR_TOKEN'].filter((key) => !env(key)),
      note: env('VIDEO_PROCESSOR_URL')
        ? 'A processor endpoint is configured; jobs are dispatched to it.'
        : 'No transcoding provider is configured. Uploads are stored but never get adaptive bitrate, HLS renditions or generated thumbnails.',
    },
    limits: LIMITS,
    acceptedKinds: Object.keys(KIND_RULES),
  }
}

/* -------------------------------------------------------------------------- */
/* Validation                                                                 */
/* -------------------------------------------------------------------------- */

const MB = 1024 * 1024

const limitFromEnv = (key, fallbackMb) => {
  const value = Number(env(key))
  return Number.isFinite(value) && value > 0 && value <= 2048 ? Math.round(value * MB) : fallbackMb * MB
}

export const LIMITS = {
  image: limitFromEnv('MEDIA_MAX_IMAGE_MB', 8),
  video: limitFromEnv('MEDIA_MAX_VIDEO_MB', 250),
  subtitle: limitFromEnv('MEDIA_MAX_SUBTITLE_MB', 1),
}

const KIND_RULES = {
  poster: { category: 'image', extensions: ['jpg', 'jpeg', 'png', 'webp'] },
  banner: { category: 'image', extensions: ['jpg', 'jpeg', 'png', 'webp'] },
  character: { category: 'image', extensions: ['jpg', 'jpeg', 'png', 'webp'] },
  thumbnail: { category: 'image', extensions: ['jpg', 'jpeg', 'png', 'webp'] },
  'hero-image': { category: 'image', extensions: ['jpg', 'jpeg', 'png', 'webp'] },
  trailer: { category: 'video', extensions: ['mp4', 'webm'] },
  'hero-video': { category: 'video', extensions: ['mp4', 'webm'] },
  'episode-video': { category: 'video', extensions: ['mp4', 'webm'] },
  subtitle: { category: 'subtitle', extensions: ['vtt', 'srt'] },
}

export function describeRules() {
  return Object.entries(KIND_RULES).map(([kind, rule]) => ({
    kind,
    category: rule.category,
    maxBytes: LIMITS[rule.category],
    extensions: rule.extensions,
  }))
}

function detect(buffer) {
  if (!buffer || buffer.length < 12) return null
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg'
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'png'
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'webp'
  if (buffer.toString('ascii', 4, 8) === 'ftyp') return 'mp4'
  if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) return 'webm'
  const head = buffer.toString('utf8', 0, Math.min(buffer.length, 512))
  if (/^WEBVTT/.test(head.trimStart())) return 'vtt'
  if (/\d+\s*\r?\n\s*\d{2}:\d{2}:\d{2}[,.]\d{3}\s*-->/m.test(head)) return 'srt'
  return null
}

/** Validate what actually arrived, not the filename the browser claimed. */
export function validateUpload({ kind, filename, contentType, buffer }) {
  const rule = KIND_RULES[kind]
  if (!rule) return { ok: false, error: `Unknown asset kind "${kind}".` }

  const extension = String(filename || '')
    .toLowerCase()
    .split('.')
    .pop()
  if (!rule.extensions.includes(extension)) {
    return { ok: false, error: `${kind} accepts only: ${rule.extensions.join(', ')}.` }
  }
  if (buffer.length === 0) return { ok: false, error: 'The uploaded file is empty.' }
  if (buffer.length > LIMITS[rule.category]) {
    return {
      ok: false,
      error: `${rule.category} files are limited to ${Math.round(LIMITS[rule.category] / MB)} MB.`,
    }
  }

  const detected = detect(buffer)
  const allowed = {
    image: ['jpg', 'png', 'webp'],
    video: ['mp4', 'webm'],
    subtitle: ['vtt', 'srt'],
  }[rule.category]

  if (!detected || !allowed.includes(detected)) {
    return {
      ok: false,
      error: `File content does not look like a valid ${rule.category} file (detected: ${detected || 'unknown'}).`,
    }
  }
  if (contentType && rule.category === 'image' && !contentType.startsWith('image/')) {
    return { ok: false, error: 'Content-Type does not match an image upload.' }
  }

  let subtitleText = null
  if (rule.category === 'subtitle') {
    subtitleText = buffer.toString('utf8').replace(/\r\n/g, '\n')
    if (detected === 'srt') subtitleText = srtToVtt(subtitleText)
    if (!/^WEBVTT/.test(subtitleText)) subtitleText = `WEBVTT\n\n${subtitleText}`
  }

  return { ok: true, extension: detected === 'jpeg' ? 'jpg' : detected, subtitleText }
}

export function srtToVtt(input) {
  return `WEBVTT\n\n${String(input)
    .replace(/\r\n/g, '\n')
    .replace(/^\uFEFF/, '')
    .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2')
    .split('\n')
    .filter((line) => !/^\d+$/.test(line.trim()))
    .join('\n')
    .trim()}\n`
}

/* -------------------------------------------------------------------------- */
/* Signed URLs                                                               */
/* -------------------------------------------------------------------------- */

const SECRET_FILE = path.join(DATA_DIR, 'media-secret.key')

function secret() {
  try {
    return fs.readFileSync(SECRET_FILE, 'utf8').trim()
  } catch {
    const value = crypto.randomBytes(32).toString('hex')
    fs.writeFileSync(SECRET_FILE, value, { mode: 0o600 })
    return value
  }
}

const sign = (payload) => crypto.createHmac('sha256', secret()).update(payload).digest('base64url')

export function signedPath(assetId, ttlSeconds = 300) {
  const expires = Date.now() + ttlSeconds * 1000
  const token = `${assetId}.${expires}.${sign(`${assetId}.${expires}`)}`
  return `/media/signed/${token}`
}

export function verifySignedToken(token) {
  const parts = String(token || '').split('.')
  if (parts.length !== 3) return null
  const [assetId, expiresRaw, signature] = parts
  const expires = Number(expiresRaw)
  if (!Number.isFinite(expires) || expires < Date.now()) return { error: 'expired' }
  const expected = sign(`${assetId}.${expires}`)
  const a = Buffer.from(signature)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { error: 'invalid' }
  return { assetId }
}

/* -------------------------------------------------------------------------- */
/* Upload                                                                    */
/* -------------------------------------------------------------------------- */

export async function storeUpload({ assetId, kind, buffer, validation }) {
  const provider = PROVIDERS[activeProviderName()]
  if (!provider.configured()) {
    throw new ProviderNotConfigured(provider.name)
  }
  if (validation.subtitleText != null) {
    buffer = Buffer.from(validation.subtitleText, 'utf8')
  }
  const stored = await provider.put({ assetId, extension: validation.extension, buffer, kind })
  return { ...stored, provider: provider.name, bytes: buffer.length }
}

export async function removeStored(asset) {
  const provider = PROVIDERS[asset.provider] || localProvider
  if (!provider.configured()) return false
  if (provider.name === 'local') {
    await provider.remove(asset.storageKey)
    return true
  }
  try {
    await provider.remove(asset.storageKey)
    return true
  } catch {
    return false
  }
}

export function localFilePath(storageKey) {
  return localProvider.filePath(storageKey)
}

/* -------------------------------------------------------------------------- */
/* Video processing workflow                                                 */
/* -------------------------------------------------------------------------- */

/**
 * Records what genuinely happened to a video. Without a transcoding provider
 * the file is stored progressively and marked as such — never as HLS-ready.
 */
export async function initProcessing(asset) {
  const processor = env('VIDEO_PROCESSOR_URL')
  if (!processor) {
    asset.processing = {
      status: 'stored',
      hls: false,
      thumbnails: false,
      metadata: false,
      message:
        'Stored on the local disk as a progressive file. Adaptive bitrate, HLS renditions and generated thumbnails require a configured transcoding provider.',
    }
    return asset
  }

  asset.processing = { status: 'queued', hls: false, thumbnails: false, metadata: false }
  try {
    const response = await fetch(`${processor.replace(/\/$/, '')}/jobs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(env('VIDEO_PROCESSOR_TOKEN') ? { Authorization: `Bearer ${env('VIDEO_PROCESSOR_TOKEN')}` } : {}),
      },
      body: JSON.stringify({
        assetId: asset.id,
        provider: asset.provider,
        storageKey: asset.storageKey,
        mime: asset.mime,
        sourceUrl: signedPath(asset.id, 3600),
      }),
    })
    if (!response.ok) throw new Error(`processor responded ${response.status}`)
    const payload = await response.json().catch(() => ({}))
    asset.processing = {
      status: 'processing',
      jobId: payload.jobId || null,
      hls: false,
      thumbnails: false,
      metadata: false,
    }
  } catch (error) {
    asset.processing = {
      status: 'failed',
      hls: false,
      thumbnails: false,
      metadata: false,
      message: `Processing provider call failed: ${error.message}`,
    }
  }
  return asset
}
