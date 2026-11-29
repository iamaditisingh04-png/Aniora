import crypto from 'node:crypto'
import { db, findUserById, nowIso, newId, publicUser } from './db.mjs'
import { addAudit, findAnime, getContent } from './store.mjs'

/* -------------------------------------------------------------------------- */
/* Catalogues and limits                                                     */
/* -------------------------------------------------------------------------- */

export const STICKERS = [
  { id: 'hype-fire', name: 'On Fire', category: 'Hype', glyph: '🔥', color: 'from-orange-500/40 to-red-600/20' },
  { id: 'hype-star', name: 'Star Turn', category: 'Hype', glyph: '✦', color: 'from-amber-300/40 to-yellow-600/20' },
  { id: 'hype-bolt', name: 'Thunderclap', category: 'Hype', glyph: '⚡', color: 'from-yellow-300/40 to-amber-600/20' },
  { id: 'funny-lol', name: 'Actually Laughing', category: 'Funny', glyph: '☺', color: 'from-lime-300/30 to-emerald-600/20' },
  { id: 'funny-clown', name: 'Clownery', category: 'Funny', glyph: '✷', color: 'from-pink-400/30 to-fuchsia-700/20' },
  { id: 'funny-popcorn', name: 'Popcorn', category: 'Funny', glyph: '◍', color: 'from-amber-200/30 to-orange-500/20' },
  { id: 'emotional-heart', name: 'Heartache', category: 'Emotional', glyph: '♥', color: 'from-rose-400/40 to-pink-700/20' },
  { id: 'emotional-tears', name: 'Silent Tears', category: 'Emotional', glyph: '◌', color: 'from-sky-300/30 to-indigo-600/20' },
  { id: 'emotional-hug', name: 'Hug', category: 'Emotional', glyph: '❋', color: 'from-violet-300/30 to-purple-700/20' },
  { id: 'shocked-eye', name: 'No Way', category: 'Shocked', glyph: '◉', color: 'from-cyan-300/30 to-blue-700/20' },
  { id: 'shocked-bolt', name: 'Cold Shock', category: 'Shocked', glyph: '❄', color: 'from-slate-200/30 to-cyan-700/20' },
  { id: 'sad-rain', name: 'Rain Scene', category: 'Sad', glyph: '☂', color: 'from-blue-400/30 to-slate-700/20' },
  { id: 'sad-wilt', name: 'Wilted', category: 'Sad', glyph: '❀', color: 'from-stone-300/20 to-stone-700/30' },
  { id: 'legend-crown', name: 'Crown', category: 'Legendary', glyph: '♛', color: 'from-amber-300/40 to-yellow-800/20' },
  { id: 'legend-aura', name: 'Aura', category: 'Legendary', glyph: '❂', color: 'from-lav/50 to-purple-900/30' },
  { id: 'legend-goat', name: 'GOAT', category: 'Legendary', glyph: '✧', color: 'from-white/30 to-slate-600/20' },
]
export const STICKER_IDS = new Set(STICKERS.map((sticker) => sticker.id))

const REQUEST_CATEGORIES = new Set([
  'anime',
  'season',
  'episode',
  'subtitles',
  'recommendation',
  'feature',
  'correction',
])
const REQUEST_STATUSES = new Set(['submitted', 'review', 'planned', 'in_progress', 'completed', 'declined', 'merged'])
const FEEDBACK_TYPES = new Set(['bug', 'feature', 'metadata', 'general'])
const FEEDBACK_STATUSES = new Set(['open', 'triaged', 'planned', 'resolved', 'declined'])
const FEEDBACK_PRIORITIES = new Set(['low', 'normal', 'high', 'critical'])
const DEBATE_CATEGORIES = new Set(['character', 'protagonist', 'villain', 'storyline', 'general'])
const COMMENT_MAX_DEPTH = 3

/* -------------------------------------------------------------------------- */
/* Rate limits                                                               */
/* -------------------------------------------------------------------------- */

const buckets = new Map()
function allow(key, limit, windowMs) {
  const now = Date.now()
  const list = (buckets.get(key) || []).filter((at) => now - at < windowMs)
  if (list.length >= limit) return false
  list.push(now)
  buckets.set(key, list)
  return true
}

function slugify(value) {
  return String(value)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70)
}

const parseJson = (value, fallback) => {
  try {
    const parsed = JSON.parse(value || '')
    return parsed ?? fallback
  } catch {
    return fallback
  }
}

const userMini = (row) => ({
  id: row.id,
  name: row.name,
  avatar: row.avatar ?? 0,
  role: row.role ?? 'user',
})

const blockedBy = (userId) =>
  userId
    ? db.prepare('SELECT blocked_id FROM user_blocks WHERE blocker_id = ?').all(userId).map((row) => row.blocked_id)
    : []

/* -------------------------------------------------------------------------- */
/* Comments                                                                  */
/* -------------------------------------------------------------------------- */

function targetOf(body) {
  if (body.episodeId) {
    return {
      animeId: body.animeId ? String(body.animeId).slice(0, 60) : null,
      episodeId: String(body.episodeId).slice(0, 80),
      debateId: null,
    }
  }
  if (body.animeId) return { animeId: String(body.animeId).slice(0, 60), episodeId: null, debateId: null }
  if (body.debateId) return { animeId: null, episodeId: null, debateId: String(body.debateId).slice(0, 60) }
  return null
}

function commentThreads({ animeId, episodeId, debateId }, viewerId) {
  let where = "c.status IN ('visible', 'deleted')"
  const params = []
  if (episodeId) {
    where += ' AND c.episode_id = ?'
    params.push(episodeId)
  } else if (animeId) {
    where += ' AND c.anime_id = ? AND c.episode_id IS NULL'
    params.push(animeId)
  } else if (debateId) {
    where += ' AND c.debate_id = ?'
    params.push(debateId)
  } else {
    return []
  }
  const blocked = blockedBy(viewerId)
  const rows = db
    .prepare(
      `SELECT c.*, u.name, u.avatar, u.role,
        COALESCE(SUM(r.value), 0) AS score,
        (SELECT COUNT(*) FROM community_comments rc WHERE rc.parent_id = c.id AND rc.status = 'visible') AS reply_count
       FROM community_comments c
       JOIN users u ON u.id = c.user_id
       LEFT JOIN comment_reactions r ON r.comment_id = c.id
       WHERE ${where}
       GROUP BY c.id
       ORDER BY c.created_at ASC`,
    )
    .all(...params)
  const visible = rows.filter((row) => !blocked.includes(row.user_id))
  const ids = visible.map((row) => row.id)
  const mine = new Map()
  if (viewerId && ids.length) {
    const placeholders = ids.map(() => '?').join(',')
    for (const row of db
      .prepare(`SELECT * FROM comment_reactions WHERE user_id = ? AND comment_id IN (${placeholders})`)
      .all(viewerId, ...ids)) {
      mine.set(row.comment_id, row)
    }
  }
  const map = new Map()
  const badgeCache = new Map()
  const topBadge = (userId) => {
    if (!badgeCache.has(userId)) badgeCache.set(userId, badgesFor(userId)[0]?.label || null)
    return badgeCache.get(userId)
  }
  for (const row of visible) {
    const reaction = mine.get(row.id)
    map.set(row.id, {
      id: row.id,
      body: row.status === 'deleted' ? '[removed]' : row.body,
      spoiler: Boolean(row.spoiler),
      pinned: Boolean(row.pinned),
      status: row.status,
      createdAt: row.created_at,
      editedAt: row.edited_at,
      user: {
        id: row.user_id,
        name: row.name,
        avatar: row.avatar,
        role: row.role,
        badge: row.role === 'admin' ? null : topBadge(row.user_id),
      },
      score: Number(row.score) || 0,
      replyCount: Number(row.reply_count) || 0,
      myReaction: reaction ? { value: reaction.value, sticker: reaction.sticker } : null,
      children: [],
    })
  }
  const roots = []
  for (const row of visible) {
    const node = map.get(row.id)
    if (row.parent_id && map.has(row.parent_id)) map.get(row.parent_id).children.push(node)
    else roots.push(node)
  }
  return roots
}

function commentSort(threads, sort) {
  if (sort === 'top') threads.sort((a, b) => b.score - a.score || b.createdAt.localeCompare(a.createdAt))
  else if (sort === 'discussed') threads.sort((a, b) => b.replyCount - a.replyCount)
  else threads.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  threads.sort((a, b) => Number(b.pinned) - Number(a.pinned))
  for (const thread of threads) {
    thread.children.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  }
  return threads
}

function depthOf(commentId) {
  let depth = 1
  let current = commentId
  for (let i = 0; i < 10; i += 1) {
    const row = db.prepare('SELECT parent_id FROM community_comments WHERE id = ?').get(current)
    if (!row || !row.parent_id) break
    depth += 1
    current = row.parent_id
  }
  return depth
}

function commentStats(target) {
  const clauses = []
  const params = []
  if (target.episodeId) {
    clauses.push('episode_id = ?')
    params.push(target.episodeId)
  } else if (target.animeId) {
    clauses.push('anime_id = ?', 'episode_id IS NULL')
    params.push(target.animeId)
  }
  if (target.debateId) {
    clauses.push('debate_id = ?')
    params.push(target.debateId)
  }
  const row = db
    .prepare(`SELECT COUNT(*) n FROM community_comments WHERE status = 'visible' AND ${clauses.join(' AND ')}`)
    .get(...params)
  return Number(row.n) || 0
}

