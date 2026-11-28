import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { DATA_DIR } from './store.mjs'
import { db, nowIso } from './db.mjs'

const ADMIN_FILE = path.join(DATA_DIR, 'admin.json')
const INITIAL_FILE = path.join(DATA_DIR, 'admin-initial-password.txt')

const SESSION_TTL_MS = 1000 * 60 * 60 * 8
const attempts = new Map()

const tokenHash = (token) => crypto.createHash('sha256').update(String(token)).digest('hex')

function hash(password, salt) {
  return crypto.scryptSync(String(password), salt, 64).toString('hex')
}

function ensureAdmin() {
  if (fs.existsSync(ADMIN_FILE)) {
    try {
      return JSON.parse(fs.readFileSync(ADMIN_FILE, 'utf8'))
    } catch {
      /* rewrite below */
    }
  }
  const email = process.env.ANIORA_ADMIN_EMAIL || 'admin@aniora.studio'
  const password = process.env.ANIORA_ADMIN_PASSWORD || crypto.randomBytes(12).toString('base64url')
  const salt = crypto.randomBytes(16).toString('hex')
  const record = { email, salt, hash: hash(password, salt), createdAt: new Date().toISOString() }
  fs.writeFileSync(ADMIN_FILE, JSON.stringify(record, null, 2), { mode: 0o600 })
  fs.writeFileSync(
    INITIAL_FILE,
    `ANIORA Admin Studio\nemail: ${email}\npassword: ${password}\n\nGenerated on first boot. Set ANIORA_ADMIN_EMAIL / ANIORA_ADMIN_PASSWORD and delete this file to rotate credentials.\n`,
    { mode: 0o600 },
  )
  console.log(`[aniora] admin account created: ${email}`)
  console.log(`[aniora] initial password written to ${INITIAL_FILE}`)
  return record
}

const admin = ensureAdmin()

export function verifyCredentials(email, password) {
  if (typeof email !== 'string' || typeof password !== 'string') return false
  if (email.trim().toLowerCase() !== admin.email.toLowerCase()) return false
  const candidate = Buffer.from(hash(password, admin.salt), 'hex')
  const expected = Buffer.from(admin.hash, 'hex')
  if (candidate.length !== expected.length) return false
  return crypto.timingSafeEqual(candidate, expected)
}

export function rateLimited(ip) {
  const entry = attempts.get(ip)
  if (!entry) return false
  if (Date.now() - entry.first > 1000 * 60 * 5) {
    attempts.delete(ip)
    return false
  }
  return entry.count >= 8
}

export function recordFailure(ip) {
  const entry = attempts.get(ip)
  if (!entry || Date.now() - entry.first > 1000 * 60 * 5) {
    attempts.set(ip, { count: 1, first: Date.now() })
  } else {
    entry.count += 1
  }
}

export function recordSuccess(ip) {
  attempts.delete(ip)
}

export function createSession(email) {
  const token = crypto.randomBytes(32).toString('base64url')
  const created = new Date()
  const expires = new Date(created.getTime() + SESSION_TTL_MS)
  db.prepare('DELETE FROM admin_sessions WHERE expires_at < ?').run(nowIso())
  db.prepare(
    'INSERT INTO admin_sessions (token_hash, email, created_at, expires_at) VALUES (?, ?, ?, ?)',
  ).run(tokenHash(token), String(email), created.toISOString(), expires.toISOString())
  return token
}

export function sessionFor(token) {
  if (!token) return null
  const row = db
    .prepare('SELECT email, expires_at FROM admin_sessions WHERE token_hash = ? AND expires_at > ?')
    .get(tokenHash(token), nowIso())
  if (!row) return null
  return { email: row.email, expiresAt: Date.parse(row.expires_at) }
}

export function destroySession(token) {
  if (token) db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(tokenHash(token))
}

export function adminEmail() {
  return admin.email
}

export const COOKIE_NAME = 'aniora_admin'

export function readCookie(req, name) {
  const header = req.headers.cookie
  if (!header) return null
  const parts = header.split(';')
  for (const part of parts) {
    const [key, ...rest] = part.trim().split('=')
    if (key === name) return decodeURIComponent(rest.join('='))
  }
  return null
}

export function sessionCookie(token, maxAgeSeconds = SESSION_TTL_MS / 1000) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${Math.floor(
    maxAgeSeconds,
  )}${secure}`
}

export function clearCookie() {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}`
}
