import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
export const DATA_DIR = path.join(here, 'data')
export const STORAGE_DIR = process.env.MEDIA_STORAGE_DIR
  ? path.resolve(process.env.MEDIA_STORAGE_DIR)
  : path.join(DATA_DIR, 'media')

const CONTENT_FILE = path.join(DATA_DIR, 'content.json')
const AUDIT_FILE = path.join(DATA_DIR, 'audit.jsonl')
const PLAYBACK_FILE = path.join(DATA_DIR, 'playback.jsonl')

fs.mkdirSync(DATA_DIR, { recursive: true })
fs.mkdirSync(STORAGE_DIR, { recursive: true })

// Older builds stored uploads outside server/data. Move them once so a single
// persistent volume covers SQLite, catalogue data and uploaded media.
const LEGACY_STORAGE = path.join(here, 'storage')
const MIGRATION_MARKER = path.join(STORAGE_DIR, '.legacy-storage-migrated')
try {
  if (fs.existsSync(LEGACY_STORAGE) && !fs.existsSync(MIGRATION_MARKER)) {
    fs.cpSync(LEGACY_STORAGE, STORAGE_DIR, { recursive: true, force: false })
    fs.writeFileSync(MIGRATION_MARKER, new Date().toISOString())
  }
} catch (error) {
  console.warn(`[aniora] could not migrate legacy media storage: ${error.message}`)
}

export const newId = (prefix) => `${prefix}_${crypto.randomBytes(8).toString('hex')}`

export const nowIso = () => new Date().toISOString()

export const slugify = (value) =>
  String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || newId('title')

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return fallback
  }
}

/** Atomic-ish write: temp file then rename, so a crash cannot leave half a catalogue. */
function writeJson(file, value) {
  const temp = `${file}.${crypto.randomBytes(4).toString('hex')}.tmp`
  fs.writeFileSync(temp, JSON.stringify(value, null, 2))
  fs.renameSync(temp, file)
}

let content = null

const SNAPSHOT = path.join(here, '..', 'src', 'data', 'snapshot.json')

function snapshotTitles() {
  try {
    const raw = readJson(SNAPSHOT, null)
    if (!raw) return []
    const seen = new Set()
    return Object.values(raw)
      .flat()
      .filter((item) => {
        if (!item || !item.id || seen.has(item.id)) return false
        seen.add(item.id)
        return Boolean(item.coverImage?.extraLarge)
      })
  } catch {
    return []
  }
}

function seasonWithEpisodes(number, total) {
  const episodes = Array.from({ length: Math.min(total || 12, 8) }, (_, index) => ({
    id: newId('ep'),
    number: index + 1,
    title: `Episode ${index + 1}`,
    description: '',
    thumbnail: null,
    duration: null,
    available: false,
    published: false,
    source: null,
    subtitles: [],
    createdAt: nowIso(),
    updatedAt: nowIso(),
  }))
  return {
    id: newId('season'),
    number,
    title: number === 1 ? 'Season 1' : `Season ${number}`,
    published: false,
    episodes,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  }
}

