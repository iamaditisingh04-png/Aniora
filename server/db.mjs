
import crypto from 'node:crypto'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { DATA_DIR } from './store.mjs'

/**
 * Relational store for accounts, sessions and every piece of personal data.
 * Content (anime/seasons/episodes/assets) remains in the JSON catalogue for
 * now; it is keyed by ids that these tables reference, and the migration to a
 * database is additive — no user data is deleted.
 */
export const db = new DatabaseSync(path.join(DATA_DIR, 'aniora.db'))
db.exec('PRAGMA journal_mode = WAL;')
db.exec('PRAGMA foreign_keys = ON;')

const MIGRATIONS = [
  {
    version: 1,
    sql: `
      CREATE TABLE users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        password_hash TEXT,
        password_salt TEXT,
        role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
        avatar INTEGER NOT NULL DEFAULT 0,
        bio TEXT NOT NULL DEFAULT '',
        provider TEXT NOT NULL DEFAULT 'password',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX idx_users_email ON users(email);

      CREATE TABLE sessions (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        ip TEXT,
        user_agent TEXT
      );
      CREATE INDEX idx_sessions_user ON sessions(user_id);
      CREATE INDEX idx_sessions_expiry ON sessions(expires_at);

      CREATE TABLE password_resets (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at TEXT NOT NULL,
        used_at TEXT
      );

      CREATE TABLE library_entries (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        anime_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        cover TEXT NOT NULL,
        banner TEXT,
        color TEXT,
        episodes INTEGER,
        duration INTEGER,
        progress INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'planned',
        favorite INTEGER NOT NULL DEFAULT 0,
        rating INTEGER,
        genres TEXT NOT NULL DEFAULT '[]',
        year INTEGER,
        added_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        last_episode_at INTEGER,
        PRIMARY KEY (user_id, anime_id)
      );
      CREATE INDEX idx_library_status ON library_entries(user_id, status);
      CREATE INDEX idx_library_updated ON library_entries(user_id, updated_at DESC);

      CREATE TABLE preferences (
        user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        data TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE watch_progress (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        anime_id INTEGER NOT NULL,
        episode_number INTEGER NOT NULL,
        position REAL NOT NULL DEFAULT 0,
        duration REAL NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (user_id, anime_id)
      );
      CREATE INDEX idx_watch_progress_updated ON watch_progress(user_id, updated_at DESC);
    `,
  },
  {
    version: 2,
    sql: `
      ALTER TABLE users ADD COLUMN onboarding_status TEXT;
      ALTER TABLE users ADD COLUMN onboarding_completed_at TEXT;
    `,
  },
  {
    version: 3,
    sql: `
      CREATE TABLE community_comments (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        anime_id TEXT,
        episode_id TEXT,
        debate_id TEXT,
        parent_id TEXT REFERENCES community_comments(id) ON DELETE CASCADE,
        body TEXT NOT NULL,
        spoiler INTEGER NOT NULL DEFAULT 0,
        pinned INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'visible',
        edited_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX idx_comments_anime ON community_comments(anime_id, created_at DESC);
      CREATE INDEX idx_comments_episode ON community_comments(episode_id, created_at DESC);
      CREATE INDEX idx_comments_debate ON community_comments(debate_id, created_at DESC);
      CREATE INDEX idx_comments_parent ON community_comments(parent_id);
      CREATE INDEX idx_comments_user ON community_comments(user_id);

      CREATE TABLE comment_reactions (
        comment_id TEXT NOT NULL REFERENCES community_comments(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        value INTEGER NOT NULL DEFAULT 0,
        sticker TEXT,
        created_at TEXT NOT NULL,
        PRIMARY KEY (comment_id, user_id)
      );

      CREATE TABLE comment_reports (
        id TEXT PRIMARY KEY,
        comment_id TEXT NOT NULL REFERENCES community_comments(id) ON DELETE CASCADE,
        reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        reason TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open',
        created_at TEXT NOT NULL,
        resolved_at TEXT,
        resolved_by TEXT,
        UNIQUE (comment_id, reporter_id)
      );
      CREATE INDEX idx_reports_status ON comment_reports(status, created_at DESC);

      CREATE TABLE community_debates (
        id TEXT PRIMARY KEY,
        slug TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL DEFAULT 'general',
        side_a TEXT NOT NULL,
        side_b TEXT NOT NULL,
        created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
        official INTEGER NOT NULL DEFAULT 0,
        featured INTEGER NOT NULL DEFAULT 0,
        closes_at TEXT,
        closed_at TEXT,
        created_at TEXT NOT NULL
      );
      CREATE INDEX idx_debates_featured ON community_debates(featured, created_at DESC);

      CREATE TABLE community_debate_options (
        id TEXT PRIMARY KEY,
        debate_id TEXT NOT NULL REFERENCES community_debates(id) ON DELETE CASCADE,
        label TEXT NOT NULL,
        position INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE community_debate_votes (
        debate_id TEXT NOT NULL REFERENCES community_debates(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        option_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        PRIMARY KEY (debate_id, user_id)
      );

      CREATE TABLE community_debate_arguments (
        id TEXT PRIMARY KEY,
        debate_id TEXT NOT NULL REFERENCES community_debates(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        side TEXT NOT NULL,
        body TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'visible',
        created_at TEXT NOT NULL
      );
      CREATE INDEX idx_arguments_debate ON community_debate_arguments(debate_id, created_at DESC);

      CREATE TABLE community_requests (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        category TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'submitted',
        admin_response TEXT NOT NULL DEFAULT '',
        merged_into TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX idx_requests_status ON community_requests(status, created_at DESC);

      CREATE TABLE community_request_votes (
        request_id TEXT NOT NULL REFERENCES community_requests(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL,
        PRIMARY KEY (request_id, user_id)
      );

      CREATE TABLE community_request_follows (
        request_id TEXT NOT NULL REFERENCES community_requests(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL,
        PRIMARY KEY (request_id, user_id)
      );

      CREATE TABLE community_request_updates (
        id TEXT PRIMARY KEY,
        request_id TEXT NOT NULL REFERENCES community_requests(id) ON DELETE CASCADE,
        status TEXT NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );

      CREATE TABLE watch_rooms (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        host_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        anime_id TEXT NOT NULL,

        episode_id TEXT NOT NULL,
        title TEXT NOT NULL,
        privacy TEXT NOT NULL DEFAULT 'private',
        status TEXT NOT NULL DEFAULT 'open',
        playback TEXT NOT NULL DEFAULT '{}',
        version INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE room_members (
        room_id TEXT NOT NULL REFERENCES watch_rooms(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        joined_at TEXT NOT NULL,
        last_seen TEXT NOT NULL,
        PRIMARY KEY (room_id, user_id)
      );

      CREATE TABLE room_messages (
        id TEXT PRIMARY KEY,
        room_id TEXT NOT NULL REFERENCES watch_rooms(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        kind TEXT NOT NULL DEFAULT 'text',
        body TEXT NOT NULL DEFAULT '',
        sticker TEXT,
        created_at TEXT NOT NULL
      );
      CREATE INDEX idx_room_messages ON room_messages(room_id, created_at);

      CREATE TABLE community_feedback (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        rating INTEGER,
        status TEXT NOT NULL DEFAULT 'open',
        priority TEXT NOT NULL DEFAULT 'normal',
        assignee TEXT NOT NULL DEFAULT '',
        admin_response TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX idx_feedback_status ON community_feedback(status, created_at DESC);

      CREATE TABLE user_blocks (
        blocker_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        blocked_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL,
        PRIMARY KEY (blocker_id, blocked_id)
      );

      CREATE TABLE sticker_favorites (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        sticker_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        PRIMARY KEY (user_id, sticker_id)
      );

      CREATE TABLE community_profiles (
        user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        public INTEGER NOT NULL DEFAULT 1,
        show_library INTEGER NOT NULL DEFAULT 1,
        show_activity INTEGER NOT NULL DEFAULT 1,
        favorite_characters TEXT NOT NULL DEFAULT '[]',
        favorite_anime TEXT NOT NULL DEFAULT '[]',
        updated_at TEXT NOT NULL
      );

      INSERT OR IGNORE INTO community_debates
        (id, slug, title, description, category, side_a, side_b, official, featured, closes_at, created_at)
      VALUES
        ('debate_itachi_gojo', 'itachi-vs-gojo', 'Itachi Uchiha vs Satoru Gojo',
         'Two of anime''s most written-about powerhouses. Vote on the matchup, then argue your case in the arena. This is a community debate, not a verdict.',
         'character', 'Itachi Uchiha', 'Satoru Gojo', 1, 1, '2027-01-31T23:59:59.000Z', '2026-11-01T09:00:00.000Z'),
        ('debate_naruto_luffy', 'naruto-vs-luffy', 'Naruto Uzumaki vs Monkey D. Luffy',
         'Two shonen captains, two very different ideas of freedom. Who wins the argument?',
         'protagonist', 'Naruto Uzumaki', 'Monkey D. Luffy', 1, 1, '2027-02-28T23:59:59.000Z', '2026-11-02T09:00:00.000Z'),
        ('debate_best_antagonist', 'best-anime-antagonist', 'Best anime antagonist',
         'The villain who made the story. Pick a side, then defend it. Community opinion only.',
         'villain', 'Complex and human', 'Pure menace', 1, 0, '2027-03-31T23:59:59.000Z', '2026-11-03T09:00:00.000Z'),
        ('debate_best_storytelling', 'best-anime-storytelling', 'Which anime has the best storytelling?',
         'Frieren''s quiet patience against Attack on Titan''s escalating tragedy. Make the case.',
         'storyline', 'Frieren: Beyond Journey''s End', 'Attack on Titan', 1, 0, '2027-03-31T23:59:59.000Z', '2026-11-04T09:00:00.000Z');

      INSERT OR IGNORE INTO community_debate_options (id, debate_id, label, position) VALUES
        ('opt_itachi', 'debate_itachi_gojo', 'Itachi Uchiha', 0),
        ('opt_gojo', 'debate_itachi_gojo', 'Satoru Gojo', 1),
        ('opt_naruto', 'debate_naruto_luffy', 'Naruto Uzumaki', 0),
        ('opt_luffy', 'debate_naruto_luffy', 'Monkey D. Luffy', 1),
        ('opt_complex', 'debate_best_antagonist', 'Complex and human', 0),
        ('opt_menace', 'debate_best_antagonist', 'Pure menace', 1),
        ('opt_frieren', 'debate_best_storytelling', 'Frieren: Beyond Journey''s End', 0),
        ('opt_aot', 'debate_best_storytelling', 'Attack on Titan', 1);
    `,
  },
  {
    version: 4,
    sql: `
      CREATE TABLE owner_accounts (
        user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        granted_at TEXT NOT NULL,
        note TEXT NOT NULL DEFAULT ''
      );

      CREATE TABLE admin_sessions (
        token_hash TEXT PRIMARY KEY,
        email TEXT NOT NULL,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        ip TEXT,
        user_agent TEXT
      );
      CREATE INDEX idx_admin_sessions_expiry ON admin_sessions(expires_at);

      CREATE TABLE official_media (
        id TEXT PRIMARY KEY,
        asset_id TEXT NOT NULL UNIQUE,
        category TEXT NOT NULL CHECK (category IN ('homepage','trailer','episode','other')),
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        anime_id TEXT,
        anime_source_id TEXT,
        season_number INTEGER,
        episode_number INTEGER,
        language TEXT NOT NULL DEFAULT '',
        collection TEXT NOT NULL DEFAULT '',
        thumbnail_asset_id TEXT,
        subtitle_asset_ids TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
        license_owner TEXT NOT NULL DEFAULT '',
        license_type TEXT NOT NULL DEFAULT '',
        distribution_permission TEXT NOT NULL DEFAULT '',
        license_expiry TEXT,
        source_attribution TEXT NOT NULL DEFAULT '',
        usage_restrictions TEXT NOT NULL DEFAULT '',
        homepage_slot TEXT NOT NULL DEFAULT '',
        homepage_featured INTEGER NOT NULL DEFAULT 0,
        created_by TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX idx_official_media_status ON official_media(status, updated_at DESC);
      CREATE INDEX idx_official_media_category ON official_media(category, updated_at DESC);
      CREATE INDEX idx_official_media_anime ON official_media(anime_source_id, category);
    `,
  },
  {
    version: 5,
    sql: `
      CREATE TABLE community_character_polls (
        id TEXT PRIMARY KEY,
        anime_id INTEGER NOT NULL UNIQUE,
        anime_title TEXT NOT NULL,
        question TEXT NOT NULL DEFAULT 'Who is your favourite character?',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX idx_character_polls_anime
        ON community_character_polls(anime_id);

      CREATE TABLE community_character_poll_options (
        id TEXT PRIMARY KEY,
        poll_id TEXT NOT NULL
          REFERENCES community_character_polls(id) ON DELETE CASCADE,
        character_id INTEGER NOT NULL,
        name TEXT NOT NULL,
        image TEXT,
        role TEXT NOT NULL DEFAULT '',
        position INTEGER NOT NULL DEFAULT 0,
        UNIQUE (poll_id, character_id)
      );
      CREATE INDEX idx_character_poll_options_poll
        ON community_character_poll_options(poll_id, position);

      CREATE TABLE community_character_poll_votes (
        poll_id TEXT NOT NULL
          REFERENCES community_character_polls(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        option_id TEXT NOT NULL
          REFERENCES community_character_poll_options(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL,
        PRIMARY KEY (poll_id, user_id)
      );
      CREATE INDEX idx_character_poll_votes_option
        ON community_character_poll_votes(option_id);
    `,
  },
  {
    version: 6,
    sql: `
      ALTER TABLE community_character_polls
        ADD COLUMN closed INTEGER NOT NULL DEFAULT 0;
    `,
  },
]