/* -------------------------------------------------------------------------- */
/* Debates                                                                   */
/* -------------------------------------------------------------------------- */

function debateRow(row, viewerId) {
  const options = db
    .prepare(
      `SELECT o.id, o.label, o.position,
        (SELECT COUNT(*) FROM community_debate_votes v WHERE v.option_id = o.id) AS votes
       FROM community_debate_options o WHERE o.debate_id = ? ORDER BY o.position ASC`,
    )
    .all(row.id)
  const argumentCount = Number(
    db
      .prepare("SELECT COUNT(*) n FROM community_debate_arguments WHERE debate_id = ? AND status = 'visible'")
      .get(row.id).n,
  )
  const myVote = viewerId
    ? db.prepare('SELECT option_id FROM community_debate_votes WHERE debate_id = ? AND user_id = ?').get(row.id, viewerId)
    : null
  const totalVotes = options.reduce((sum, option) => sum + Number(option.votes), 0)
  const closed = Boolean(row.closed_at) || (row.closes_at ? new Date(row.closes_at).getTime() < Date.now() : false)
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    category: row.category,
    sideA: row.side_a,
    sideB: row.side_b,
    official: Boolean(row.official),
    featured: Boolean(row.featured),
    closesAt: row.closes_at,
    closed,
    createdAt: row.created_at,
    options: options.map((option) => ({ ...option, votes: Number(option.votes) })),
    totalVotes,
    argumentCount,
    commentCount: Number(
      db
        .prepare("SELECT COUNT(*) n FROM community_comments WHERE debate_id = ? AND status = 'visible'")
        .get(row.id).n,
    ),
    myVote: myVote ? myVote.option_id : null,
  }
}

function findDebate(key) {
  return (
    db.prepare('SELECT * FROM community_debates WHERE slug = ? OR id = ?').get(key, key) || null
  )
}


/* -------------------------------------------------------------------------- */
/* Anime character polls                                                     */
/* -------------------------------------------------------------------------- */

async function ensureCharacterPoll(animeId) {
  let poll = db.prepare('SELECT * FROM community_character_polls WHERE anime_id = ?').get(animeId)
  if (poll) {
    // A poll row can exist without options if an earlier AniList fetch was
    // interrupted. Repair it instead of serving a permanently empty poll.
    const optionCount = db
      .prepare('SELECT COUNT(*) AS n FROM community_character_poll_options WHERE poll_id = ?')
      .get(poll.id)
    if (Number(optionCount?.n) > 0) return poll
  }

  const response = await fetch('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      query: `
        query CharacterPollAnime($id: Int) {
          Media(id: $id, type: ANIME) {
            id
            title { english romaji }
            characters(sort: ROLE, perPage: 24) {
              edges {
                id
                role
                node {
                  id
                  name { full }
                  image { large medium }
                }
              }
            }
          }
        }
      `,
      variables: { id: animeId },
    }),
    signal: AbortSignal.timeout(10000),
  })

  if (!response.ok) {
    const error = new Error('Character data is temporarily unavailable.')
    error.status = response.status === 429 ? 503 : 502
    throw error
  }

  const payload = await response.json()
  const media = payload?.data?.Media
  const edges = media?.characters?.edges
  if (!media || !Array.isArray(edges) || edges.length === 0) return null

  const title = String(media.title?.english || media.title?.romaji || `Anime ${animeId}`).slice(0, 240)
  const at = nowIso()
  const pollId = newId('cpoll')

  db.exec('BEGIN')
  try {
    db.prepare(`
      INSERT OR IGNORE INTO community_character_polls
        (id, anime_id, anime_title, question, created_at, updated_at)
      VALUES (?, ?, ?, 'Who is your favourite character?', ?, ?)
    `).run(pollId, animeId, title, at, at)

    poll = db.prepare('SELECT * FROM community_character_polls WHERE anime_id = ?').get(animeId)
    if (poll) {
      const insertOption = db.prepare(`
        INSERT OR IGNORE INTO community_character_poll_options
          (id, poll_id, character_id, name, image, role, position)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)

      edges.slice(0, 24).forEach((edge, index) => {
        const character = edge?.node
        const characterId = Number(character?.id)
        const name = String(character?.name?.full || '').trim().slice(0, 120)
        if (!Number.isSafeInteger(characterId) || characterId <= 0 || !name) return

        const candidateImage = character?.image?.large || character?.image?.medium || null
        const image = typeof candidateImage === 'string' &&
          /^https:\/\/[^/]+/i.test(candidateImage)
          ? candidateImage.slice(0, 1000)
          : null

        insertOption.run(
          newId('copt'),
          poll.id,
          characterId,
          name,
          image,
          String(edge?.role || '').slice(0, 40),
          index,
        )
      })
    }
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }

  return poll
}

function characterPollRow(poll, viewerId) {
  if (!poll) return null

  const options = db.prepare(`
    SELECT o.id, o.character_id, o.name, o.image, o.role, o.position,
      (SELECT COUNT(*) FROM community_character_poll_votes v WHERE v.option_id = o.id) AS votes
    FROM community_character_poll_options o
    WHERE o.poll_id = ?
    ORDER BY o.position ASC
  `).all(poll.id)

  const totalVotes = options.reduce((sum, option) => sum + Number(option.votes), 0)
  const myVote = viewerId
    ? db.prepare(
        'SELECT option_id FROM community_character_poll_votes WHERE poll_id = ? AND user_id = ?',
      ).get(poll.id, viewerId)
    : null

  return {
    id: poll.id,
    animeId: Number(poll.anime_id),
    animeTitle: poll.anime_title,
    question: poll.question,
    closed: Boolean(poll.closed),
    createdAt: poll.created_at,
    updatedAt: poll.updated_at,
    options: options.map((option) => {
      const votes = Number(option.votes)
      return {
        id: option.id,
        characterId: Number(option.character_id),
        name: option.name,
        image: option.image,
        role: option.role,
        votes,
        percentage: totalVotes ? Math.round((votes / totalVotes) * 100) : 0,
      }
    }),
    totalVotes,
    myVote: myVote?.option_id || null,
  }
}

function normalizePollOptions(value) {
  if (!Array.isArray(value)) return []
  const used = new Set()
  return value
    .slice(0, 16)
    .map((entry, index) => {
      const name = String(entry?.name || entry?.label || '').trim().slice(0, 120)
      if (!name) return null
      const provided = Number(entry?.characterId)
      let characterId =
        Number.isSafeInteger(provided) && provided > 0 ? provided : -(index + 1)
      while (used.has(characterId)) characterId -= 1000
      used.add(characterId)
      const rawImage = typeof entry?.image === 'string' ? entry.image.trim() : ''
      return {
        name,
        characterId,
        image: /^https:\/\//i.test(rawImage) ? rawImage.slice(0, 1000) : null,
        role: String(entry?.role || '').trim().slice(0, 40),
        position: index,
      }
    })
    .filter(Boolean)
}

/* -------------------------------------------------------------------------- */
/* Requests and feedback                                                     */
/* -------------------------------------------------------------------------- */

const REQUEST_STATUS_LABEL = {
  submitted: 'Submitted',
  review: 'Under Review',
  planned: 'Planned',
  in_progress: 'In Progress',
  completed: 'Completed',
  declined: 'Declined',
  merged: 'Merged',
}

function requestRow(row, viewerId) {
  const votes = Number(
    db.prepare('SELECT COUNT(*) n FROM community_request_votes WHERE request_id = ?').get(row.id).n,
  )
  const followed = viewerId
    ? Boolean(
        db
          .prepare('SELECT 1 FROM community_request_follows WHERE request_id = ? AND user_id = ?')
          .get(row.id, viewerId),
      )
    : false
  const voted = viewerId
    ? Boolean(
        db.prepare('SELECT 1 FROM community_request_votes WHERE request_id = ? AND user_id = ?').get(row.id, viewerId),
      )
    : false
  const author = findUserById(row.user_id)
  return {
    id: row.id,
    category: row.category,
    title: row.title,
    description: row.description,
    status: row.status,
    statusLabel: REQUEST_STATUS_LABEL[row.status] || row.status,
    adminResponse: row.admin_response,
    mergedInto: row.merged_into,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    votes,
    voted,
    followed,
    user: author ? userMini(author) : { id: row.user_id, name: 'Former member', avatar: 0 },
    updates: db
      .prepare('SELECT status, note, created_at FROM community_request_updates WHERE request_id = ? ORDER BY created_at DESC')
      .all(row.id)
      .map((update) => ({ status: update.status, note: update.note, createdAt: update.created_at })),
  }
}

/* -------------------------------------------------------------------------- */
/* Badges                                                                    */
/* -------------------------------------------------------------------------- */