function buildSeed() {
  const titles = snapshotTitles().slice(0, 3)
  const picked = titles.length
    ? titles
    : [
        {
          id: 16498,
          title: { english: 'Attack on Titan', romaji: 'Shingeki no Kyojin' },
          description: 'Humanity fights for survival behind enormous walls.',
          coverImage: { extraLarge: null, large: null, color: '#2a1f38' },
          bannerImage: null,
          seasonYear: 2013,
          episodes: 25,
          genres: ['Action', 'Drama', 'Fantasy'],
          studios: { nodes: [{ name: 'Wit Studio' }] },
          status: 'FINISHED',
          format: 'TV',
        },
      ]

  const anime = picked.map((item) => ({
    id: newId('anime'),
    sourceId: item.id,
    slug: slugify(item.title?.english || item.title?.romaji),
    title: item.title?.english || item.title?.romaji || 'Untitled',
    romajiTitle: item.title?.romaji || '',
    synopsis: String(item.description || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
    year: item.seasonYear ?? null,
    status: item.status || 'FINISHED',
    format: item.format || 'TV',
    genres: Array.isArray(item.genres) ? item.genres : [],
    studio: item.studios?.nodes?.[0]?.name || '',
    poster: item.coverImage?.extraLarge || null,
    banner: item.bannerImage || null,
    trailerUrl: null,
    published: false,
    archived: false,
    demo: false,
    license: {
      status: 'unlicensed',
      holder: '',
      territory: '',
      expiresAt: null,
      notes: 'Reference record seeded from the public AniList catalogue. Not licensed for distribution.',
    },
    seasons: [seasonWithEpisodes(1, item.episodes)],
    createdAt: nowIso(),
    updatedAt: nowIso(),
  }))

  // A public test pattern so the player can be exercised end to end without
  // pretending any anime is licensed. This is not anime and is labelled as such.
  anime.push({
    id: newId('anime'),
    sourceId: null,
    slug: 'aniora-test-pattern',
    title: 'ANIORA Test Pattern',
    romajiTitle: 'Technical preview stream',
    synopsis:
      'A public HLS test stream used to verify the player, subtitle tracks and playback telemetry. This is not anime and holds no anime rights.',
    year: new Date().getFullYear(),
    status: 'FINISHED',
    format: 'SPECIAL',
    genres: ['Test'],
    studio: 'ANIORA Engineering',
    poster: null,
    banner: null,
    trailerUrl: null,
    published: true,
    archived: false,
    demo: true,
    license: {
      status: 'demo',
      holder: 'Public test stream (Mux demo)',
      territory: 'Worldwide test use',
      expiresAt: null,
      notes: 'Publicly supplied demo stream for engineering checks. Replace with licensed content before launch.',
    },
    seasons: [
      {
        id: newId('season'),
        number: 1,
        title: 'Player checks',
        published: true,
        createdAt: nowIso(),
        updatedAt: nowIso(),
        episodes: [
          {
            id: newId('ep'),
            number: 1,
            title: 'Test pattern — player and subtitles',
            description:
              'Exercises HLS playback, subtitle selection, resume position and the playback telemetry endpoint.',
            thumbnail: null,
            duration: null,
            available: true,
            published: true,
            source: {
              type: 'hls',
              url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
              provider: 'external-demo',
            },
            subtitles: [],
            createdAt: nowIso(),
            updatedAt: nowIso(),
          },
        ],
      },
    ],
    createdAt: nowIso(),
    updatedAt: nowIso(),
  })

  return { version: 1, anime, assets: [], createdAt: nowIso() }
}

export function getContent() {
  if (content) return content
  const stored = readJson(CONTENT_FILE, null)
  if (stored && Array.isArray(stored.anime)) {
    content = stored
  } else {
    content = buildSeed()
    writeJson(CONTENT_FILE, content)
  }
  return content
}

export function saveContent() {
  if (!content) return
  writeJson(CONTENT_FILE, content)
}

export function findAnime(id) {
  return getContent().anime.find((item) => item.id === id && !item.archived) || null
}

export function findSeason(seasonId) {
  for (const anime of getContent().anime) {
    const season = anime.seasons?.find((item) => item.id === seasonId)
    if (season) return { anime, season }
  }
  return null
}

export function findEpisode(episodeId) {
  for (const anime of getContent().anime) {
    for (const season of anime.seasons || []) {
      const episode = season.episodes?.find((item) => item.id === episodeId)
      if (episode) return { anime, season, episode }
    }
  }
  return null
}

export function addAudit(actor, action, target, detail = '') {
  const record = {
    id: newId('audit'),
    at: nowIso(),
    actor: actor || 'unknown',
    action,
    target,
    detail,
  }
  try {
    fs.appendFileSync(AUDIT_FILE, `${JSON.stringify(record)}\n`)
  } catch {
    /* audit failures must not break content writes */
  }
  return record
}

export function readAudit(limit = 100) {
  try {
    const lines = fs.readFileSync(AUDIT_FILE, 'utf8').trim().split('\n').filter(Boolean)
    return lines
      .slice(-limit)
      .map((line) => {
        try {
          return JSON.parse(line)
        } catch {
          return null
        }
      })
      .filter(Boolean)
      .reverse()
  } catch {
    return []
  }
}

export function addPlayback(event) {
  try {
    fs.appendFileSync(PLAYBACK_FILE, `${JSON.stringify(event)}\n`)
  } catch {
    /* telemetry is best-effort */
  }
}

export function readPlayback() {
  try {
    return fs
      .readFileSync(PLAYBACK_FILE, 'utf8')
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        try {
          return JSON.parse(line)
        } catch {
          return null
        }
      })
      .filter(Boolean)
  } catch {
    return []
  }
}