function migrate() {
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)')
  const applied = new Set(
    db.prepare('SELECT version FROM schema_migrations').all().map((row) => Number(row.version)),
  )
  for (const migration of MIGRATIONS) {
    if (applied.has(migration.version)) continue
    db.exec('BEGIN')
    try {
      db.exec(migration.sql)
      db.prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)').run(
        migration.version,
        new Date().toISOString(),
      )
      db.exec('COMMIT')
      console.log(`[aniora] applied database migration ${migration.version}`)
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
}

migrate()

export const nowIso = () => new Date().toISOString()
export const newId = (prefix) => `${prefix}_${crypto.randomBytes(10).toString('hex')}`

/* -------------------------------------------------------------------------- */
/* Passwords                                                                 */
/* -------------------------------------------------------------------------- */

const hashPassword = (password, salt) =>
  crypto.scryptSync(String(password), salt, 64).toString('hex')

export function passwordRecord(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  return { salt, hash: hashPassword(password, salt) }
}

export function verifyPassword(password, salt, hash) {
  if (!hash || !salt) return false
  const candidate = Buffer.from(hashPassword(password, salt), 'hex')
  const expected = Buffer.from(hash, 'hex')
  if (candidate.length !== expected.length) return false
  return crypto.timingSafeEqual(candidate, expected)
}