function badgesFor(userId) {
  const count = (sql, ...params) => Number(db.prepare(sql).get(userId, ...params).n) || 0
  const comments = count("SELECT COUNT(*) n FROM community_comments WHERE user_id = ? AND status = 'visible'")
  const argumentCount = count("SELECT COUNT(*) n FROM community_debate_arguments WHERE user_id = ? AND status = 'visible'")
  const votes = count('SELECT COUNT(*) n FROM community_debate_votes WHERE user_id = ?')
  const requests = count('SELECT COUNT(*) n FROM community_requests WHERE user_id = ?')
  const hosted = count('SELECT COUNT(*) n FROM watch_rooms WHERE host_id = ?')
  const stickerFavorites = count('SELECT COUNT(*) n FROM sticker_favorites WHERE user_id = ?')
  const completed = count("SELECT COUNT(*) n FROM library_entries WHERE user_id = ? AND status = 'completed'")
  const badges = []
  if (comments >= 1) badges.push({ id: 'first-word', label: 'First Word', line: 'Joined a discussion.' })
  if (argumentCount >= 3) badges.push({ id: 'orator', label: 'Orator', line: 'Made three debate arguments.' })
  if (votes >= 3) badges.push({ id: 'arena-regular', label: 'Arena Regular', line: 'Voted in three debates.' })
  if (completed >= 5) badges.push({ id: 'tastemaker', label: 'Tastemaker', line: 'Completed five titles.' })
  if (hosted >= 1) badges.push({ id: 'host', label: 'Host', line: 'Opened a Watch Together room.' })
  if (requests >= 1) badges.push({ id: 'signal', label: 'Signal', line: 'Filed a request for the archive.' })
  if (stickerFavorites >= 3) badges.push({ id: 'collector', label: 'Collector', line: 'Saved three stickers to their book.' })
  return badges
}

/* -------------------------------------------------------------------------- */
/* Router                                                                    */
/* -------------------------------------------------------------------------- */