export function listAssets(kind) {
  const assets = getContent().assets || []
  return kind ? assets.filter((asset) => asset.kind === kind) : assets
}

export function addAsset(asset) {
  const store = getContent()
  store.assets = store.assets || []
  store.assets.unshift(asset)
  saveContent()
  return asset
}

export function removeAsset(id) {
  const store = getContent()
  const asset = (store.assets || []).find((item) => item.id === id)
  if (!asset) return null
  store.assets = store.assets.filter((item) => item.id !== id)
  return asset
}

const startOfDay = (date) => {
  const copy = new Date(date)
  copy.setHours(0, 0, 0, 0)
  return copy
}

const dayKey = (date) => startOfDay(date).toISOString().slice(0, 10)

export function overview() {
  const store = getContent()
  const anime = store.anime.filter((item) => !item.archived)
  const seasons = anime.reduce((sum, item) => sum + (item.seasons?.length || 0), 0)
  const episodes = anime.reduce(
    (sum, item) => sum + (item.seasons || []).reduce((n, season) => n + (season.episodes?.length || 0), 0),
    0,
  )
  const assets = store.assets || []
  const videoAssets = assets.filter((asset) => asset.kind === 'episode-video' || asset.kind === 'trailer')
  const published = anime.filter((item) => item.published).length
  const pending = assets.filter((asset) =>
    ['queued', 'processing', 'awaiting_provider'].includes(asset.processing?.status),
  ).length
  const failed = assets.filter((asset) => asset.processing?.status === 'failed').length

  const weeks = []
  const today = startOfDay(new Date())
  for (let i = 7; i >= 0; i -= 1) {
    const end = new Date(today)
    end.setDate(end.getDate() - i * 7)
    const start = new Date(end)
    start.setDate(start.getDate() - 7)
    const count = anime.filter((item) => {
      const created = new Date(item.createdAt)
      return created > start && created <= end
    }).length
    weeks.push({
      label: `${start.getMonth() + 1}/${start.getDate()}`,
      added: count,
      total: anime.filter((item) => new Date(item.createdAt) <= end).length,
    })
  }

  const days = []
  for (let i = 13; i >= 0; i -= 1) {
    const date = new Date(today)
    date.setDate(date.getDate() - i)
    const key = dayKey(date)
    days.push({
      label: `${date.getMonth() + 1}/${date.getDate()}`,
      uploads: assets.filter((asset) => dayKey(new Date(asset.createdAt)) === key).length,
    })
  }

  const playback = readPlayback()
  const playbackDays = []
  for (let i = 13; i >= 0; i -= 1) {
    const date = new Date(today)
    date.setDate(date.getDate() - i)
    const key = dayKey(date)
    const events = playback.filter((event) => dayKey(new Date(event.at)) === key)
    playbackDays.push({
      label: `${date.getMonth() + 1}/${date.getDate()}`,
      seconds: Math.round(events.reduce((sum, event) => sum + (event.delta || 0), 0)),
      views: events.length,
    })
  }

  const byTitle = new Map()
  playback.forEach((event) => {
    const found = findEpisode(event.episodeId)
    const title = found?.anime.title || 'Unknown'
    const current = byTitle.get(title) || { title, seconds: 0, events: 0 }
    current.seconds += event.delta || 0
    current.events += 1
    byTitle.set(title, current)
  })

  const uniqueSessions = new Set(playback.map((event) => event.sessionId).filter(Boolean)).size

  return {
    totals: {
      titles: anime.length,
      seasons,
      episodes,
      videoAssets: videoAssets.length,
      published,
      draft: anime.length - published,
      pendingUploads: pending,
      failedJobs: failed,
      registeredUsers: 0,
      uniqueSessions,
      totalAssets: assets.length,
    },
    growth: weeks,
    uploads: days,
    playback: playbackDays,
    popular: [...byTitle.values()].sort((a, b) => b.seconds - a.seconds).slice(0, 5),
    recent: readAudit(12),
    usersNote: 'Registered accounts from the SQLite users table. Owner and operator accounts are excluded.',
    storage: assets.reduce((acc, asset) => {
      acc[asset.provider] = (acc[asset.provider] || 0) + 1
      return acc
    }, {}),
  }
}