/* -------------------------------------------------------------------------- */
/* Users                                                                     */
/* -------------------------------------------------------------------------- */

const userRow = (row) =>
  row
    ? {
        id: row.id,
        email: row.email,
        name: row.name,
        role: row.role,
        avatar: row.avatar,
        bio: row.bio,
        provider: row.provider,
        createdAt: row.created_at,
        onboardingStatus: row.onboarding_status ?? null,
        onboardingCompletedAt: row.onboarding_completed_at ?? null,
      }
    : null

export function findUserByEmail(email) {
  return db.prepare('SELECT * FROM users WHERE lower(email) = lower(?)').get(String(email || '')) || null
}

export function findUserById(id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(String(id || '')) || null
}

export function isOwnerAccount(userId) {
  if (!userId) return false
  return Boolean(db.prepare('SELECT 1 FROM owner_accounts WHERE user_id = ?').get(String(userId)))
}

export function ownerCount() {
  return Number(db.prepare('SELECT COUNT(*) AS n FROM owner_accounts').get().n)
}

export function ownerAccounts() {
  return db
    .prepare(
      `SELECT u.id, u.email, u.name, u.role, o.granted_at
       FROM owner_accounts o JOIN users u ON u.id = o.user_id
       ORDER BY o.granted_at`,
    )
    .all()
    .map((row) => ({ id: row.id, email: row.email, name: row.name, role: row.role, grantedAt: row.granted_at }))
}