export async function handleCommunity(req, res, ctx) {
  const { pathname, method, url, send, noContent, readJson, cleanString, userSession, isAdmin } = ctx
  const raw = pathname
  if (!raw.startsWith('/api/community/') && !raw.startsWith('/api/admin/community')) return false

  const sessionUser = userSession()
  const viewerId = sessionUser ? sessionUser.id : null
  const body = async () => await readJson(req)
  const needAuth = () => {
    if (!sessionUser) {
      send(res, 401, { error: 'Sign in to join the community.' })
      return false
    }
    return true
  }
  const needAdmin = () => {
    if (!isAdmin()) {
      send(res, 401, { error: 'Administrator session required.' })
      return false
    }
    return true
  }

  try {

    /* -------------------------- character polls --------------------------- */
    const characterPollMatch = /^\/api\/community\/character-polls\/(\d+)(?:\/(vote))?$/.exec(pathname)
    if (characterPollMatch) {
      const animeId = Number(characterPollMatch[1])
      const action = characterPollMatch[2] || null
      if (!Number.isSafeInteger(animeId) || animeId <= 0) {
        return send(res, 400, { error: 'A valid anime ID is required.' }), true
      }

      if (!action && method === 'GET') {
        if (!allow(`character-poll-read:${animeId}`, 20, 60 * 1000)) {
          return send(res, 429, { error: 'Please wait before refreshing this poll.' }), true
        }
        const poll = await ensureCharacterPoll(animeId)
        return send(res, 200, { poll: characterPollRow(poll, viewerId) }), true
      }

      if (action === 'vote' && method === 'POST') {
        if (!needAuth()) return true
        if (!allow(`character-poll-vote:${viewerId}`, 20, 60 * 1000)) {
          return send(res, 429, { error: 'You are voting too quickly. Please try again shortly.' }), true
        }

        const poll = await ensureCharacterPoll(animeId)
        if (!poll) return send(res, 404, { error: 'No character poll is available for this anime yet.' }), true
        if (poll.closed) return send(res, 409, { error: 'This character poll is closed.' }), true

        const input = await body()
        const optionId = String(input.optionId || '')
        const option = db.prepare(
          'SELECT id FROM community_character_poll_options WHERE id = ? AND poll_id = ?',
        ).get(optionId, poll.id)

        if (!option) return send(res, 400, { error: 'Choose a character from this poll.' }), true

        db.prepare(`
          INSERT INTO community_character_poll_votes (poll_id, user_id, option_id, created_at)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(poll_id, user_id) DO UPDATE SET
            option_id = excluded.option_id,
            created_at = excluded.created_at
        `).run(poll.id, viewerId, option.id, nowIso())

        return send(res, 200, { poll: characterPollRow(poll, viewerId), voted: true }), true
      }
    }

    /* ------------------------------- overview ------------------------------ */
    if (pathname === '/api/community/overview' && method === 'GET') {
      const count = (sql) => Number(db.prepare(sql).get().n) || 0
      return (
        send(res, 200, {
          stats: {
            comments: count("SELECT COUNT(*) n FROM community_comments WHERE status = 'visible'"),
            debates: count('SELECT COUNT(*) n FROM community_debates'),
            openDebates: count('SELECT COUNT(*) n FROM community_debates WHERE closed_at IS NULL'),
            requests: count('SELECT COUNT(*) n FROM community_requests'),
            feedback: count('SELECT COUNT(*) n FROM community_feedback'),
            rooms: count("SELECT COUNT(*) n FROM watch_rooms WHERE status = 'open'"),
          },
          recentComments: db
            .prepare(
              `SELECT c.id, c.anime_id, c.episode_id, c.debate_id, c.body, c.spoiler, c.created_at,
                u.name, u.avatar, d.slug AS debate_slug, d.title AS debate_title
               FROM community_comments c
               JOIN users u ON u.id = c.user_id
               LEFT JOIN community_debates d ON d.id = c.debate_id
               WHERE c.status = 'visible' AND c.parent_id IS NULL
               ORDER BY c.created_at DESC LIMIT 6`,
            )
            .all()
            .map((row) => ({
              id: row.id,
              animeId: row.anime_id,
              episodeId: row.episode_id,
              debateSlug: row.debate_slug,
              title: row.debate_title || (row.anime_id ? `Anime #${row.anime_id}` : 'Discussion'),
              excerpt: row.body.slice(0, 180),
              spoiler: Boolean(row.spoiler),
              createdAt: row.created_at,
              user: { name: row.name, avatar: row.avatar },
            })),
          debates: db
            .prepare('SELECT * FROM community_debates ORDER BY featured DESC, created_at DESC LIMIT 4')
            .all()
            .map((row) => debateRow(row, viewerId)),
          requests: db
            .prepare("SELECT * FROM community_requests WHERE status != 'merged' ORDER BY created_at DESC LIMIT 4")
            .all()
            .map((row) => requestRow(row, viewerId)),
        }),
        true
      )
    }

    /* ------------------------------- stickers ------------------------------ */
    if (pathname === '/api/community/stickers' && method === 'GET') {
      const favorites = viewerId
        ? db.prepare('SELECT sticker_id FROM sticker_favorites WHERE user_id = ?').all(viewerId).map((row) => row.sticker_id)
        : []
      return send(res, 200, { stickers: STICKERS, favorites }), true
    }

    const favouriteSticker = /^\/api\/community\/stickers\/([^/]+)\/favorite$/.exec(pathname)
    if (favouriteSticker && method === 'POST') {
      if (!needAuth()) return true
      if (!STICKER_IDS.has(favouriteSticker[1])) return send(res, 404, { error: 'Unknown sticker.' }), true
      const existing = db
        .prepare('SELECT 1 FROM sticker_favorites WHERE user_id = ? AND sticker_id = ?')
        .get(viewerId, favouriteSticker[1])
      if (existing) {
        db.prepare('DELETE FROM sticker_favorites WHERE user_id = ? AND sticker_id = ?').run(viewerId, favouriteSticker[1])
      } else {
        db.prepare('INSERT INTO sticker_favorites (user_id, sticker_id, created_at) VALUES (?, ?, ?)').run(
          viewerId,
          favouriteSticker[1],
          nowIso(),
        )
      }
      return send(res, 200, { favorite: !existing }), true
    }

    /* ------------------------------- comments ------------------------------ */
    if (pathname === '/api/community/comments' && method === 'GET') {
      const q = url.searchParams
      const target = {
        animeId: q.get('animeId') || null,
        episodeId: q.get('episodeId') || null,
        debateId: q.get('debateId') || null,
      }
      if (!target.animeId && !target.episodeId && !target.debateId) {
        return send(res, 400, { error: 'A discussion target is required.' }), true
      }
      const sort = ['new', 'top', 'discussed'].includes(q.get('sort') || '') ? q.get('sort') : 'new'
      const threads = commentSort(commentThreads(target, viewerId), sort)
      return send(res, 200, { threads, total: commentStats(target) }), true
    }

    if (pathname === '/api/community/comments' && method === 'POST') {
      if (!needAuth()) return true
      if (!allow(`comment:${viewerId}`, 6, 60 * 1000)) {
        return send(res, 429, { error: 'You are commenting quickly. Wait a minute before the next one.' }), true
      }
      const input = await body()
      const target = targetOf(input)
      const text = cleanString(input.body, 1200)
      if (!target) return send(res, 400, { error: 'Choose an anime, episode or debate.' }), true
      if (text.length < 2) return send(res, 400, { error: 'Write at least two characters.' }), true
      let parentId = null
      if (input.parentId) {
        const parent = db.prepare('SELECT * FROM community_comments WHERE id = ?').get(String(input.parentId))
        if (!parent || parent.status !== 'visible') return send(res, 404, { error: 'That comment is unavailable.' }), true
        if (
          String(parent.anime_id || '') !== String(target.animeId || '') ||
          String(parent.episode_id || '') !== String(target.episodeId || '') ||
          String(parent.debate_id || '') !== String(target.debateId || '')
        ) {
          return send(res, 400, { error: 'Reply target does not match this discussion.' }), true
        }
        if (depthOf(parent.id) >= COMMENT_MAX_DEPTH) {
          return send(res, 400, { error: `Replies are limited to ${COMMENT_MAX_DEPTH} levels.` }), true
        }
        parentId = parent.id
      }
      const id = newId('cmt')
      const at = nowIso()
      db.prepare(
        `INSERT INTO community_comments
          (id, user_id, anime_id, episode_id, debate_id, parent_id, body, spoiler, pinned, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'visible', ?, ?)`,
      ).run(id, viewerId, target.animeId, target.episodeId, target.debateId, parentId, text, input.spoiler ? 1 : 0, at, at)
      return send(res, 201, { comment: { id, createdAt: at } }), true
    }

    const commentAction = /^\/api\/community\/comments\/([^/]+)(?:\/(react|report|pin))?$/.exec(pathname)
    if (commentAction) {
      const commentId = commentAction[1]
      const action = commentAction[2]
      const comment = db.prepare('SELECT * FROM community_comments WHERE id = ?').get(commentId)
      if (!comment) return send(res, 404, { error: 'Comment not found.' }), true

      if (!action && (method === 'PATCH' || method === 'DELETE')) {
        const own = viewerId === comment.user_id
        const admin = isAdmin()
        if (!own && !admin) return send(res, 403, { error: 'You can only change your own comments.' }), true
        if (method === 'PATCH') {
          const input = await body()
          const text = cleanString(input.body, 1200)
          if (text.length < 2) return send(res, 400, { error: 'Write at least two characters.' }), true
          db.prepare(
            'UPDATE community_comments SET body = ?, spoiler = ?, edited_at = ?, updated_at = ? WHERE id = ?',
          ).run(text, input.spoiler ? 1 : 0, nowIso(), nowIso(), commentId)
          return send(res, 200, { edited: true }), true
        }
        db.prepare("UPDATE community_comments SET status = 'deleted', body = '[removed]', updated_at = ? WHERE id = ?").run(
          nowIso(),
          commentId,
        )
        return send(res, 200, { deleted: true }), true
      }

      if (action === 'react' && method === 'POST') {
        if (!needAuth()) return true
        const input = await body()
        const value = [-1, 0, 1].includes(Number(input.value)) ? Number(input.value) : null
        const sticker = input.sticker && STICKER_IDS.has(input.sticker) ? input.sticker : null
        if (value === null) return send(res, 400, { error: 'Unknown reaction.' }), true
        if (value === 0 && !sticker) {
          db.prepare('DELETE FROM comment_reactions WHERE comment_id = ? AND user_id = ?').run(commentId, viewerId)
        } else {
          db.prepare(
            `INSERT INTO comment_reactions (comment_id, user_id, value, sticker, created_at)
             VALUES (?, ?, ?, ?, ?)
             ON CONFLICT(comment_id, user_id) DO UPDATE SET value = excluded.value, sticker = excluded.sticker`,
          ).run(commentId, viewerId, value, sticker, nowIso())
        }
        const score = Number(
          db.prepare('SELECT COALESCE(SUM(value), 0) score FROM comment_reactions WHERE comment_id = ?').get(commentId).score,
        )
        return send(res, 200, { score, myReaction: value === 0 && !sticker ? null : { value, sticker } }), true
      }

      if (action === 'report' && method === 'POST') {
        if (!needAuth()) return true
        if (viewerId === comment.user_id) return send(res, 400, { error: 'You cannot report your own comment.' }), true
        const input = await body()
        const reason = cleanString(input.reason, 300)
        if (reason.length < 3) return send(res, 400, { error: 'Tell us what is wrong (3+ characters).' }), true
        const existing = db
          .prepare('SELECT 1 FROM comment_reports WHERE comment_id = ? AND reporter_id = ?')
          .get(commentId, viewerId)
        if (existing) return send(res, 409, { error: 'You already reported this comment.' }), true
        db.prepare(
          "INSERT INTO comment_reports (id, comment_id, reporter_id, reason, status, created_at) VALUES (?, ?, ?, ?, 'open', ?)",
        ).run(newId('rpt'), commentId, viewerId, reason, nowIso())
        return send(res, 201, { reported: true }), true
      }

      if (action === 'pin' && method === 'POST') {
        if (!needAdmin()) return true
        if (comment.parent_id) return send(res, 400, { error: 'Only top-level comments can be pinned.' }), true
        db.prepare('UPDATE community_comments SET pinned = ?, updated_at = ? WHERE id = ?').run(
          comment.pinned ? 0 : 1,
          nowIso(),
          commentId,
        )
        return send(res, 200, { pinned: !comment.pinned }), true
      }
    }

    /* -------------------------------- debates ------------------------------ */
    if (pathname === '/api/community/debates' && method === 'GET') {
      const sort = url.searchParams.get('sort') || 'trending'
      const category = url.searchParams.get('category')
      let rows = db.prepare('SELECT * FROM community_debates').all()
      if (category && DEBATE_CATEGORIES.has(category)) rows = rows.filter((row) => row.category === category)
      let debates = rows.map((row) => debateRow(row, viewerId))
      if (sort === 'new') debates.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      else if (sort === 'closing') {
        debates.sort((a, b) => String(a.closesAt || '9999').localeCompare(String(b.closesAt || '9999')))
      } else {
        debates.sort(
          (a, b) =>
            Number(b.featured) - Number(a.featured) ||
            b.totalVotes + b.argumentCount * 2 - (a.totalVotes + a.argumentCount * 2),
        )
      }
      return send(res, 200, { debates }), true
    }

    if (pathname === '/api/community/debates' && method === 'POST') {
      if (!needAuth()) return true
      if (!allow(`debate:${viewerId}`, 2, 60 * 60 * 1000)) {
        return send(res, 429, { error: 'You can open two debates an hour.' }), true
      }
      const input = await body()
      const title = cleanString(input.title, 120)
      const suppliedOptions = Array.isArray(input.options)
        ? input.options.map((option) => cleanString(option, 80)).filter(Boolean).slice(0, 4)
        : []
      const sideA = suppliedOptions[0] || cleanString(input.sideA, 80)
      const sideB = suppliedOptions[1] || cleanString(input.sideB, 80)
      if (title.length < 5) return send(res, 400, { error: 'Give the debate a title (5+ characters).' }), true
      const options = (suppliedOptions.length >= 2 ? suppliedOptions : [sideA, sideB]).filter(Boolean)
      if (options.length < 2 || new Set(options.map((option) => option.toLowerCase())).size !== options.length) {
        return send(res, 400, { error: 'Provide two to four distinct options.' }), true
      }
      let closesAt = null
      if (input.closesAt) {
        const parsed = new Date(input.closesAt)
        if (Number.isNaN(parsed.getTime()) || parsed.getTime() < Date.now()) {
          return send(res, 400, { error: 'Closing time must be in the future.' }), true
        }
        closesAt = parsed.toISOString()
      }
      const base = slugify(title) || 'debate'
      let slug = base
      for (let n = 2; db.prepare('SELECT 1 FROM community_debates WHERE slug = ?').get(slug); n += 1) {
        slug = `${base}-${n}`
      }
      const id = newId('debate')
      const at = nowIso()
      db.prepare(
        `INSERT INTO community_debates
          (id, slug, title, description, category, side_a, side_b, created_by, official, featured, closes_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)`,
      ).run(
        id,
        slug,
        title,
        cleanString(input.description, 1200),
        DEBATE_CATEGORIES.has(input.category) ? input.category : 'general',
        sideA,
        sideB,
        viewerId,
        closesAt,
        at,
      )
      const insertOption = db.prepare(
        'INSERT INTO community_debate_options (id, debate_id, label, position) VALUES (?, ?, ?, ?)',
      )
      options.forEach((option, index) => insertOption.run(newId('opt'), id, option, index))
      return send(res, 201, { slug }), true
    }

    const debateMatch = /^\/api\/community\/debates\/([^/]+)(?:\/(vote|arguments|close))?$/.exec(pathname)
    if (debateMatch) {
      const debate = findDebate(debateMatch[1])
      if (!debate) return send(res, 404, { error: 'Debate not found.' }), true
      const action = debateMatch[2]
      const view = debateRow(debate, viewerId)

      if (!action && method === 'GET') {
        const arguments_ = db
          .prepare(
            `SELECT a.*, u.name, u.avatar, u.role FROM community_debate_arguments a
             JOIN users u ON u.id = a.user_id
             WHERE a.debate_id = ? AND a.status = 'visible' ORDER BY a.created_at DESC LIMIT 80`,
          )
          .all(debate.id)
          .map((row) => ({
            id: row.id,
            side: row.side,
            body: row.body,
            createdAt: row.created_at,
            user: { id: row.user_id, name: row.name, avatar: row.avatar, role: row.role },
          }))
        return send(res, 200, { debate: view, arguments: arguments_ }), true
      }

      if (action === 'vote' && method === 'POST') {
        if (!needAuth()) return true
        if (view.closed) return send(res, 409, { error: 'Voting has closed for this debate.' }), true
        const input = await body()
        const option = db
          .prepare('SELECT id FROM community_debate_options WHERE id = ? AND debate_id = ?')
          .get(String(input.optionId), debate.id)
        if (!option) return send(res, 400, { error: 'That option is not part of this debate.' }), true
        db.prepare(
          `INSERT INTO community_debate_votes (debate_id, user_id, option_id, created_at)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(debate_id, user_id) DO UPDATE SET option_id = excluded.option_id, created_at = excluded.created_at`,
        ).run(debate.id, viewerId, option.id, nowIso())
        return send(res, 200, debateRow(debate, viewerId)), true
      }

      if (action === 'arguments' && method === 'POST') {
        if (!needAuth()) return true
        if (view.closed) return send(res, 409, { error: 'This debate has closed.' }), true
        if (!allow(`argument:${viewerId}`, 5, 10 * 60 * 1000)) {
          return send(res, 429, { error: 'Give the arena a moment before your next argument.' }), true
        }
        const input = await body()
        const side = ['a', 'b', 'c', 'd'].includes(input.side) ? input.side : null
        const text = cleanString(input.body, 1500)
        if (!side) return send(res, 400, { error: 'Choose a side.' }), true
        if (text.length < 10) return send(res, 400, { error: 'An argument needs at least ten characters.' }), true
        const id = newId('arg')
        db.prepare(
          "INSERT INTO community_debate_arguments (id, debate_id, user_id, side, body, status, created_at) VALUES (?, ?, ?, ?, ?, 'visible', ?)",
        ).run(id, debate.id, viewerId, side, text, nowIso())
        return send(res, 201, { id }), true
      }

      if (action === 'close' && method === 'POST') {
        const own = debate.created_by && debate.created_by === viewerId
        if (!own && !isAdmin()) return send(res, 403, { error: 'Only the creator or an administrator can close this debate.' }), true
        if (view.closed) return send(res, 409, { error: 'That debate is already closed.' }), true
        db.prepare('UPDATE community_debates SET closed_at = ? WHERE id = ?').run(nowIso(), debate.id)
        return send(res, 200, { closed: true }), true
      }
    }

    const deleteArgument = /^\/api\/community\/debate-arguments\/([^/]+)$/.exec(pathname)
    if (deleteArgument && method === 'DELETE') {
      const row = db.prepare('SELECT * FROM community_debate_arguments WHERE id = ?').get(deleteArgument[1])
      if (!row) return send(res, 404, { error: 'Argument not found.' }), true
      if (row.user_id !== viewerId && !isAdmin()) return send(res, 403, { error: 'Not your argument.' }), true
      db.prepare("UPDATE community_debate_arguments SET status = 'deleted' WHERE id = ?").run(row.id)
      return send(res, 200, { deleted: true }), true
    }

    /* -------------------------------- requests ----------------------------- */
    if (pathname === '/api/community/requests' && method === 'GET') {
      const category = url.searchParams.get('category')
      const status = url.searchParams.get('status')
      const sort = url.searchParams.get('sort') || 'top'
      let rows = db.prepare('SELECT * FROM community_requests').all()
      if (category && REQUEST_CATEGORIES.has(category)) rows = rows.filter((row) => row.category === category)
      if (status && REQUEST_STATUSES.has(status)) rows = rows.filter((row) => row.status === status)
      const requests = rows.map((row) => requestRow(row, viewerId))
      requests.sort((a, b) =>
        sort === 'new' ? b.createdAt.localeCompare(a.createdAt) : b.votes - a.votes || b.createdAt.localeCompare(a.createdAt),
      )
      return send(res, 200, { requests, statuses: REQUEST_STATUS_LABEL }), true
    }

    if (pathname === '/api/community/requests' && method === 'POST') {
      if (!needAuth()) return true
      if (!allow(`request:${viewerId}`, 3, 60 * 60 * 1000)) {
        return send(res, 429, { error: 'You can file three requests an hour.' }), true
      }
      const input = await body()
      const title = cleanString(input.title, 120)
      const description = cleanString(input.description, 2000)
      const category = REQUEST_CATEGORIES.has(input.category) ? input.category : null
      if (!category) return send(res, 400, { error: 'Choose a request category.' }), true
      if (title.length < 4) return send(res, 400, { error: 'Give the request a title.' }), true
      if (description.length < 10) return send(res, 400, { error: 'Describe the request (10+ characters).' }), true
      const duplicate = db
        .prepare(
          `SELECT id FROM community_requests
           WHERE category = ? AND lower(title) = lower(?) AND status NOT IN ('declined','merged')`,
        )
        .get(category, title)
      if (duplicate) {
        return send(res, 409, {
          error: 'A request like this is already open. Vote on it instead.',
          existingId: duplicate.id,
        }), true
      }
      const id = newId('req')
      const at = nowIso()
      db.prepare(
        `INSERT INTO community_requests (id, user_id, category, title, description, status, admin_response, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'submitted', '', ?, ?)`,
      ).run(id, viewerId, category, title, description, at, at)
      db.prepare('INSERT INTO community_request_follows (request_id, user_id, created_at) VALUES (?, ?, ?)').run(
        id,
        viewerId,
        at,
      )
      return send(res, 201, { id }), true
    }

    const requestAction = /^\/api\/community\/requests\/([^/]+)\/(vote|follow)$/.exec(pathname)
    if (requestAction && method === 'POST') {
      if (!needAuth()) return true
      const row = db.prepare('SELECT id FROM community_requests WHERE id = ?').get(requestAction[1])
      if (!row) return send(res, 404, { error: 'Request not found.' }), true
      const table = requestAction[2] === 'vote' ? 'community_request_votes' : 'community_request_follows'
      const existing = db
        .prepare(`SELECT 1 FROM ${table} WHERE request_id = ? AND user_id = ?`)
        .get(row.id, viewerId)
      if (existing) {
        db.prepare(`DELETE FROM ${table} WHERE request_id = ? AND user_id = ?`).run(row.id, viewerId)
      } else {
        db.prepare(`INSERT INTO ${table} (request_id, user_id, created_at) VALUES (?, ?, ?)`).run(
          row.id,
          viewerId,
          nowIso(),
        )
      }
      const count = Number(
        db.prepare(`SELECT COUNT(*) n FROM ${table} WHERE request_id = ?`).get(row.id).n,
      )
      return send(res, 200, { active: !existing, count }), true
    }

    /* -------------------------------- feedback ----------------------------- */
    if (pathname === '/api/community/feedback' && method === 'POST') {
      if (!needAuth()) return true
      if (!allow(`feedback:${viewerId}`, 3, 60 * 60 * 1000)) {
        return send(res, 429, { error: 'You can send three reports an hour.' }), true
      }
      const input = await body()
      const type = FEEDBACK_TYPES.has(input.type) ? input.type : null
      const title = cleanString(input.title, 120)
      const text = cleanString(input.body, 3000)
      const rating = Number(input.rating)
      if (!type) return send(res, 400, { error: 'Choose a feedback type.' }), true
      if (title.length < 4) return send(res, 400, { error: 'Add a short summary.' }), true
      if (text.length < 10) return send(res, 400, { error: 'Describe it in at least ten characters.' }), true
      if (input.rating != null && (!Number.isFinite(rating) || rating < 1 || rating > 5)) {
        return send(res, 400, { error: 'Rating must be between 1 and 5.' }), true
      }
      const id = newId('fb')
      const at = nowIso()
      db.prepare(
        `INSERT INTO community_feedback (id, user_id, type, title, body, rating, status, priority, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'open', 'normal', ?, ?)`,
      ).run(id, viewerId, type, title, text, input.rating != null ? Math.round(rating) : null, at, at)
      return send(res, 201, { id }), true
    }

    if (pathname === '/api/community/feedback/mine' && method === 'GET') {
      if (!needAuth()) return true
      const rows = db
        .prepare('SELECT * FROM community_feedback WHERE user_id = ? ORDER BY created_at DESC LIMIT 50')
        .all(viewerId)
      return send(res, 200, {
        feedback: rows.map((row) => ({
          id: row.id,
          type: row.type,
          title: row.title,
          body: row.body,
          rating: row.rating,
          status: row.status,
          adminResponse: row.admin_response,
          createdAt: row.created_at,
        })),
      }), true
    }

    /* --------------------------------- blocks ------------------------------ */
    const blockMatch = /^\/api\/community\/users\/([^/]+)\/block$/.exec(pathname)
    if (blockMatch && method === 'POST') {
      if (!needAuth()) return true
      const target = findUserById(blockMatch[1])
      if (!target) return send(res, 404, { error: 'Member not found.' }), true
      if (target.id === viewerId) return send(res, 400, { error: 'You cannot block yourself.' }), true
      const existing = db
        .prepare('SELECT 1 FROM user_blocks WHERE blocker_id = ? AND blocked_id = ?')
        .get(viewerId, target.id)
      if (existing) db.prepare('DELETE FROM user_blocks WHERE blocker_id = ? AND blocked_id = ?').run(viewerId, target.id)
      else
        db.prepare('INSERT INTO user_blocks (blocker_id, blocked_id, created_at) VALUES (?, ?, ?)').run(
          viewerId,
          target.id,
          nowIso(),
        )
      return send(res, 200, { blocked: !existing }), true
    }

    /* -------------------------------- profiles ----------------------------- */
    if (pathname === '/api/me/community-profile' && method === 'PUT') {
      if (!needAuth()) return true
      const input = await body()
      const settings = {
        public: input.public == null ? 1 : input.public ? 1 : 0,
        showLibrary: input.showLibrary == null ? 1 : input.showLibrary ? 1 : 0,
        showActivity: input.showActivity == null ? 1 : input.showActivity ? 1 : 0,
        favoriteAnime: Array.isArray(input.favoriteAnime) ? input.favoriteAnime.slice(0, 8).map(String) : [],
        favoriteCharacters: Array.isArray(input.favoriteCharacters)
          ? input.favoriteCharacters.slice(0, 8).map(String)
          : [],
      }
      db.prepare(
        `INSERT INTO community_profiles (user_id, public, show_library, show_activity, favorite_anime, favorite_characters, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           public = excluded.public, show_library = excluded.show_library, show_activity = excluded.show_activity,
           favorite_anime = excluded.favorite_anime, favorite_characters = excluded.favorite_characters,
           updated_at = excluded.updated_at`,
      ).run(
        viewerId,
        settings.public,
        settings.showLibrary,
        settings.showActivity,
        JSON.stringify(settings.favoriteAnime),
        JSON.stringify(settings.favoriteCharacters),
        nowIso(),
      )
      return send(res, 200, { settings }), true
    }

    const profileMatch = /^\/api\/community\/profiles\/([^/]+)$/.exec(pathname)
    if (profileMatch && method === 'GET') {
      const target = findUserById(profileMatch[1])
      if (!target) return send(res, 404, { error: 'Member not found.' }), true
      const stored = db.prepare('SELECT * FROM community_profiles WHERE user_id = ?').get(target.id)
      const settings = {
        public: stored ? Boolean(stored.public) : true,
        showLibrary: stored ? Boolean(stored.show_library) : true,
        showActivity: stored ? Boolean(stored.show_activity) : true,
        favoriteAnime: stored ? parseJson(stored.favorite_anime, []) : [],
        favoriteCharacters: stored ? parseJson(stored.favorite_characters, []) : [],
      }
      const self = viewerId === target.id
      if (!settings.public && !self && !isAdmin()) {
        return send(res, 403, { error: 'This member keeps their community profile private.' }), true
      }
      const count = (sql, ...params) => Number(db.prepare(sql).get(target.id, ...params).n) || 0
      const library = settings.showLibrary || self
        ? db
            .prepare('SELECT anime_id, title, cover, status, progress, episodes, favorite FROM library_entries WHERE user_id = ? ORDER BY updated_at DESC LIMIT 12')
            .all(target.id)
            .map((row) => ({
              id: row.anime_id,
              title: row.title,
              cover: row.cover,
              status: row.status,
              progress: row.progress,
              episodes: row.episodes,
              favorite: Boolean(row.favorite),
            }))
        : []
      const comments =
        settings.showActivity || self
          ? db
              .prepare(
                `SELECT c.id, c.anime_id, c.debate_id, c.body, c.created_at, d.slug, d.title FROM community_comments c
                 LEFT JOIN community_debates d ON d.id = c.debate_id
                 WHERE c.user_id = ? AND c.status = 'visible' ORDER BY c.created_at DESC LIMIT 8`,
              )
              .all(target.id)
              .map((row) => ({
                id: row.id,
                animeId: row.anime_id,
                debateSlug: row.slug,
                title: row.title || (row.anime_id ? `Anime #${row.anime_id}` : 'Discussion'),
                excerpt: row.body.slice(0, 160),
                createdAt: row.created_at,
              }))
          : []
      return send(res, 200, {
        user: userMini(target),
        bio: target.bio,
        memberSince: target.created_at,
        settings,
        badges: badgesFor(target.id),
        stats: {
          comments: count("SELECT COUNT(*) n FROM community_comments WHERE user_id = ? AND status = 'visible'"),
          arguments: count("SELECT COUNT(*) n FROM community_debate_arguments WHERE user_id = ? AND status = 'visible'"),
          debateVotes: count('SELECT COUNT(*) n FROM community_debate_votes WHERE user_id = ?'),
          requests: count('SELECT COUNT(*) n FROM community_requests WHERE user_id = ?'),
          reactionsGiven: count('SELECT COUNT(*) n FROM comment_reactions WHERE user_id = ?'),
        },
        favorites: { anime: settings.favoriteAnime, characters: settings.favoriteCharacters },
        library,
        activity: comments,
        self,
        blocked: viewerId
          ? Boolean(db.prepare('SELECT 1 FROM user_blocks WHERE blocker_id = ? AND blocked_id = ?').get(viewerId, target.id))
          : false,
      }), true
    }

    /* --------------------------------- rooms ------------------------------- */
    if (pathname === '/api/community/rooms/available' && method === 'GET') {
      const titles = (getContent().anime || [])
        .filter((anime) => {
          const licensed = ['cleared', 'owned', 'demo'].includes(anime.license?.status)
          const episodes = (anime.seasons || []).some((season) =>
            season.published && (season.episodes || []).some((episode) => episode.published),
          )
          return anime.published && licensed && episodes
        })
        .map((anime) => {
          const episodes = (anime.seasons || [])
            .filter((season) => season.published)
            .flatMap((season) =>
              (season.episodes || [])
                .filter((episode) => episode.published)
                .map((episode) => ({
                  id: episode.id,
                  number: episode.number,
                  title: episode.title,
                  season: season.number,
                })),
            )
          return {
            id: anime.id,
            sourceId: anime.sourceId,
            title: anime.title,
            poster: anime.poster,
            banner: anime.banner,
            demo: Boolean(anime.demo),
            licenseStatus: anime.license?.status,
            episodes,
          }
        })
      return send(res, 200, { titles }), true
    }

    if (pathname === '/api/community/rooms' && method === 'POST') {
      if (!needAuth()) return true
      if (!allow(`room:${viewerId}`, 3, 30 * 60 * 1000)) {
        return send(res, 429, { error: 'You can open three rooms every half hour.' }), true
      }
      const input = await body()
      const anime =
        findAnime(String(input.animeId || '')) ||
        (getContent().anime || []).find((item) => String(item.sourceId) === String(input.animeId))
      if (!anime || !anime.published) return send(res, 404, { error: 'That title is not available.' }), true
      if (!['cleared', 'owned', 'demo'].includes(anime.license?.status)) {
        return send(res, 403, {
          error: 'Watch Together is only available for licensed or demo content.',
        }), true
      }
      const published = (anime.seasons || [])
        .filter((season) => season.published)
        .flatMap((season) => (season.episodes || []).filter((episode) => episode.published))
      const episode = input.episodeId ? published.find((item) => item.id === input.episodeId) : published[0]
      if (!episode) return send(res, 409, { error: 'This title has no published episodes yet.' }), true
      const code = crypto.randomBytes(3).toString('hex').toUpperCase()
      const id = newId('room')
      const at = nowIso()
      const playback = {
        action: 'pause',
        position: 0,
        episodeId: episode.id,
        at,
        by: sessionUser.name,
        version: 0,
      }
      db.prepare(
        `INSERT INTO watch_rooms (id, code, host_id, anime_id, episode_id, title, privacy, status, playback, version, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?, 0, ?, ?)`,
      ).run(
        id,
        code,
        viewerId,
        anime.id,
        episode.id,
        cleanString(input.title, 120) || `${anime.title} · Watch Together`,
        input.privacy === 'link' ? 'link' : 'private',
        JSON.stringify(playback),
        at,
        at,
      )
      db.prepare('INSERT INTO room_members (room_id, user_id, joined_at, last_seen) VALUES (?, ?, ?, ?)').run(
        id,
        viewerId,
        at,
        at,
      )
      return send(res, 201, { code }), true
    }

    const roomMatch = /^\/api\/community\/rooms\/([^/]+)(?:\/(join|leave|close|state|messages|kick))?$/.exec(pathname)
    if (roomMatch) {
      const room = db.prepare('SELECT * FROM watch_rooms WHERE code = ? OR id = ?').get(roomMatch[1], roomMatch[1])
      if (!room) return send(res, 404, { error: 'Room not found.' }), true
      const member = db
        .prepare('SELECT * FROM room_members WHERE room_id = ? AND user_id = ?')
        .get(room.id, viewerId)
      const host = room.host_id === viewerId
      const requireMember = () => {
        if (!sessionUser) {
          send(res, 401, { error: 'Join the room to participate.' })
          return false
        }
        if (!member) {
          send(res, 403, { error: 'Join this room with its code first.' })
          return false
        }
        return true
      }
      const action = roomMatch[2]

      if (action === 'join' && method === 'POST') {
        if (!needAuth()) return true
        if (room.status !== 'open') return send(res, 409, { error: 'This room has closed.' }), true
        db.prepare(
          `INSERT INTO room_members (room_id, user_id, joined_at, last_seen) VALUES (?, ?, ?, ?)
           ON CONFLICT(room_id, user_id) DO UPDATE SET last_seen = excluded.last_seen`,
        ).run(room.id, viewerId, nowIso(), nowIso())
        return send(res, 200, { joined: true, code: room.code }), true
      }

      if (action === 'leave' && method === 'POST') {
        if (!needAuth()) return true
        if (host) {
          db.prepare("UPDATE watch_rooms SET status = 'closed', updated_at = ? WHERE id = ?").run(nowIso(), room.id)
          return send(res, 200, { closed: true }), true
        }
        db.prepare('DELETE FROM room_members WHERE room_id = ? AND user_id = ?').run(room.id, viewerId)
        return send(res, 200, { left: true }), true
      }

      if (action === 'close' && method === 'POST') {
        if (!needAuth()) return true
        if (!host && !isAdmin()) return send(res, 403, { error: 'Only the host can close this room.' }), true
        db.prepare("UPDATE watch_rooms SET status = 'closed', updated_at = ? WHERE id = ?").run(nowIso(), room.id)
        return send(res, 200, { closed: true }), true
      }

      if (action === 'kick' && method === 'POST') {
        if (!requireMember()) return true
        if (!host) return send(res, 403, { error: 'Only the host can remove participants.' }), true
        const input = await body()
        if (String(input.userId) === room.host_id) return send(res, 400, { error: 'The host cannot be removed.' }), true
        db.prepare('DELETE FROM room_members WHERE room_id = ? AND user_id = ?').run(room.id, String(input.userId))
        return send(res, 200, { removed: true }), true
      }

      if (action === 'state' && method === 'POST') {
        if (!requireMember()) return true
        if (!host) return send(res, 403, { error: 'Only the host controls playback.' }), true
        if (room.status !== 'open') return send(res, 409, { error: 'This room has closed.' }), true
        const input = await body()
        const playback = parseJson(room.playback, {})
        const allowed = ['play', 'pause', 'seek', 'episode']
        if (!allowed.includes(input.action)) return send(res, 400, { error: 'Unknown playback action.' }), true
        let episodeId = playback.episodeId || room.episode_id
        if (input.action === 'episode') {
          const anime = findAnime(room.anime_id)
          const valid = (anime?.seasons || [])
            .flatMap((season) => (season.episodes || []).filter((episode) => episode.published))
            .some((episode) => episode.id === String(input.episodeId))
          if (!valid) return send(res, 400, { error: 'That episode is not part of this title.' }), true
          episodeId = String(input.episodeId)
        }
        const next = {
          action: input.action === 'seek' ? playback.action || 'pause' : input.action,
          position: Math.max(0, Math.min(86400, Number(input.position) || 0)),
          episodeId,
          at: nowIso(),
          by: sessionUser.name,
          version: Number(room.version) + 1,
        }
        db.prepare('UPDATE watch_rooms SET playback = ?, episode_id = ?, version = version + 1, updated_at = ? WHERE id = ?').run(
          JSON.stringify(next),
          episodeId,
          nowIso(),
          room.id,
        )
        return send(res, 200, { playback: next }), true
      }

      if (action === 'messages' && method === 'POST') {
        if (!requireMember()) return true
        if (room.status !== 'open') return send(res, 409, { error: 'This room has closed.' }), true
        if (!allow(`room-message:${viewerId}`, 12, 10 * 1000)) {
          return send(res, 429, { error: 'Slow down a moment.' }), true
        }
        const input = await body()
        const kind = input.sticker ? 'sticker' : 'text'
        const sticker = input.sticker && STICKER_IDS.has(input.sticker) ? input.sticker : null
        const text = cleanString(input.body, 500)
        if (kind === 'text' && !text) return send(res, 400, { error: 'Write something first.' }), true
        if (kind === 'sticker' && !sticker) return send(res, 400, { error: 'Unknown sticker.' }), true
        const id = newId('msg')
        const at = nowIso()
        db.prepare(
          'INSERT INTO room_messages (id, room_id, user_id, kind, body, sticker, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        ).run(id, room.id, viewerId, kind, text, sticker, at)
        return send(res, 201, { id, createdAt: at }), true
      }

      if (!action && method === 'GET') {
        if (!requireMember()) return true
        db.prepare('UPDATE room_members SET last_seen = ? WHERE room_id = ? AND user_id = ?').run(
          nowIso(),
          room.id,
          viewerId,
        )
        const playback = parseJson(room.playback, {})
        const members = db
          .prepare(
            `SELECT m.user_id, m.joined_at, m.last_seen, u.name, u.avatar FROM room_members m
             JOIN users u ON u.id = m.user_id WHERE m.room_id = ? ORDER BY m.joined_at ASC`,
          )
          .all(room.id)
          .map((row) => ({
            id: row.user_id,
            name: row.name,
            avatar: row.avatar,
            host: row.user_id === room.host_id,
            lastSeen: row.last_seen,
          }))
        const blocked = blockedBy(viewerId)
        const messages = db
          .prepare(
            `SELECT m.*, u.name, u.avatar FROM room_messages m JOIN users u ON u.id = m.user_id
             WHERE m.room_id = ? ORDER BY m.created_at DESC LIMIT 80`,
          )
          .all(room.id)
          .filter((row) => !blocked.includes(row.user_id))
          .reverse()
          .map((row) => ({
            id: row.id,
            kind: row.kind,
            body: row.body,
            sticker: row.sticker,
            createdAt: row.created_at,
            user: { id: row.user_id, name: row.name, avatar: row.avatar },
          }))
        const anime = findAnime(room.anime_id)
        return send(res, 200, {
          room: {
            id: room.id,
            code: room.code,
            title: room.title,
            status: room.status,
            privacy: room.privacy,
            hostId: room.host_id,
            animeId: room.anime_id,
            episodeId: room.episode_id,
            playback,
            members,
            messages,
            isHost: host,
            serverTime: nowIso(),
            titleInfo: anime
              ? { id: anime.id, title: anime.title, poster: anime.poster, demo: Boolean(anime.demo), licenseStatus: anime.license?.status }
              : null,
          },
        }), true
      }
    }

    /* ----------------------------- admin community ------------------------- */
    if (pathname.startsWith('/api/admin/community')) {
      if (!needAdmin()) return true

      if (pathname === '/api/admin/community/character-polls' && method === 'GET') {
        const polls = db
          .prepare('SELECT * FROM community_character_polls ORDER BY updated_at DESC')
          .all()
        return (
          send(res, 200, {
            polls: polls.map((poll) => characterPollRow(poll, null)),
          }),
          true
        )
      }

      if (pathname === '/api/admin/community/character-polls' && method === 'POST') {
        const input = await body()
        const animeId = Number(input.animeId)
        if (!Number.isSafeInteger(animeId) || animeId <= 0) {
          return send(res, 400, { error: 'A valid AniList anime id is required.' }), true
        }
        const options = normalizePollOptions(input.options)
        if (options.length < 2) {
          return send(res, 400, { error: 'A poll needs at least two character options.' }), true
        }
        const question =
          cleanString(input.question, 200) || 'Who is your favourite character?'
        const animeTitle =
          cleanString(input.animeTitle, 240) || `Anime ${animeId}`
        const at = nowIso()
        let poll = db
          .prepare('SELECT * FROM community_character_polls WHERE anime_id = ?')
          .get(animeId)

        db.exec('BEGIN')
        try {
          if (poll) {
            db.prepare(
              'UPDATE community_character_polls SET anime_title = ?, question = ?, closed = ?, updated_at = ? WHERE id = ?',
            ).run(animeTitle, question, input.closed ? 1 : 0, at, poll.id)
          } else {
            const pollId = newId('cpoll')
            db.prepare(
              `INSERT INTO community_character_polls
                (id, anime_id, anime_title, question, closed, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?)`,
            ).run(pollId, animeId, animeTitle, question, input.closed ? 1 : 0, at, at)
          }
          poll = db
            .prepare('SELECT * FROM community_character_polls WHERE anime_id = ?')
            .get(animeId)
          // Options are replaced as a set; votes reference options, so replacing
          // them clears votes for this poll by design.
          db.prepare('DELETE FROM community_character_poll_options WHERE poll_id = ?').run(poll.id)
          const insert = db.prepare(
            `INSERT INTO community_character_poll_options
              (id, poll_id, character_id, name, image, role, position)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
          )
          for (const option of options) {
            insert.run(
              newId('copt'),
              poll.id,
              option.characterId,
              option.name,
              option.image,
              option.role,
              option.position,
            )
          }
          db.exec('COMMIT')
        } catch (error) {
          db.exec('ROLLBACK')
          throw error
        }
        addAudit(
          req.admin?.email || 'admin',
          'community.poll.create',
          poll.id,
          `${animeTitle} · ${options.length} options`,
        )
        return send(res, 201, { poll: characterPollRow(poll, null) }), true
      }

      const adminPollMatch = /^\/api\/admin\/community\/character-polls\/([^/]+)$/.exec(pathname)
      if (adminPollMatch && method === 'PATCH') {
        const poll = db
          .prepare('SELECT * FROM community_character_polls WHERE id = ?')
          .get(adminPollMatch[1])
        if (!poll) return send(res, 404, { error: 'Character poll not found.' }), true
        const input = await body()
        const question =
          input.question !== undefined
            ? cleanString(input.question, 200) || poll.question
            : poll.question
        const closed = input.closed !== undefined ? (input.closed ? 1 : 0) : poll.closed
        const options = input.options !== undefined ? normalizePollOptions(input.options) : null
        if (options && options.length < 2) {
          return send(res, 400, { error: 'A poll needs at least two character options.' }), true
        }

        db.exec('BEGIN')
        try {
          db.prepare(
            'UPDATE community_character_polls SET question = ?, closed = ?, updated_at = ? WHERE id = ?',
          ).run(question, closed, nowIso(), poll.id)
          if (options) {
            db.prepare('DELETE FROM community_character_poll_options WHERE poll_id = ?').run(poll.id)
            const insert = db.prepare(
              `INSERT INTO community_character_poll_options
                (id, poll_id, character_id, name, image, role, position)
               VALUES (?, ?, ?, ?, ?, ?, ?)`,
            )
            for (const option of options) {
              insert.run(
                newId('copt'),
                poll.id,
                option.characterId,
                option.name,
                option.image,
                option.role,
                option.position,
              )
            }
          }
          db.exec('COMMIT')
        } catch (error) {
          db.exec('ROLLBACK')
          throw error
        }
        const updated = db
          .prepare('SELECT * FROM community_character_polls WHERE id = ?')
          .get(poll.id)
        addAudit(
          req.admin?.email || 'admin',
          'community.poll.update',
          poll.id,
          `${poll.anime_title} · ${closed ? 'closed' : 'open'}${options ? ` · ${options.length} options replaced` : ''}`,
        )
        return send(res, 200, { poll: characterPollRow(updated, null) }), true
      }

      if (adminPollMatch && method === 'DELETE') {
        const poll = db
          .prepare('SELECT * FROM community_character_polls WHERE id = ?')
          .get(adminPollMatch[1])
        if (!poll) return send(res, 404, { error: 'Character poll not found.' }), true
        db.prepare('DELETE FROM community_character_polls WHERE id = ?').run(poll.id)
        addAudit(
          req.admin?.email || 'admin',
          'community.poll.delete',
          poll.id,
          `${poll.anime_title} (AniList ${poll.anime_id})`,
        )
        return send(res, 200, { deleted: true }), true
      }

      if (pathname === '/api/admin/community/reports' && method === 'GET') {
        const rows = db
          .prepare(
            `SELECT r.*, c.body, c.status AS comment_status, c.anime_id, c.debate_id,
              reporter.name AS reporter_name, author.name AS author_name, author.id AS author_id
             FROM comment_reports r
             JOIN community_comments c ON c.id = r.comment_id
             JOIN users reporter ON reporter.id = r.reporter_id
             JOIN users author ON author.id = c.user_id
             ORDER BY CASE r.status WHEN 'open' THEN 0 ELSE 1 END, r.created_at DESC LIMIT 100`,
          )
          .all()
        return send(res, 200, {
          reports: rows.map((row) => ({
            id: row.id,
            commentId: row.comment_id,
            reason: row.reason,
            status: row.status,
            createdAt: row.created_at,
            comment: row.body.slice(0, 500),
            commentStatus: row.comment_status,
            animeId: row.anime_id,
            debateId: row.debate_id,
            reporter: row.reporter_name,
            author: { id: row.author_id, name: row.author_name },
          })),
        }), true
      }

      const reportAction = /^\/api\/admin\/community\/reports\/([^/]+)$/.exec(pathname)
      if (reportAction && method === 'PATCH') {
        const input = await body()
        const report = db.prepare('SELECT * FROM comment_reports WHERE id = ?').get(reportAction[1])
        if (!report) return send(res, 404, { error: 'Report not found.' }), true
        const action = input.action === 'hide' ? 'hide' : input.action === 'delete' ? 'delete' : 'resolve'
        if (action === 'hide' || action === 'delete') {
          db.prepare('UPDATE community_comments SET status = ?, updated_at = ? WHERE id = ?').run(
            action === 'hide' ? 'hidden' : 'deleted',
            nowIso(),
            report.comment_id,
          )
        }
        db.prepare("UPDATE comment_reports SET status = 'resolved', resolved_at = ?, resolved_by = ? WHERE id = ?").run(
          nowIso(),
          req.admin?.email || '',
          report.id,
        )
        addAudit(
          req.admin?.email || 'admin',
          'community.report.resolve',
          report.id,
          `${action} · comment ${report.comment_id}`,
        )
        return send(res, 200, { resolved: true }), true
      }

      if (pathname === '/api/admin/community/requests' && method === 'GET') {
        const rows = db.prepare('SELECT * FROM community_requests ORDER BY created_at DESC LIMIT 200').all()
        return send(res, 200, { requests: rows.map((row) => requestRow(row, viewerId)) }), true
      }

      const adminRequest = /^\/api\/admin\/community\/requests\/([^/]+)$/.exec(pathname)
      if (adminRequest && method === 'PATCH') {
        const row = db.prepare('SELECT * FROM community_requests WHERE id = ?').get(adminRequest[1])
        if (!row) return send(res, 404, { error: 'Request not found.' }), true
        const input = await body()
        const status = REQUEST_STATUSES.has(input.status) ? input.status : row.status
        const response = input.adminResponse != null ? cleanString(input.adminResponse, 1500) : row.admin_response
        const mergedInto =
          input.mergedInto && input.mergedInto !== row.id
            ? db.prepare('SELECT id FROM community_requests WHERE id = ?').get(String(input.mergedInto))?.id || row.merged_into
            : row.merged_into
        db.prepare(
          'UPDATE community_requests SET status = ?, admin_response = ?, merged_into = ?, updated_at = ? WHERE id = ?',
        ).run(status, response, mergedInto, nowIso(), row.id)
        if (status !== row.status || response !== row.admin_response) {
          db.prepare('INSERT INTO community_request_updates (id, request_id, status, note, created_at) VALUES (?, ?, ?, ?, ?)').run(
            newId('rup'),
            row.id,
            status,
            response || `Status set to ${REQUEST_STATUS_LABEL[status] || status}.`,
            nowIso(),
          )
        }
        addAudit(
          req.admin?.email || 'admin',
          'community.request.update',
          row.id,
          `${row.title} · ${status}`,
        )
        return send(res, 200, { request: requestRow(db.prepare('SELECT * FROM community_requests WHERE id = ?').get(row.id), viewerId) }), true
      }

      if (pathname === '/api/admin/community/feedback' && method === 'GET') {
        const rows = db.prepare('SELECT * FROM community_feedback ORDER BY created_at DESC LIMIT 200').all()
        return send(res, 200, {
          feedback: rows.map((row) => {
            const author = findUserById(row.user_id)
            return {
              id: row.id,
              type: row.type,
              title: row.title,
              body: row.body,
              rating: row.rating,
              status: row.status,
              priority: row.priority,
              assignee: row.assignee,
              adminResponse: row.admin_response,
              createdAt: row.created_at,
              user: author ? userMini(author) : null,
            }
          }),
        }), true
      }

      const adminFeedback = /^\/api\/admin\/community\/feedback\/([^/]+)$/.exec(pathname)
      if (adminFeedback && method === 'PATCH') {
        const row = db.prepare('SELECT * FROM community_feedback WHERE id = ?').get(adminFeedback[1])
        if (!row) return send(res, 404, { error: 'Feedback not found.' }), true
        const input = await body()
        db.prepare(
          'UPDATE community_feedback SET status = ?, priority = ?, assignee = ?, admin_response = ?, updated_at = ? WHERE id = ?',
        ).run(
          FEEDBACK_STATUSES.has(input.status) ? input.status : row.status,
          FEEDBACK_PRIORITIES.has(input.priority) ? input.priority : row.priority,
          input.assignee != null ? cleanString(input.assignee, 80) : row.assignee,
          input.adminResponse != null ? cleanString(input.adminResponse, 1500) : row.admin_response,
          nowIso(),
          row.id,
        )
        addAudit(
          req.admin?.email || 'admin',
          'community.feedback.update',
          row.id,
          `${row.title} · ${input.status || row.status}`,
        )
        return send(res, 200, { updated: true }), true
      }

      if (pathname === '/api/admin/community/stats' && method === 'GET') {
        const count = (sql) => Number(db.prepare(sql).get().n) || 0
        return send(res, 200, {
          comments: count("SELECT COUNT(*) n FROM community_comments WHERE status = 'visible'"),
          openReports: count("SELECT COUNT(*) n FROM comment_reports WHERE status = 'open'"),
          requests: count('SELECT COUNT(*) n FROM community_requests'),
          openRequests: count("SELECT COUNT(*) n FROM community_requests WHERE status = 'submitted'"),
          feedback: count('SELECT COUNT(*) n FROM community_feedback'),
          openFeedback: count("SELECT COUNT(*) n FROM community_feedback WHERE status = 'open'"),
          rooms: count("SELECT COUNT(*) n FROM watch_rooms WHERE status = 'open'"),
        }), true
      }
    }

    return send(res, 404, { error: 'Unknown community route.' }), true
  } catch (error) {
    const status = error.status || 500
    if (status >= 500) console.error('[aniora] community error', error)
    send(res, status, {
      error: status >= 500 ? 'The community service could not complete that request.' : error.message,
    })
    return true
  }
}