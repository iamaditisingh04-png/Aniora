import './env.mjs'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import {
  addAsset,
  addAudit,
  addPlayback,
  findAnime,
  findEpisode,
  findSeason,
  getContent,
  listAssets,
  newId,
  nowIso,
  overview,
  readAudit,
  removeAsset,
  saveContent,
  slugify,
  STORAGE_DIR,
} from './store.mjs'
import {
  activeProviderName,
  describeRules,
  initProcessing,
  localFilePath,
  removeStored,
  signedPath,
  storageStatus,
  storeUpload,
  validateUpload,
  verifySignedToken,
} from './media.mjs'
import { handleCommunity } from './community.mjs'
import {
  clearCookie,
  createSession,
  destroySession,
  rateLimited,
  readCookie,
  recordFailure,
  recordSuccess,
  COOKIE_NAME,
  sessionCookie,
  sessionFor,
  verifyCredentials,
} from './auth.mjs'
import {
  bootstrap,
  consumePasswordReset,
  createPasswordReset,
  createUser,
  deleteLibraryEntry,
  findUserByEmail,
  findUserById,
  issueSession,
  libraryFor,
  mergeLibrary,
  onboardingFor,
  preferencesFor,
  publicUser,
  saveOnboarding,
  savePreferences,
  saveWatchProgress,
  updateUserProfile,
  userCount,
  userForToken,
  verifyPassword,
  destroyAllSessions,
  destroyUserSession,
  isOwnerAccount,
} from './db.mjs'
import {
  archiveMedia,
  assetForMedia,
  categoryForKind,
  createMediaForAsset,
  deleteMediaRecord,
  ensureMediaForAsset,
  findMediaById,
  findMediaByAssetId,
  getMediaView,
  listMedia,
  mediaStats,
  normalizeMetadata,
  publicationError,
  saveMedia,
  updateMedia,
} from './mediaLibrary.mjs'

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
}

const MAX_JSON = 1024 * 512
const IMAGE_KINDS = new Set(['poster', 'banner', 'character', 'thumbnail'])
const HERO_KINDS = new Set(['hero-image', 'hero-video'])

function send(res, status, payload, extra = {}) {
  const body = typeof payload === 'string' ? payload : JSON.stringify(payload)
  res.writeHead(status, { ...JSON_HEADERS, ...extra })
  res.end(body)
}

function noContent(res) {
  res.writeHead(204, { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
  res.end()
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > limit) {
        reject(Object.assign(new Error('Payload too large'), { status: 413 }))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
    req.on('aborted', () => reject(Object.assign(new Error('Upload aborted'), { status: 499 })))
  })
}

async function readJson(req) {
  const buffer = await readBody(req, MAX_JSON)
  if (!buffer.length) return {}
  try {
    return JSON.parse(buffer.toString('utf8'))
  } catch {
    throw Object.assign(new Error('Malformed JSON body'), { status: 400 })
  }
}

const clientIp = (req) => req.socket?.remoteAddress || 'unknown'

function sameOrigin(req) {
  const origin = req.headers.origin
  if (!origin) return true
  try {
    return new URL(origin).host === req.headers.host
  } catch {
    return false
  }
}

const MUTATING = new Set(['POST', 'PATCH', 'PUT', 'DELETE'])