export function grantOwnerAccount(userId, note = '') {
  if (!findUserById(userId)) return false
  db.prepare(
    'INSERT INTO owner_accounts (user_id, granted_at, note) VALUES (?, ?, ?) ON CONFLICT(user_id) DO NOTHING',
  ).run(userId, nowIso(), String(note || '').slice(0, 240))
  return true
}

export function revokeOwnerAccount(userId) {
  db.prepare('DELETE FROM owner_accounts WHERE user_id = ?').run(String(userId))
}

export function setUserPassword(userId, password) {
  if (!findUserById(userId)) return false
  const record = passwordRecord(password)
  db.prepare('UPDATE users SET password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?').run(
    record.hash,
    record.salt,
    nowIso(),
    userId,
  )
  destroyAllSessions(userId)
  return true
}

export function setUserRole(userId, role) {
  if (!['user', 'admin'].includes(role)) return false
  db.prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ?').run(role, nowIso(), userId)
  return true
}

export function publicUser(row) {
  const user = userRow(row)
  if (user && isOwnerAccount(user.id)) user.role = 'owner'
  return user
}

export function createUser({ email, password, name, role = 'user', provider = 'password' }) {
  const id = newId('usr')
  const at = nowIso()
  const record = password ? passwordRecord(password) : { hash: null, salt: null }
  db.prepare(
    `INSERT INTO users (id, email, name, password_hash, password_salt, role, avatar, bio, provider, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, '', ?, ?, ?)`,
  ).run(id, email.trim().toLowerCase(), name.trim(), record.hash, record.salt, role, provider, at, at)
  return findUserById(id)
}

export function updateUserProfile(id, patch) {
  const user = findUserById(id)
  if (!user) return null
  const name = typeof patch.name === 'string' && patch.name.trim() ? patch.name.trim().slice(0, 80) : user.name
  const bio = typeof patch.bio === 'string' ? patch.bio.trim().slice(0, 280) : user.bio
  const avatar = Number.isFinite(Number(patch.avatar)) ? Math.max(0, Math.min(7, Number(patch.avatar))) : user.avatar
  db.prepare('UPDATE users SET name = ?, bio = ?, avatar = ?, updated_at = ? WHERE id = ?').run(
    name,
    bio,
    avatar,
    nowIso(),
    id,
  )
  return findUserById(id)
}

/** Optional: an operator can be promoted into the user table via env. */

export function ensureEnvAdmin() {
  const email = process.env.ANIORA_ADMIN_EMAIL
  const password = process.env.ANIORA_ADMIN_PASSWORD
  const resetPassword = process.env.ANIORA_ADMIN_RESET_PASSWORD

  if (!email) return

  const existing = findUserByEmail(email)

  if (existing) {
    if (existing.role !== 'admin') {
      db.prepare('UPDATE users SET role = ? WHERE id = ?').run('admin', existing.id)
    }

    if (resetPassword) {
      setUserPassword(existing.id, resetPassword)
      console.log('[aniora] Admin password reset from deployment environment.')
    }

    return
  }

  if (!password) return

  createUser({ email, password, name: 'ANIORA Operator', role: 'admin' })
}

ensureEnvAdmin()

/* -------------------------------------------------------------------------- */
/* Sessions                                                                  */
/* -------------------------------------------------------------------------- */

const SESSION_DAYS = 30

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex')