function cleanString(value, max = 2000) {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function cleanArray(value, max = 20) {
  return Array.isArray(value)
    ? value.map((entry) => cleanString(entry, 80)).filter(Boolean).slice(0, max)
    : []
}

function parseYear(value) {
  const year = Number(value)
  if (!Number.isFinite(year)) return null
  if (year < 1900 || year > new Date().getFullYear() + 10) return null
  return Math.round(year)
}

const ANIME_STATUSES = new Set(['RELEASING', 'FINISHED', 'NOT_YET_RELEASED', 'CANCELLED', 'HIATUS'])
const FORMATS = new Set(['TV', 'MOVIE', 'OVA', 'ONA', 'SPECIAL', 'MUSIC'])
const LICENSE_STATUSES = new Set(['unlicensed', 'cleared', 'owned', 'demo', 'expired'])

function parseSourceId(value) {
  if (value == null || value === '') return null
  const parsed = Number(value)
  if (!Number.isSafeInteger(parsed) || parsed <= 0) return null
  return parsed
}

/**
 * Partial-safe normaliser. Admin list actions send only the field they change
 * (for example `{ published: true }`), so absent fields MUST keep the stored
 * value instead of being reset to empty.
 */
function normalizeAnime(input, existing = {}) {
  const has = (key) => Object.prototype.hasOwnProperty.call(input, key)
  const title = has('title')
    ? cleanString(input.title, 160) || existing.title || 'Untitled'
    : existing.title || 'Untitled'
  const status = ANIME_STATUSES.has(input.status) ? input.status : existing.status || 'FINISHED'
  const format = FORMATS.has(input.format) ? input.format : existing.format || 'TV'
  const licenseInput = input.license && typeof input.license === 'object' ? input.license : {}
  const previousLicense = existing.license || {}
  const keep = (next, previous) => (next != null && next !== '' ? next : previous)
  const license = {
    status: LICENSE_STATUSES.has(licenseInput.status)
      ? licenseInput.status
      : previousLicense.status || 'unlicensed',
    holder: keep(cleanString(licenseInput.holder, 160), previousLicense.holder || ''),
    territory: keep(cleanString(licenseInput.territory, 160), previousLicense.territory || ''),
    expiresAt: keep(cleanString(licenseInput.expiresAt, 40), previousLicense.expiresAt || null),
    notes: keep(cleanString(licenseInput.notes, 600), previousLicense.notes || ''),
  }
  const optionalText = (key, max) => {
    if (!has(key)) return existing[key] ?? null
    return cleanString(input[key], max) || null
  }
  return {
    sourceId: has('sourceId') ? parseSourceId(input.sourceId) : existing.sourceId ?? null,
    title,
    romajiTitle: has('romajiTitle') ? cleanString(input.romajiTitle, 160) : existing.romajiTitle || '',
    slug: has('slug')
      ? slugify(input.slug || title)
      : has('title')
        ? slugify(title)
        : existing.slug || slugify(title),
    synopsis: has('synopsis') ? cleanString(input.synopsis, 6000) : existing.synopsis || '',
    year: has('year') ? parseYear(input.year) : existing.year ?? null,
    status,
    format,
    genres: has('genres') ? cleanArray(input.genres) : existing.genres || [],
    studio: has('studio') ? cleanString(input.studio, 120) : existing.studio || '',
    poster: optionalText('poster', 1000),
    banner: optionalText('banner', 1000),
    trailerUrl: optionalText('trailerUrl', 1000),
    published: has('published') ? Boolean(input.published) : existing.published ?? false,
    license,
    updatedAt: nowIso(),
  }
}

function sourceIdTaken(sourceId, ignoreId = null) {
  if (!sourceId) return null
  return (
    getContent().anime.find(
      (item) =>
        !item.archived &&
        item.id !== ignoreId &&
        String(item.sourceId) === String(sourceId),
    ) || null
  )
}

function validateSourceIdInput(body) {
  if (body.sourceId === undefined) return null
  const raw = String(body.sourceId ?? '').trim()
  if (!raw) return null
  if (!/^\d+$/.test(raw) || Number(raw) <= 0) {
    return 'The AniList id must be a positive number.'
  }
  return null
}

/* -------------------------------------------------------------------------- */
/* Sessions                                                                  */
/* -------------------------------------------------------------------------- */

function currentSession(req) {
  const token = readCookie(req, COOKIE_NAME)
  return { token, session: sessionFor(token) }
}

function requireAdmin(req) {
  const { session } = currentSession(req)
  return session || null
}

/* -------------------------------------------------------------------------- */
/* Public watch data                                                         */
/* -------------------------------------------------------------------------- */

function publicAnime(anime) {
  return {
    id: anime.id,
    sourceId: anime.sourceId ?? null,
    slug: anime.slug,
    title: anime.title,
    romajiTitle: anime.romajiTitle,
    synopsis: anime.synopsis,
    year: anime.year,
    status: anime.status,
    format: anime.format,
    genres: anime.genres,
    studio: anime.studio,
    poster: anime.poster,
    banner: anime.banner,
    trailerUrl: anime.trailerUrl,
    demo: Boolean(anime.demo),
    licenseStatus: anime.license?.status || 'unlicensed',
    licenseHolder: anime.license?.holder || '',
    seasons: (anime.seasons || [])
      .filter((season) => season.published)
      .map((season) => ({
        id: season.id,
        number: season.number,
        title: season.title,
        episodes: (season.episodes || [])
          .filter((episode) => episode.published)
          .map((episode) => ({
            id: episode.id,
            number: episode.number,
            title: episode.title,
            description: episode.description,
            thumbnail: episode.thumbnail,
            duration: episode.duration,
            available: Boolean(episode.available),
            subtitles: (episode.subtitles || []).map((track) => ({
              id: track.id,
              label: track.label,
              language: track.language,
            })),
            playbackReady: Boolean(episode.source?.url || episode.videoAssetId),
          })),
      })),
  }
}

function playbackFor(episodeId) {
  const found = findEpisode(episodeId)
  if (!found) return { error: 'Episode not found.', status: 404 }
  const { anime, season, episode } = found
  if (!anime.published || !season.published || !episode.published) {
    return { error: 'This episode is not published.', status: 403 }
  }
  if (!['cleared', 'owned', 'demo'].includes(anime.license?.status)) {
    return { error: 'No distribution rights recorded for this title. Playback is disabled.', status: 403 }
  }
  if (!episode.available) return { error: 'This episode is not marked available.', status: 409 }
  if (episode.source?.url) {
    return {
      source: {
        type: episode.source.type || 'file',
        url: episode.source.url,
        provider: episode.source.provider || 'external',
        demo: Boolean(anime.demo),
      },
      episode,
      anime,
      season,
    }
  }
  if (episode.videoAssetId) {
    const asset = (getContent().assets || []).find((item) => item.id === episode.videoAssetId)
    if (!asset) return { error: 'The linked video asset no longer exists.', status: 409 }
    return {
      source: {
        type: 'file',
        url: signedPath(asset.id, 300),
        mime: asset.mime,
        provider: asset.provider,
        demo: Boolean(anime.demo),
      },
      episode,
      anime,
      season,
    }
  }
  return {
    error:
      'No licensed playback source is attached to this episode. We will not embed an unlicensed stream.',
    status: 409,
  }
}

/* -------------------------------------------------------------------------- */
/* Static media                                                              */
/* -------------------------------------------------------------------------- */

function contentTypeFor(asset) {
  if (asset.mime) return asset.mime
  if (asset.filename?.endsWith('.m3u8')) return 'application/vnd.apple.mpegurl'
  return 'application/octet-stream'
}

function serveFile(req, res, filePath, mime, cache = 'private, max-age=120') {
  let stat
  try {
    stat = fs.statSync(filePath)
  } catch {
    return send(res, 404, { error: 'File not found.' })
  }
  const range = req.headers.range
  const headers = {
    'Content-Type': mime,
    'Accept-Ranges': 'bytes',
    'Cache-Control': cache,
    'X-Content-Type-Options': 'nosniff',
  }
  if (range) {
    const match = /bytes=(\d*)-(\d*)/.exec(range)
    if (match) {
      const start = match[1] ? Number(match[1]) : 0
      const end = match[2] ? Number(match[2]) : stat.size - 1
      if (start <= end && start < stat.size) {
        headers['Content-Range'] = `bytes ${start}-${end}/${stat.size}`
        headers['Content-Length'] = end - start + 1
        res.writeHead(206, headers)
        fs.createReadStream(filePath, { start, end }).pipe(res)
        return
      }
    }
    headers['Content-Range'] = `bytes */${stat.size}`
    res.writeHead(416, headers)
    res.end()
    return
  }
  headers['Content-Length'] = stat.size
  res.writeHead(200, headers)
  fs.createReadStream(filePath).pipe(res)
}

function serveMedia(req, res, url) {
  if (url.pathname.startsWith('/media/hero/')) {
    const assetId = decodeURIComponent(url.pathname.slice('/media/hero/'.length))
    const asset = (getContent().assets || []).find((item) => item.id === assetId)
    if (!asset || !HERO_KINDS.has(asset.kind) || asset.provider !== 'local') {
      return send(res, 404, { error: 'Hero media not found.' })
    }
    return serveFile(req, res, localFilePath(asset.storageKey), contentTypeFor(asset), 'public, max-age=300')
  }

  if (url.pathname.startsWith('/media/files/')) {
    const assetId = decodeURIComponent(url.pathname.slice('/media/files/'.length))
    const asset = (getContent().assets || []).find((item) => item.id === assetId)
    if (!asset || !IMAGE_KINDS.has(asset.kind) || asset.provider !== 'local') {
      return send(res, 404, { error: 'Asset not found.' })
    }
    return serveFile(req, res, localFilePath(asset.storageKey), contentTypeFor(asset), 'public, max-age=3600')
  }

  if (url.pathname.startsWith('/media/signed/')) {
    const token = decodeURIComponent(url.pathname.slice('/media/signed/'.length))
    const verified = verifySignedToken(token)
    if (!verified || verified.error) {
      return send(res, 403, {
        error:
          verified?.error === 'expired'
            ? 'This signed media link expired. Reopen the episode to mint a new one.'
            : 'Invalid signed media link.',
      })
    }
    const asset = (getContent().assets || []).find((item) => item.id === verified.assetId)
    if (!asset || asset.provider !== 'local') return send(res, 404, { error: 'Asset not found.' })
    return serveFile(req, res, localFilePath(asset.storageKey), contentTypeFor(asset))
  }

  return send(res, 404, { error: 'Unknown media route.' })
}

/* -------------------------------------------------------------------------- */
/* Router                                                                    */
/* -------------------------------------------------------------------------- */

export async function handleApi(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`)
  const pathname = decodeURIComponent(url.pathname)
  const method = req.method || 'GET'

  if (pathname.startsWith('/media/')) {
    if (method !== 'GET' && method !== 'HEAD') return send(res, 405, { error: 'Method not allowed.' })
    return serveMedia(req, res, url)
  }

  if (pathname === '/sitemap.xml' || pathname === '/robots.txt') {
    const origin = (process.env.SITE_URL || `${req.headers['x-forwarded-proto'] || 'http'}://${req.headers.host || '127.0.0.1'}`).replace(/\/$/, '')
    if (pathname === '/robots.txt') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' })
      res.end(
        [
          'User-agent: *',
          'Allow: /',
          'Disallow: /admin',
          'Disallow: /login',
          'Disallow: /register',
          'Disallow: /reset',
          'Disallow: /profile',
          'Disallow: /stats',
          'Disallow: /settings',
          'Disallow: /library',
          'Disallow: /watch/',
          'Disallow: /api/',
          '',
          `Sitemap: ${origin}/sitemap.xml`,
          '',
        ].join('\n'),
      )
      return
    }
    const publicTitles = (getContent().anime || []).filter(
      (item) => item.published && item.sourceId != null && Number.isFinite(Number(item.sourceId)),
    )
    const urls = [
      { loc: `${origin}/`, priority: '1.0', freq: 'daily' },
      { loc: `${origin}/discover`, priority: '0.9', freq: 'daily' },
      { loc: `${origin}/mood`, priority: '0.7', freq: 'weekly' },
      ...publicTitles.map((item) => ({
        loc: `${origin}/anime/${item.sourceId}`,
        priority: '0.8',
        freq: 'weekly',
      })),
    ]
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map(
        (entry) =>
          `  <url><loc>${entry.loc}</loc><changefreq>${entry.freq}</changefreq><priority>${entry.priority}</priority></url>`,
      )
      .join('\n')}\n</urlset>\n`
    res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' })
    res.end(xml)
    return
  }

  if (!pathname.startsWith('/api/')) return send(res, 404, { error: 'Not found.' })

  if (MUTATING.has(method) && !sameOrigin(req)) {
    return send(res, 403, { error: 'Cross-origin request refused.' })
  }

  const ip = clientIp(req)

  try {
    /* --------------------------- user accounts ---------------------------- */
    const USER_COOKIE = 'aniora_session'
    const secure = (process.env.NODE_ENV === 'production' || req.headers['x-forwarded-proto'] === 'https') ? '; Secure' : ''
    const userCookie = (token, maxAge) =>
      `${USER_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`
    const clearUserCookie = () =>
      `${USER_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`
    const userSession = () => userForToken(readCookie(req, USER_COOKIE))

    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

    if (pathname === '/api/auth/register' && method === 'POST') {
      if (rateLimited(`register:${ip}`)) return send(res, 429, { error: 'Too many attempts. Try again shortly.' })
      const body = await readJson(req)
      const email = cleanString(body.email, 160).toLowerCase()
      const password = typeof body.password === 'string' ? body.password : ''
      const name = cleanString(body.name, 60) || email.split('@')[0]
      if (!EMAIL_RE.test(email)) return send(res, 400, { error: 'Enter a valid email address.' })
      if (password.length < 8) return send(res, 400, { error: 'Passwords need at least 8 characters.' })
      if (findUserByEmail(email)) return send(res, 409, { error: 'An account already exists for that email.' })
      const user = createUser({ email, password, name })
      const session = issueSession(user.id, ip, req.headers['user-agent'])
      recordSuccess(ip)
      return send(
        res,
        201,
        { authenticated: true, user: publicUser(user) },
        { 'Set-Cookie': userCookie(session.token, session.maxAge) },
      )
    }

    if (pathname === '/api/auth/login' && method === 'POST') {
      if (rateLimited(`login:${ip}`)) return send(res, 429, { error: 'Too many attempts. Wait five minutes.' })
      const body = await readJson(req)
      const row = findUserByEmail(cleanString(body.email, 160))
      const password = typeof body.password === 'string' ? body.password : ''
      if (!row || !row.password_hash || !verifyPassword(password, row.password_salt, row.password_hash)) {
        recordFailure(`login:${ip}`)
        return send(res, 401, { error: 'Email or password is incorrect.' })
      }
      recordSuccess(`login:${ip}`)
      const session = issueSession(row.id, ip, req.headers['user-agent'])
      return send(
        res,
        200,
        { authenticated: true, user: publicUser(row) },
        { 'Set-Cookie': userCookie(session.token, session.maxAge) },
      )
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      const token = readCookie(req, USER_COOKIE)
      if (token) destroyUserSession(token)
      return send(res, 200, { authenticated: false }, { 'Set-Cookie': clearUserCookie() })
    }

    if (pathname === '/api/auth/providers' && method === 'GET') {
      return send(res, 200, {
        google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REDIRECT_URI),
        emailPassword: true,
        passwordEmail: Boolean(process.env.RESEND_API_KEY || process.env.SMTP_URL),
      })
    }

    if (pathname === '/api/auth/session' && method === 'GET') {
      const row = userSession()
      if (!row) return send(res, 200, { authenticated: false })
      return send(res, 200, { authenticated: true, user: publicUser(row) })
    }

    if (pathname === '/api/auth/password/request' && method === 'POST') {
      const body = await readJson(req)
      const row = findUserByEmail(cleanString(body.email, 160))
      let token = null
      if (row) {
        token = createPasswordReset(row.id)
        // No mail provider is configured; the token is only logged server-side.
        console.log(`[aniora] password reset token for ${row.email}: ${token}`)
      }
      const exposed = row && process.env.ANIORA_EXPOSE_RESET_TOKEN === '1' ? token : undefined
      return send(res, 202, {
        ok: true,
        message: 'If that email has an account, a reset link has been issued.',
        ...(exposed ? { developmentToken: exposed } : {}),
      })
    }

    if (pathname === '/api/auth/password/reset' && method === 'POST') {
      const body = await readJson(req)
      const password = typeof body.password === 'string' ? body.password : ''
      if (password.length < 8) return send(res, 400, { error: 'Passwords need at least 8 characters.' })
      const user = consumePasswordReset(cleanString(body.token, 200), password)
      if (!user) return send(res, 400, { error: 'That reset link is invalid or has expired.' })
      return send(res, 200, { ok: true, message: 'Password updated. Sign in with the new one.' })
    }

    /* --------------------------- Google OAuth ----------------------------- */
    if (pathname === '/api/auth/google/start' && method === 'GET') {
      const missing = ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REDIRECT_URI'].filter(
        (key) => !process.env[key],
      )
      if (missing.length) {
        return send(res, 503, {
          error: 'Google sign-in is not configured on this deployment.',
          missing,
        })
      }
      const state = crypto.randomBytes(16).toString('base64url')
      const params = new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID,
        redirect_uri: process.env.GOOGLE_REDIRECT_URI,
        response_type: 'code',
        scope: 'openid email profile',
        state,
        prompt: 'select_account',
      })
      res.writeHead(302, {
        Location: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
        'Set-Cookie': `aniora_oauth_state=${state}; Path=/api/auth/google; HttpOnly; SameSite=Lax; Max-Age=600${secure}`,
        'Cache-Control': 'no-store',
      })
      res.end()
      return
    }

    if (pathname === '/api/auth/google/callback' && method === 'GET') {
      const code = url.searchParams.get('code')
      const state = url.searchParams.get('state')
      const expected = readCookie(req, 'aniora_oauth_state')
      const redirectUri = process.env.GOOGLE_REDIRECT_URI || ''
      const fail = (message) => {
        res.writeHead(302, { Location: `/login?error=${encodeURIComponent(message)}`, 'Cache-Control': 'no-store' })
        res.end()
      }
      if (!code || !state || !expected || state !== expected) return fail('Google sign-in could not be verified.')
      try {
        const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code,
            client_id: process.env.GOOGLE_CLIENT_ID || '',
            client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
            redirect_uri: redirectUri,
            grant_type: 'authorization_code',
          }),
        })
        if (!tokenResponse.ok) throw new Error(`token exchange ${tokenResponse.status}`)
        const tokens = await tokenResponse.json()
        const profileResponse = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
          headers: { Authorization: `Bearer ${tokens.access_token}` },
        })
        if (!profileResponse.ok) throw new Error(`profile fetch ${profileResponse.status}`)
        const profile = await profileResponse.json()
        if (!profile.email || profile.email_verified === false) throw new Error('unverified email')
        let row = findUserByEmail(profile.email)
        if (!row) {
          row = createUser({
            email: profile.email,
            name: profile.name || profile.email.split('@')[0],
            role: 'user',
            provider: 'google',
          })
        }
        const session = issueSession(row.id, ip, req.headers['user-agent'])
        res.writeHead(302, {
          Location: '/',
          'Set-Cookie': userCookie(session.token, session.maxAge),
          'Cache-Control': 'no-store',
        })
        res.end()
      } catch (error) {
        console.error('[aniora] google oauth failed', error.message)
        fail('Google sign-in failed. Try email and password instead.')
      }
      return
    }

    /* ---------------------------- personal data ---------------------------- */
    if (pathname.startsWith('/api/me/')) {
      const row = userSession()
      if (!row) return send(res, 401, { error: 'Sign in to access this data.' })
      req.user = row
    }

    if (pathname === '/api/me/bootstrap' && method === 'GET') {
      return send(res, 200, bootstrap(req.user.id))
    }

    if (pathname === '/api/me/library' && method === 'PUT') {
      const body = await readJson(req)
      const result = mergeLibrary(req.user.id, body.entries)
      return send(res, 200, { entries: result.merged, rejected: result.rejected })
    }

    const libraryMatch = /^\/api\/me\/library\/(\d+)$/.exec(pathname)
    if (libraryMatch && method === 'DELETE') {
      deleteLibraryEntry(req.user.id, libraryMatch[1])
      return send(res, 200, { entries: libraryFor(req.user.id) })
    }

    if (pathname === '/api/me/preferences' && method === 'PUT') {
      const body = await readJson(req)
      if (!body || typeof body !== 'object') return send(res, 400, { error: 'Preferences must be an object.' })
      savePreferences(req.user.id, body)
      return send(res, 200, { preferences: preferencesFor(req.user.id) })
    }

    if (pathname === '/api/me/profile' && method === 'PATCH') {
      const body = await readJson(req)
      const updated = updateUserProfile(req.user.id, body)
      return send(res, 200, { user: publicUser(updated) })
    }

    if (pathname === '/api/me/onboarding') {
      if (method === 'GET') return send(res, 200, onboardingFor(req.user.id))
      if (method === 'PUT') {
        const body = await readJson(req)
        const saved = saveOnboarding(req.user.id, body?.status)
        if (!saved) return send(res, 400, { error: 'status must be "completed" or "skipped".' })
        return send(res, 200, saved)
      }
    }

    if (pathname === '/api/me/progress' && method === 'POST') {
      const body = await readJson(req)
      const progress = saveWatchProgress(req.user.id, body)
      if (!progress) return send(res, 400, { error: 'animeId and episodeNumber are required.' })
      return send(res, 200, { progress })
    }

    /* ------------------------------- auth ---------------------------------- */
    if (pathname === '/api/admin/login' && method === 'POST') {
      if (rateLimited(ip)) return send(res, 429, { error: 'Too many attempts. Wait five minutes.' })
      if (req.headers['x-aniora-admin'] !== '1') {
        return send(res, 400, { error: 'Missing admin request header.' })
      }
      const body = await readJson(req)
      if (!verifyCredentials(body.email, body.password)) {
        recordFailure(ip)
        return send(res, 401, { error: 'Email or password is incorrect.' })
      }
      recordSuccess(ip)
      const token = createSession(body.email)
      addAudit(body.email, 'auth.login', 'admin-session', `Signed in from ${ip}`)
      return send(
        res,
        200,
        { authenticated: true, email: body.email },
        { 'Set-Cookie': sessionCookie(token) },
      )
    }

    if (pathname === '/api/admin/logout' && method === 'POST') {
      const { token, session } = currentSession(req)
      const userRow = userSession()
      destroySession(token)
      if (userRow) destroyUserSession(readCookie(req, USER_COOKIE))
      if (session) addAudit(session.email, 'auth.logout', 'admin-session', 'Signed out')
      return send(
        res,
        200,
        { authenticated: false },
        { 'Set-Cookie': [clearCookie(), clearUserCookie()] },
      )
    }

    if (pathname === '/api/admin/session' && method === 'GET') {
      const { session } = currentSession(req)
      if (session) return send(res, 200, { authenticated: true, email: session.email, role: 'admin' })
      const row = userSession()
      if (!row) return send(res, 401, { authenticated: false })
      const owner = isOwnerAccount(row.id)
      if (row.role !== 'admin' && !owner) return send(res, 401, { authenticated: false })
      return send(res, 200, {
        authenticated: true,
        email: row.email,
        role: owner ? 'owner' : 'admin',
      })
    }

    /* --------------------------- admin security ---------------------------- */
    if (pathname.startsWith('/api/admin/')) {
      const session = requireAdmin(req)
      const userRow = session ? null : userSession()
      const owner = Boolean(userRow && isOwnerAccount(userRow.id))
      const isAdminUser = Boolean(userRow && (userRow.role === 'admin' || owner))
      if (!session && !isAdminUser) return send(res, 401, { error: 'Administrator session required.' })
      if (MUTATING.has(method) && req.headers['x-aniora-admin'] !== '1') {
        return send(res, 400, { error: 'Missing admin request header.' })
      }
      req.admin = session || { email: userRow.email, userId: userRow.id }
      req.adminRole = owner ? 'owner' : 'admin'
    }

    const ownerOnly = () => {
      if (req.adminRole === 'owner') return true
      send(res, 403, {
        error: 'OWNER permission is required for official media uploads and publishing.',
      })
      return false
    }

    /* --------------------------- admin: overview --------------------------- */
    if (pathname === '/api/admin/overview' && method === 'GET') {
      const data = overview()
      data.totals.registeredUsers = userCount()
      return send(res, 200, { ...data, storage: storageStatus(), email: req.admin.email })
    }

    if (pathname === '/api/admin/storage' && method === 'GET') {
      return send(res, 200, {
        ...storageStatus(),
        rules: describeRules(),
        active: activeProviderName(),
      })
    }

    if (pathname === '/api/admin/audit' && method === 'GET') {
      return send(res, 200, { events: readAudit(200) })
    }

    /* ---------------------------- admin: anime ----------------------------- */
    if (pathname === '/api/admin/anime' && method === 'GET') {
      const q = (url.searchParams.get('q') || '').toLowerCase()
      const status = url.searchParams.get('status') || ''
      const sort = url.searchParams.get('sort') || 'updated'
      let items =
        status === 'archived'
          ? getContent().anime.filter((item) => item.archived)
          : getContent().anime.filter((item) => !item.archived)
      if (q) {
        items = items.filter(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            item.romajiTitle.toLowerCase().includes(q) ||
            item.studio.toLowerCase().includes(q) ||
            item.genres.some((genre) => genre.toLowerCase().includes(q)),
        )
      }
      if (status === 'published') items = items.filter((item) => item.published)
      if (status === 'draft') items = items.filter((item) => !item.published)
      if (status === 'unlicensed') items = items.filter((item) => item.license?.status === 'unlicensed')
      items = [...items].sort((a, b) => {
        if (sort === 'title') return a.title.localeCompare(b.title)
        if (sort === 'year') return (b.year || 0) - (a.year || 0)
        if (sort === 'episodes') {
          const count = (x) =>
            (x.seasons || []).reduce((n, season) => n + (season.episodes?.length || 0), 0)
          return count(b) - count(a)
        }
        return String(b.updatedAt).localeCompare(String(a.updatedAt))
      })
      return send(res, 200, {
        items: items.map((item) => ({
          id: item.id,
          sourceId: item.sourceId ?? null,
          title: item.title,
          romajiTitle: item.romajiTitle,
          year: item.year,
          status: item.status,
          format: item.format,
          poster: item.poster,
          published: item.published,
          license: item.license,
          genres: item.genres,
          studio: item.studio,
          seasons: item.seasons?.length || 0,
          episodes: (item.seasons || []).reduce((n, season) => n + (season.episodes?.length || 0), 0),
          updatedAt: item.updatedAt,
          demo: item.demo,
          archived: Boolean(item.archived),
        })),
      })
    }

    if (pathname === '/api/admin/anime' && method === 'POST') {
      const body = await readJson(req)
      if (!cleanString(body.title)) return send(res, 400, { error: 'A title is required.' })
      const sourceError = validateSourceIdInput(body)
      if (sourceError) return send(res, 400, { error: sourceError })
      const normalized = normalizeAnime(body)
      const clash = sourceIdTaken(normalized.sourceId)
      if (clash) {
        return send(res, 409, {
          error: `AniList id ${normalized.sourceId} is already linked to "${clash.title}".`,
        })
      }
      const anime = {
        id: newId('anime'),
        ...normalized,
        seasons: [],
        archived: false,
        createdAt: nowIso(),
      }
      getContent().anime.push(anime)
      saveContent()
      addAudit(req.admin.email, 'anime.create', anime.id, anime.title)
      return send(res, 201, { anime })
    }

    const animeMatch = /^\/api\/admin\/anime\/([^/]+)$/.exec(pathname)
    if (animeMatch) {
      // Admins can reopen archived records; public lookups still use findAnime.
      const anime = getContent().anime.find((item) => item.id === animeMatch[1]) || null
      if (!anime) return send(res, 404, { error: 'Anime not found.' })
      if (method === 'GET') return send(res, 200, { anime })
      if (method === 'PATCH') {
        const body = await readJson(req)
        const sourceError = validateSourceIdInput(body)
        if (sourceError) return send(res, 400, { error: sourceError })
        const normalized = normalizeAnime(body, anime)
        const clash = sourceIdTaken(normalized.sourceId, anime.id)
        if (clash) {
          return send(res, 409, {
            error: `AniList id ${normalized.sourceId} is already linked to "${clash.title}".`,
          })
        }
        if (body.archived !== undefined) anime.archived = Boolean(body.archived)
        Object.assign(anime, normalized)
        saveContent()
        addAudit(
          req.admin.email,
          body.archived === false ? 'anime.restore' : 'anime.update',
          anime.id,
          anime.title,
        )
        return send(res, 200, { anime })
      }
      if (method === 'DELETE') {
        anime.archived = true
        anime.published = false
        anime.updatedAt = nowIso()
        saveContent()
        addAudit(req.admin.email, 'anime.archive', anime.id, anime.title)
        return send(res, 200, { archived: true, id: anime.id })
      }
    }

    const seasonCreate = /^\/api\/admin\/anime\/([^/]+)\/seasons$/.exec(pathname)
    if (seasonCreate && method === 'POST') {
      const anime =
        getContent().anime.find((item) => item.id === seasonCreate[1]) || null
      if (!anime) return send(res, 404, { error: 'Anime not found.' })
      const body = await readJson(req)
      const season = {
        id: newId('season'),
        number: Number(body.number) || (anime.seasons?.length || 0) + 1,
        title: cleanString(body.title, 120) || `Season ${Number(body.number) || (anime.seasons?.length || 0) + 1}`,
        published: Boolean(body.published),
        episodes: [],
        createdAt: nowIso(),
        updatedAt: nowIso(),
      }
      anime.seasons = anime.seasons || []
      anime.seasons.push(season)
      anime.updatedAt = nowIso()
      saveContent()
      addAudit(req.admin.email, 'season.create', `${anime.id}/${season.id}`, season.title)
      return send(res, 201, { season })
    }

    const seasonMatch = /^\/api\/admin\/seasons\/([^/]+)$/.exec(pathname)
    if (seasonMatch) {
      const found = findSeason(seasonMatch[1])
      if (!found) return send(res, 404, { error: 'Season not found.' })
      if (method === 'PATCH') {
        const body = await readJson(req)
        if (body.title != null) found.season.title = cleanString(body.title, 120)
        if (body.number != null) found.season.number = Number(body.number) || found.season.number
        if (body.published != null) found.season.published = Boolean(body.published)
        found.season.updatedAt = nowIso()
        found.anime.updatedAt = nowIso()
        saveContent()
        addAudit(req.admin.email, 'season.update', found.season.id, found.season.title)
        return send(res, 200, { season: found.season })
      }
      if (method === 'DELETE') {
        found.anime.seasons = found.anime.seasons.filter((item) => item.id !== found.season.id)
        saveContent()
        addAudit(req.admin.email, 'season.delete', found.season.id, found.season.title)
        return send(res, 200, { deleted: true })
      }
    }

    const episodeCreate = /^\/api\/admin\/seasons\/([^/]+)\/episodes$/.exec(pathname)
    if (episodeCreate && method === 'POST') {
      const found = findSeason(episodeCreate[1])
      if (!found) return send(res, 404, { error: 'Season not found.' })
      const body = await readJson(req)
      const number = Number(body.number) || (found.season.episodes?.length || 0) + 1
      const episode = {
        id: newId('ep'),
        number,
        title: cleanString(body.title, 160) || `Episode ${number}`,
        description: cleanString(body.description, 2000),
        thumbnail: cleanString(body.thumbnail, 1000) || null,
        duration: Number(body.duration) || null,
        available: Boolean(body.available),
        published: Boolean(body.published),
        source: null,
        subtitles: [],
        createdAt: nowIso(),
        updatedAt: nowIso(),
      }
      found.season.episodes = found.season.episodes || []
      found.season.episodes.push(episode)
      found.anime.updatedAt = nowIso()
      saveContent()
      addAudit(req.admin.email, 'episode.create', `${found.anime.id}/${episode.id}`, episode.title)
      return send(res, 201, { episode })
    }

    const episodeMatch = /^\/api\/admin\/episodes\/([^/]+)$/.exec(pathname)
    if (episodeMatch) {
      const found = findEpisode(episodeMatch[1])
      if (!found) return send(res, 404, { error: 'Episode not found.' })
      const { anime, season, episode } = found
      if (method === 'PATCH') {
        const body = await readJson(req)
        if (body.title != null) episode.title = cleanString(body.title, 160)
        if (body.description != null) episode.description = cleanString(body.description, 2000)
        if (body.number != null) episode.number = Number(body.number) || episode.number
        if (body.duration != null) episode.duration = Number(body.duration) || null
        if (body.available != null) episode.available = Boolean(body.available)
        if (body.published != null) episode.published = Boolean(body.published)
        if (body.thumbnail != null) episode.thumbnail = cleanString(body.thumbnail, 1000) || null
        if (body.videoAssetId !== undefined) {
          if (body.videoAssetId) {
            const asset = (getContent().assets || []).find((item) => item.id === body.videoAssetId)
            if (!asset) return send(res, 400, { error: 'Video asset not found.' })
            if (!['episode-video', 'trailer'].includes(asset.kind)) {
              return send(res, 400, { error: 'That asset is not a video.' })
            }
          }
          episode.videoAssetId = body.videoAssetId || null
          if (body.videoAssetId) {
            episode.source = null
            episode.available = true
          }
        }
        if (body.sourceUrl !== undefined) {
          const sourceUrl = cleanString(body.sourceUrl, 1000)
          if (sourceUrl && !/^https:\/\//.test(sourceUrl)) {
            return send(res, 400, { error: 'Playback sources must be https:// URLs.' })
          }
          episode.source = sourceUrl
            ? { type: /\.m3u8(\?|$)/.test(sourceUrl) ? 'hls' : 'file', url: sourceUrl, provider: 'external' }
            : null
          if (sourceUrl) {
            episode.videoAssetId = null
            episode.available = true
          }
        }
        episode.updatedAt = nowIso()
        season.updatedAt = nowIso()
        anime.updatedAt = nowIso()
        saveContent()
        addAudit(req.admin.email, 'episode.update', episode.id, episode.title)
        return send(res, 200, { episode })
      }
      if (method === 'DELETE') {
        season.episodes = season.episodes.filter((item) => item.id !== episode.id)
        anime.updatedAt = nowIso()
        saveContent()
        addAudit(req.admin.email, 'episode.delete', episode.id, episode.title)
        return send(res, 200, { deleted: true })
      }
    }

    const subtitleRoute = /^\/api\/admin\/episodes\/([^/]+)\/subtitles$/.exec(pathname)
    if (subtitleRoute && method === 'POST') {
      const found = findEpisode(subtitleRoute[1])
      if (!found) return send(res, 404, { error: 'Episode not found.' })
      const body = await readJson(req)
      const asset = (getContent().assets || []).find((item) => item.id === body.assetId)
      if (!asset || asset.kind !== 'subtitle') {
        return send(res, 400, { error: 'Upload a subtitle asset first.' })
      }
      const track = {
        id: newId('sub'),
        assetId: asset.id,
        label: cleanString(body.label, 60) || 'Subtitles',
        language: cleanString(body.language, 12) || 'en',
        createdAt: nowIso(),
      }
      found.episode.subtitles = [...(found.episode.subtitles || []), track]
      found.episode.updatedAt = nowIso()
      saveContent()
      addAudit(req.admin.email, 'subtitle.attach', found.episode.id, `${track.label} (${track.language})`)
      return send(res, 201, { track })
    }

    const subtitleDelete = /^\/api\/admin\/episodes\/([^/]+)\/subtitles\/([^/]+)$/.exec(pathname)
    if (subtitleDelete && method === 'DELETE') {
      const found = findEpisode(subtitleDelete[1])
      if (!found) return send(res, 404, { error: 'Episode not found.' })
      found.episode.subtitles = (found.episode.subtitles || []).filter(
        (track) => track.id !== subtitleDelete[2],
      )
      saveContent()
      addAudit(req.admin.email, 'subtitle.remove', found.episode.id, subtitleDelete[2])
      return noContent(res)
    }

    /* --------------------------- admin: assets ----------------------------- */
    if (pathname === '/api/admin/assets' && method === 'GET') {
      const kind = url.searchParams.get('kind') || undefined
      return send(res, 200, { assets: listAssets(kind) })
    }

    if (pathname === '/api/admin/media/upload' && method === 'POST') {
      if (!ownerOnly()) return
      const providerName = activeProviderName()
      const storageInfo = storageStatus()
      const provider = storageInfo.providers.find((item) => item.name === providerName)
      if (provider && !provider.configured) {
        return send(res, 503, {
          error: `Storage provider "${providerName}" is not configured. Nothing was uploaded.`,
          missing: provider.missing,
        })
      }

      const kind = String(req.headers['x-asset-kind'] || '')
      const filename = decodeURIComponent(String(req.headers['x-filename'] || 'upload'))
      const contentType = String(req.headers['content-type'] || '')
      const rule = describeRules().find((item) => item.kind === kind)
      if (!rule) return send(res, 400, { error: 'Unknown asset kind.' })

      let mediaMeta = null
      const rawMeta = String(req.headers['x-media-meta'] || '')
      if (rawMeta) {
        if (rawMeta.length > 8000) return send(res, 413, { error: 'Media metadata is too long.' })
        try {
          mediaMeta = JSON.parse(decodeURIComponent(rawMeta))
        } catch {
          return send(res, 400, { error: 'Media metadata header is malformed.' })
        }
        if (!mediaMeta || typeof mediaMeta !== 'object' || Array.isArray(mediaMeta)) {
          return send(res, 400, { error: 'Media metadata must be an object.' })
        }
      }

      const replaceId = cleanString(req.headers['x-replace-media-id'], 80)
      const replacement = replaceId ? findMediaById(replaceId) : null
      if (replaceId && !replacement) return send(res, 404, { error: 'The media record to replace was not found.' })

      const category = mediaMeta?.category || replacement?.category || categoryForKind(kind)
      const compatibleCategory =
        (category === 'homepage' && HERO_KINDS.has(kind)) ||
        (category === 'trailer' && kind === 'trailer') ||
        (category === 'episode' && kind === 'episode-video') ||
        (category === 'other' && kind === 'trailer')
      if (mediaMeta && !compatibleCategory) {
        return send(res, 400, { error: `Asset kind ${kind} cannot be filed as ${category} media.` })
      }
      if (replacement) {
        const previousAsset = assetForMedia(replacement)
        if (!previousAsset || previousAsset.kind !== kind) {
          return send(res, 400, { error: `A replacement must use the same asset kind (${previousAsset?.kind || 'unknown'}).` })
        }
      }

      const requestedAnimeId =
        cleanString(mediaMeta?.animeId || req.headers['x-anime-id'], 60) || replacement?.animeId || null
      const attachedAnime = requestedAnimeId ? findAnime(requestedAnimeId) : null
      const requestedSourceId =
        cleanString(mediaMeta?.animeSourceId || req.headers['x-anime-source-id'], 30) ||
        replacement?.animeSourceId ||
        null
      if (requestedSourceId && !/^\d+$/.test(requestedSourceId)) {
        return send(res, 400, { error: 'The AniList id must be numeric.' })
      }
      const animeSourceId = requestedSourceId || (attachedAnime?.sourceId ? String(attachedAnime.sourceId) : null)
      if ((HERO_KINDS.has(kind) || category === 'homepage') && !animeSourceId) {
        return send(res, 400, {
          error: 'Choose the anime this hero background belongs to (its AniList id or a catalogue title).',
        })
      }
      if (category === 'homepage' && !mediaMeta && !replacement) {
        // Legacy hero-page uploads get a draft metadata record; rights are completed before publishing.
      }

      if (mediaMeta?.status === 'published' && !replacement) {
        const candidate = normalizeMetadata(
          {
            ...mediaMeta,
            category,
            title:
              cleanString(mediaMeta.title, 160) ||
              cleanString(req.headers['x-hero-label'] || req.headers['x-label'], 80) ||
              filename.replace(/\.[^.]+$/, ''),
            animeId: requestedAnimeId,
            animeSourceId,
          },
          {},
        )
        const rightsError = publicationError(candidate)
        if (rightsError) return send(res, 422, { error: rightsError })
      }
      if (mediaMeta?.status === 'archived') {
        return send(res, 400, { error: 'New uploads can be drafts or published. Archive after upload.' })
      }
      if (Number(req.headers['content-length'] || 0) > rule.maxBytes) {
        return send(res, 413, {
          error: `That file exceeds the ${Math.round(rule.maxBytes / (1024 * 1024))} MB limit for ${kind}.`,
        })
      }

      let buffer
      try {
        buffer = await readBody(req, rule.maxBytes)
      } catch (error) {
        if (error.status === 413) {
          return send(res, 413, {
            error: `That file exceeds the ${Math.round(rule.maxBytes / (1024 * 1024))} MB limit for ${kind}.`,
          })
        }
        return send(res, 400, { error: 'Upload was interrupted before it finished.' })
      }

      const validation = validateUpload({ kind, filename, contentType, buffer })
      if (!validation.ok) return send(res, 422, { error: validation.error })

      const assetId = newId('asset')
      let stored
      try {
        stored = await storeUpload({ assetId, kind, buffer, validation })
      } catch (error) {
        return send(res, 502, {
          error:
            error.code === 'PROVIDER_NOT_CONFIGURED'
              ? error.message
              : `Storage rejected the upload: ${error.message}`,
          missing: error.missing,
        })
      }

      const asset = {
        id: assetId,
        kind,
        filename,
        mime: contentType || null,
        bytes: stored.bytes,
        provider: stored.provider,
        storageKey: stored.key,
        checksum: crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 24),
        animeId: requestedAnimeId,
        animeSourceId,
        episodeId:
          cleanString(req.headers['x-episode-id'], 60) ||
          (replacement ? assetForMedia(replacement)?.episodeId || null : null),
        language: cleanString(mediaMeta?.language || req.headers['x-language'], 16) || null,
        label:
          cleanString(
            mediaMeta?.title || req.headers['x-hero-label'] || req.headers['x-label'],
            160,
          ) || null,
        ...(HERO_KINDS.has(kind) ? { heroPublished: false, heroDefault: false } : {}),
        createdAt: nowIso(),
        processing: null,
      }

      if (HERO_KINDS.has(kind)) {
        asset.url = `/media/hero/${asset.id}`
        asset.processing = {
          status: 'ready',
          hls: false,
          thumbnails: false,
          metadata: true,
          message:
            kind === 'hero-video'
              ? 'Progressive hero video. Keep it short and web-optimised for background playback.'
              : 'Hero still ready for the public hero.',
        }
      } else if (IMAGE_KINDS.has(kind)) {
        asset.url = `/media/files/${asset.id}`
        asset.processing = { status: 'ready', hls: false, thumbnails: false, metadata: true }
      } else if (kind === 'subtitle') {
        asset.url = null
        asset.processing = { status: 'ready', hls: false, thumbnails: false, metadata: true }
      } else {
        await initProcessing(asset)
        asset.url = null
      }

      addAsset(asset)

      if (asset.episodeId) {
        const found = findEpisode(asset.episodeId)
        if (found) {
          if (kind === 'episode-video') {
            found.episode.videoAssetId = asset.id
            found.episode.source = null
            found.episode.available = true
          }
          if (kind === 'thumbnail') {
            found.episode.thumbnail = asset.url
          }
          if (kind === 'subtitle') {
            found.episode.subtitles = [
              ...(found.episode.subtitles || []),
              {
                id: newId('sub'),
                assetId: asset.id,
                label: asset.label || 'Subtitles',
                language: asset.language || 'en',
                createdAt: nowIso(),
              },
            ]
          }
          found.episode.updatedAt = nowIso()
          saveContent()
        }
      }

      let media = null
      if (replacement) {
        const previousAsset = assetForMedia(replacement)
        for (const anime of getContent().anime) {
          for (const season of anime.seasons || []) {
            for (const episode of season.episodes || []) {
              if (previousAsset && episode.videoAssetId === previousAsset.id) {
                episode.videoAssetId = asset.id
                episode.source = null
                episode.available = true
              }
            }
          }
        }
        media = saveMedia({ ...replacement, assetId: asset.id }, req.admin.email)
        if (previousAsset && previousAsset.id !== asset.id) {
          await removeStored(previousAsset)
          removeAsset(previousAsset.id)
          saveContent()
        }
      } else if (
        mediaMeta ||
        ['hero-image', 'hero-video', 'trailer', 'episode-video'].includes(kind)
      ) {
        media = createMediaForAsset(
          asset,
          {
            ...(mediaMeta || {}),
            category,
            animeId: requestedAnimeId,
            animeSourceId,
            status: mediaMeta?.status || 'draft',
          },
          req.admin.email,
        )
      }

      addAudit(req.admin.email, 'asset.upload', asset.id, `${kind} · ${filename} · ${stored.bytes} bytes`)
      return send(res, 201, { asset, media })
    }

    const assetMatch = /^\/api\/admin\/assets\/([^/]+)$/.exec(pathname)
    if (assetMatch && method === 'DELETE') {
      if (!ownerOnly()) return
      const asset = (getContent().assets || []).find((item) => item.id === assetMatch[1])
      if (!asset) return send(res, 404, { error: 'Asset not found.' })
      const referenced = getContent().anime.some((item) =>
        (item.seasons || []).some((season) =>
          (season.episodes || []).some(
            (episode) =>
              episode.videoAssetId === asset.id ||
              (episode.subtitles || []).some((track) => track.assetId === asset.id),
          ),
        ),
      )
      if (referenced) {
        return send(res, 409, {
          error: 'This asset is referenced by an episode. Detach it before deleting it.',
        })
      }
      const media = findMediaByAssetId(asset.id)
      await removeStored(asset)
      removeAsset(asset.id)
      if (media) deleteMediaRecord(media)
      saveContent()
      addAudit(req.admin.email, 'asset.delete', asset.id, `${asset.kind} · ${asset.filename}`)
      return send(res, 200, { deleted: true })
    }

    /* --------------------------- admin: hero ------------------------------- */
    if (pathname === '/api/admin/hero-media' && method === 'GET') {
      if (!ownerOnly()) return
      const content = getContent()
      const items = (content.assets || [])
        .filter((asset) => HERO_KINDS.has(asset.kind))
        .map((asset) => {
          const media = ensureMediaForAsset(asset, req.admin.email)
          const localAnime = asset.animeId
            ? content.anime.find((item) => item.id === asset.animeId)
            : null
          return {
            id: asset.id,
            mediaId: media?.id || null,
            kind: asset.kind,
            type: asset.kind === 'hero-video' ? 'video' : 'image',
            filename: asset.filename,
            mime: asset.mime,
            bytes: asset.bytes,
            provider: asset.provider,
            url: asset.provider === 'local' ? `/media/hero/${asset.id}` : asset.url,
            label: asset.label || null,
            animeId: asset.animeId || null,
            sourceId: asset.animeSourceId || (localAnime?.sourceId ? String(localAnime.sourceId) : null),
            animeTitle: localAnime?.title || asset.label || null,
            published: Boolean(asset.heroPublished),
            isDefault: Boolean(asset.heroDefault),
            createdAt: asset.createdAt,
            processing: asset.processing || null,
          }
        })
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      return send(res, 200, { items })
    }

    const heroMediaMatch = /^\/api\/admin\/hero-media\/([^/]+)$/.exec(pathname)
    if (heroMediaMatch) {
      if (!ownerOnly()) return
      const content = getContent()
      const asset = (content.assets || []).find((item) => item.id === heroMediaMatch[1])
      if (!asset || !HERO_KINDS.has(asset.kind)) return send(res, 404, { error: 'Hero media not found.' })

      if (method === 'PATCH') {
        const body = await readJson(req)
        const media = ensureMediaForAsset(asset, req.admin.email)
        if (!media) return send(res, 409, { error: 'This asset has no owner media record.' })
        const patch = {}
        if (body.label !== undefined) patch.title = cleanString(body.label, 160) || media.title
        if (body.animeSourceId !== undefined) {
          const sourceId = cleanString(body.animeSourceId, 30)
          if (!/^\d+$/.test(sourceId)) return send(res, 400, { error: 'AniList id must be numeric.' })
          patch.animeSourceId = sourceId
        }
        if (body.animeId !== undefined) {
          const animeId = cleanString(body.animeId, 60)
          patch.animeId = animeId || null
        }
        if (body.published !== undefined) patch.status = body.published ? 'published' : 'draft'
        if (body.isDefault !== undefined) {
          patch.homepageSlot = body.isDefault ? 'default' : ''
          if (body.isDefault) patch.status = 'published'
        }
        // Rights fields are edited on the Hero page so publishing can satisfy
        // the same publication rules as the owner media library.
        for (const key of [
          'licenseOwner',
          'licenseType',
          'distributionPermission',
          'licenseExpiry',
          'sourceAttribution',
          'usageRestrictions',
        ]) {
          if (body[key] !== undefined) patch[key] = body[key]
        }
        const updated = updateMedia(media, patch, req.admin.email)
        if (updated.error) return send(res, 409, { error: updated.error })
        addAudit(
          req.admin.email,
          'hero-media.update',
          asset.id,
          `${asset.label || asset.filename} · source ${asset.animeSourceId || '—'}`,
        )
        return send(res, 200, { asset: assetForMedia(updated.media), media: updated.media })
      }

      if (method === 'DELETE') {
        const media = findMediaByAssetId(asset.id)
        await removeStored(asset)
        removeAsset(asset.id)
        if (media) deleteMediaRecord(media)
        saveContent()
        addAudit(req.admin.email, 'hero-media.delete', asset.id, `${asset.kind} · ${asset.filename}`)
        return send(res, 200, { deleted: true })
      }
    }

    /* ------------------------ owner: media control ------------------------- */
    if (pathname === '/api/admin/owner-media' && method === 'GET') {
      if (!ownerOnly()) return
      return send(res, 200, {
        items: listMedia({
          q: url.searchParams.get('q') || '',
          category: url.searchParams.get('category') || '',
          status: url.searchParams.get('status') || '',
          collection: url.searchParams.get('collection') || '',
          sort: url.searchParams.get('sort') || 'updated',
        }),
        stats: mediaStats(),
        storage: storageStatus(),
        limits: describeRules(),
        owner: req.admin.email,
      })
    }

    const ownerMediaMatch = /^\/api\/admin\/owner-media\/([^/]+)$/.exec(pathname)
    if (ownerMediaMatch) {
      if (!ownerOnly()) return
      const media = findMediaById(ownerMediaMatch[1])
      if (!media) return send(res, 404, { error: 'Media record not found.' })
      const asset = assetForMedia(media)
      if (!asset) return send(res, 409, { error: 'The stored file for this record is missing.' })

      if (method === 'PATCH') {
        const body = await readJson(req)
        if (body.status === 'archived' || body.archive === true) {
          const archived = archiveMedia(media, req.admin.email)
          addAudit(req.admin.email, 'owner-media.archive', media.id, media.title)
          return send(res, 200, { media: getMediaView(archived.id) })
        }

        const nextCategory = body.category ?? media.category
        const validCategory =
          (nextCategory === 'homepage' && HERO_KINDS.has(asset.kind)) ||
          (nextCategory === 'trailer' && asset.kind === 'trailer') ||
          (nextCategory === 'episode' && asset.kind === 'episode-video') ||
          (nextCategory === 'other' && asset.kind === 'trailer')
        if (!validCategory) {
          return send(res, 400, { error: `This file cannot be moved to the ${nextCategory} category.` })
        }

        const patch = { ...body, category: nextCategory }
        if (body.animeId !== undefined) {
          const animeId = cleanString(body.animeId, 80)
          const anime = animeId ? findAnime(animeId) : null
          if (animeId && !anime) return send(res, 400, { error: 'Associated anime not found.' })
          patch.animeId = animeId || null
          if (!body.animeSourceId) {
            patch.animeSourceId = anime?.sourceId ? String(anime.sourceId) : null
          }
        }
        if (body.animeSourceId !== undefined) {
          const sourceId = cleanString(body.animeSourceId, 30)
          if (sourceId && !/^\d+$/.test(sourceId)) {
            return send(res, 400, { error: 'AniList id must be numeric.' })
          }
          patch.animeSourceId = sourceId || null
        }
        if (body.thumbnailAssetId) {
          const thumbnail = (getContent().assets || []).find((item) => item.id === body.thumbnailAssetId)
          if (!thumbnail || thumbnail.kind !== 'thumbnail') {
            return send(res, 400, { error: 'Thumbnail asset not found.' })
          }
        }
        if (body.subtitleAssetIds !== undefined) {
          if (!Array.isArray(body.subtitleAssetIds)) {
            return send(res, 400, { error: 'subtitleAssetIds must be an array.' })
          }
          for (const id of body.subtitleAssetIds) {
            const subtitle = (getContent().assets || []).find((item) => item.id === id)
            if (!subtitle || subtitle.kind !== 'subtitle') {
              return send(res, 400, { error: 'One of the subtitle assets was not found.' })
            }
          }
        }

        const updated = updateMedia(media, patch, req.admin.email)
        if (updated.error) return send(res, 422, { error: updated.error })
        addAudit(
          req.admin.email,
          'owner-media.update',
          media.id,
          `${updated.media.title} · ${updated.media.status}`,
        )
        return send(res, 200, { media: getMediaView(updated.media.id) })
      }

      if (method === 'DELETE') {
        const reference = getContent().anime.some((anime) =>
          (anime.seasons || []).some((season) =>
            (season.episodes || []).some(
              (episode) =>
                episode.videoAssetId === asset.id ||
                (episode.subtitles || []).some((track) => track.assetId === asset.id),
            ),
          ),
        )
        if (reference) {
          return send(res, 409, {
            error: 'This media is attached to an episode. Detach it before deleting it.',
          })
        }
        await removeStored(asset)
        removeAsset(asset.id)
        for (const id of [media.thumbnailAssetId, ...(media.subtitleAssetIds || [])].filter(Boolean)) {
          const extra = (getContent().assets || []).find((item) => item.id === id)
          if (extra) {
            await removeStored(extra)
            removeAsset(extra.id)
          }
        }
        deleteMediaRecord(media)
        saveContent()
        addAudit(req.admin.email, 'owner-media.delete', media.id, `${media.title} · ${asset.filename}`)
        return send(res, 200, { deleted: true })
      }
    }

    /* ----------------------------- public watch ---------------------------- */
    const watchMatch = /^\/api\/watch\/([^/]+)$/.exec(pathname)
    if (watchMatch && method === 'GET') {
      const key = watchMatch[1]
      const anime =
        findAnime(key) ||
        getContent().anime.find(
          (item) => !item.archived && String(item.sourceId) === String(key) && item.published,
        )
      if (!anime || (!anime.published && !anime.demo)) {
        return send(res, 404, { error: 'This title is not available to watch.' })
      }
      return send(res, 200, { anime: publicAnime(anime) })
    }

    const sourceMatch = /^\/api\/playback\/source\/([^/]+)$/.exec(pathname)
    if (sourceMatch && method === 'GET') {
      const result = playbackFor(sourceMatch[1])
      if (!result.source) return send(res, result.status || 409, { error: result.error })
      return send(res, 200, {
        source: result.source,
        episode: {
          id: result.episode.id,
          number: result.episode.number,
          title: result.episode.title,
          subtitles: (result.episode.subtitles || []).map((track) => {
            const asset = (getContent().assets || []).find((item) => item.id === track.assetId)
            return {
              id: track.id,
              label: track.label,
              language: track.language,
              url: asset ? signedPath(asset.id, 300) : null,
            }
          }),
        },
      })
    }

    if (pathname === '/api/playback' && method === 'POST') {
      const body = await readJson(req)
      const found = findEpisode(body.episodeId)
      if (!found || !found.episode.published || !found.anime.published) {
        return send(res, 400, { error: 'Unknown published episode.' })
      }
      const position = Math.max(0, Number(body.position) || 0)
      const duration = Math.max(0, Number(body.duration) || 0)
      const delta = Math.min(600, Math.max(0, Number(body.delta) || 0))
      addPlayback({
        at: nowIso(),
        animeId: found.anime.id,
        episodeId: found.episode.id,
        position: Math.round(position),
        duration: Math.round(duration),
        delta: Math.round(delta),
        sessionId: cleanString(body.sessionId, 64) || 'anonymous',
        event: cleanString(body.event, 24) || 'progress',
      })
      return noContent(res)
    }

    if (pathname === '/api/health' && method === 'GET') {
      return send(res, 200, { ok: true, storage: activeProviderName(), at: nowIso() })
    }

    /* ---------------------------- public hero ------------------------------ */
    if (pathname === '/api/hero-media' && method === 'GET') {
      const requested = new Set(
        (url.searchParams.get('ids') || '')
          .split(',')
          .map((id) => id.trim())
          .filter(Boolean),
      )
      if (requested.size === 0) return send(res, 200, { media: {} })

      const content = getContent()
      const sourceFor = (asset) =>
        asset.animeSourceId ||
        (asset.animeId
          ? content.anime.find((item) => item.id === asset.animeId)?.sourceId ?? null
          : null)
      const assets = (content.assets || []).filter(
        (asset) => HERO_KINDS.has(asset.kind) && asset.heroPublished,
      )
      const media = {}

      for (const id of requested) {
        const matches = assets.filter((asset) => String(sourceFor(asset) || '') === id)
        if (!matches.length) continue
        const chosen =
          matches.find((asset) => asset.heroDefault) ||
          [...matches].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0]
        if (!chosen) continue
        media[id] = {
          id: chosen.id,
          type: chosen.kind === 'hero-video' ? 'video' : 'image',
          url: chosen.provider === 'local' ? `/media/hero/${chosen.id}` : chosen.url,
          label: chosen.label || chosen.filename || null,
        }
      }

      return send(res, 200, { media })
    }

    const communityHandled = await handleCommunity(req, res, {
      pathname,
      method,
      url,
      send,
      noContent,
      readJson,
      cleanString,
      userSession,
      isAdmin: () => {
        const row = userSession()
        return Boolean(req.admin || row?.role === 'admin' || isOwnerAccount(row?.id) || requireAdmin(req))
      },
    })
    if (communityHandled || res.headersSent) return

    return send(res, 404, { error: 'Unknown API route.' })
  } catch (error) {
    const status = error.status || 500
    if (status >= 500) console.error('[aniora] api error', error)
    return send(res, status, { error: status >= 500 ? 'The server could not complete that request.' : error.message })
  }
}

export const STORAGE_ROOT = STORAGE_DIR