export function issueSession(userId, ip, userAgent) {
  const token = crypto.randomBytes(32).toString('base64url')
  const expires = new Date(Date.now() + SESSION_DAYS * 86400 * 1000).toISOString()
  db.prepare(
    'INSERT INTO sessions (token_hash, user_id, created_at, expires_at, ip, user_agent) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(hashToken(token), userId, nowIso(), expires, ip || null, (userAgent || '').slice(0, 240) || null)
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(nowIso())
  return { token, expires, maxAge: SESSION_DAYS * 86400 }
}

export function userForToken(token) {
  if (!token) return null
  const row = db
    .prepare(
      `SELECT u.*, s.expires_at FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(hashToken(token), nowIso())
  return row || null
}

export function destroyUserSession(token) {
  if (!token) return
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token))
}

export function destroyAllSessions(userId) {
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId)
}

/* -------------------------------------------------------------------------- */
/* Password reset                                                            */
/* -------------------------------------------------------------------------- */

export function createPasswordReset(userId) {
  const token = crypto.randomBytes(24).toString('base64url')
  const expires = new Date(Date.now() + 1000 * 60 * 30).toISOString()
  db.prepare('INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(
    hashToken(token),
    userId,
    expires,
  )
  return token
}

export function consumePasswordReset(token, password) {
  const row = db
    .prepare('SELECT * FROM password_resets WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?')
    .get(hashToken(token), nowIso())
  if (!row) return null
  const record = passwordRecord(password)
  db.prepare('UPDATE users SET password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?').run(
    record.hash,
    record.salt,
    nowIso(),
    row.user_id,
  )
  db.prepare('UPDATE password_resets SET used_at = ? WHERE token_hash = ?').run(nowIso(), row.token_hash)
  destroyAllSessions(row.user_id)
  return findUserById(row.user_id)
}

/* -------------------------------------------------------------------------- */
/* Library / preferences / progress                                          */
/* -------------------------------------------------------------------------- */

const parseGenres = (value) => {
  try {
    const parsed = JSON.parse(value || '[]')
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string') : []
  } catch {
    return []
  }
}

const entryFromRow = (row) => ({
  id: row.anime_id,
  title: row.title,
  cover: row.cover,
  banner: row.banner,
  color: row.color,
  episodes: row.episodes,
  duration: row.duration,
  progress: row.progress,
  status: row.status,
  favorite: Boolean(row.favorite),
  rating: row.rating,
  genres: parseGenres(row.genres),
  year: row.year,
  addedAt: row.added_at,
  updatedAt: row.updated_at,
  lastEpisodeAt: row.last_episode_at,
})

export function libraryFor(userId) {
  return db
    .prepare('SELECT * FROM library_entries WHERE user_id = ? ORDER BY updated_at DESC')
    .all(userId)
    .map(entryFromRow)
}

const STATUSES = new Set(['watching', 'completed', 'planned', 'onhold', 'dropped'])

function saneEntry(input, userId) {
  if (!input || !Number.isFinite(Number(input.id))) return null
  const id = Number(input.id)
  const status = STATUSES.has(input.status) ? input.status : 'planned'
  const progress = Math.max(0, Math.min(99999, Math.round(Number(input.progress) || 0)))
  const episodes = Number.isFinite(Number(input.episodes)) ? Number(input.episodes) : null
  return {
    user_id: userId,
    anime_id: id,
    title: String(input.title || `Anime ${id}`).slice(0, 240),
    cover: String(input.cover || ''),
    banner: input.banner ? String(input.banner) : null,
    color: input.color ? String(input.color) : null,
    episodes,
    duration: Number.isFinite(Number(input.duration)) ? Number(input.duration) : null,
    progress,
    status,
    favorite: input.favorite ? 1 : 0,
    rating: Number.isFinite(Number(input.rating)) ? Math.max(1, Math.min(10, Number(input.rating))) : null,
    genres: JSON.stringify(Array.isArray(input.genres) ? input.genres.slice(0, 20) : []),
    year: Number.isFinite(Number(input.year)) ? Number(input.year) : null,
    added_at: Number(input.addedAt) || Date.now(),
    updated_at: Number(input.updatedAt) || Date.now(),
    last_episode_at: Number.isFinite(Number(input.lastEpisodeAt)) ? Number(input.lastEpisodeAt) : null,
  }
}

const upsertEntry = db.prepare(`
  INSERT INTO library_entries
    (user_id, anime_id, title, cover, banner, color, episodes, duration, progress, status, favorite, rating, genres, year, added_at, updated_at, last_episode_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(user_id, anime_id) DO UPDATE SET
    title = excluded.title,
    cover = excluded.cover,
    banner = excluded.banner,
    color = excluded.color,
    episodes = excluded.episodes,
    duration = excluded.duration,
    progress = excluded.progress,
    status = excluded.status,
    favorite = excluded.favorite,
    rating = excluded.rating,
    genres = excluded.genres,
    year = excluded.year,
    updated_at = excluded.updated_at,
    last_episode_at = excluded.last_episode_at
  WHERE excluded.updated_at >= library_entries.updated_at
`)

/** Merge local and server shelves by anime id, newest update wins. */
export function mergeLibrary(userId, entries) {
  if (!Array.isArray(entries)) return { merged: libraryFor(userId), rejected: 0 }
  let rejected = 0
  db.exec('BEGIN')
  try {
    for (const raw of entries.slice(0, 2000)) {
      const entry = saneEntry(raw, userId)
      if (!entry) {
        rejected += 1
        continue
      }
      upsertEntry.run(
        entry.user_id,
        entry.anime_id,
        entry.title,
        entry.cover,
        entry.banner,
        entry.color,
        entry.episodes,
        entry.duration,
        entry.progress,
        entry.status,
        entry.favorite,
        entry.rating,
        entry.genres,
        entry.year,
        entry.added_at,
        entry.updated_at,
        entry.last_episode_at,
      )
    }
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
  return { merged: libraryFor(userId), rejected }
}

export function deleteLibraryEntry(userId, animeId) {
  db.prepare('DELETE FROM library_entries WHERE user_id = ? AND anime_id = ?').run(userId, Number(animeId))
}

export function preferencesFor(userId) {
  const row = db.prepare('SELECT data FROM preferences WHERE user_id = ?').get(userId)
  if (!row) return null
  try {
    return JSON.parse(row.data)
  } catch {
    return null
  }
}

export function savePreferences(userId, data) {
  db.prepare(
    `INSERT INTO preferences (user_id, data, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
  ).run(userId, JSON.stringify(data && typeof data === 'object' ? data : {}), nowIso())
}

export function saveWatchProgress(userId, body) {
  const animeId = Number(body.animeId)
  const episode = Number(body.episodeNumber)
  if (!Number.isFinite(animeId) || !Number.isFinite(episode)) return null
  db.prepare(
    `INSERT INTO watch_progress (user_id, anime_id, episode_number, position, duration, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, anime_id) DO UPDATE SET
       episode_number = excluded.episode_number,
       position = excluded.position,
       duration = excluded.duration,
       updated_at = excluded.updated_at`,
  ).run(userId, animeId, episode, Number(body.position) || 0, Number(body.duration) || 0, nowIso())
  return watchProgressFor(userId).find((row) => row.animeId === animeId) || null
}

export function watchProgressFor(userId) {
  return db
    .prepare('SELECT * FROM watch_progress WHERE user_id = ? ORDER BY updated_at DESC')
    .all(userId)
    .map((row) => ({
      animeId: row.anime_id,
      episodeNumber: row.episode_number,
      position: row.position,
      duration: row.duration,
      updatedAt: row.updated_at,
    }))
}

export function bootstrap(userId) {
  const user = publicUser(findUserById(userId))
  if (!user) return null
  return {
    user,
    library: libraryFor(userId),
    preferences: preferencesFor(userId),
    progress: watchProgressFor(userId),
  }
}

const ONBOARDING_STATES = new Set(['completed', 'skipped'])

/** Per-account onboarding state, so the welcome screen is never repeated. */
export function onboardingFor(userId) {
  const row = findUserById(userId)
  if (!row) return null
  return {
    status: row.onboarding_status ?? null,
    completedAt: row.onboarding_completed_at ?? null,
  }
}

export function saveOnboarding(userId, status) {
  if (!ONBOARDING_STATES.has(status)) return null
  const at = nowIso()
  db.prepare(
    'UPDATE users SET onboarding_status = ?, onboarding_completed_at = ?, updated_at = ? WHERE id = ?',
  ).run(status, at, at, userId)
  return onboardingFor(userId)
}

export function userCount() {
  return Number(db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'user'").get().n)
}

export function closeDb() {
  try {
    db.close()
  } catch {
    /* already closed */
  }
}
