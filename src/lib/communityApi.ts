import { ApiError } from './adminApi'

/* -------------------------------------------------------------------------- */
/* Types                                                                     */
/* -------------------------------------------------------------------------- */

export interface CommunityUser {
  id: string
  name: string
  avatar: number
  role?: string
  badge?: string | null
}

export interface CommentNode {
  id: string
  body: string
  spoiler: boolean
  pinned: boolean
  status: string
  createdAt: string
  editedAt: string | null
  user: CommunityUser
  score: number
  replyCount: number
  myReaction: { value: number; sticker: string | null } | null
  children: CommentNode[]
}

export interface DebateOption {
  id: string
  label: string
  position: number
  votes: number
}

export interface Debate {
  id: string
  slug: string
  title: string
  description: string
  category: string
  sideA: string
  sideB: string
  official: boolean
  featured: boolean
  closesAt: string | null
  closed: boolean
  createdAt: string
  options: DebateOption[]
  totalVotes: number
  argumentCount: number
  commentCount: number
  myVote: string | null
}

export interface DebateArgument {
  id: string
  side: 'a' | 'b'
  body: string
  createdAt: string
  user: CommunityUser
}

export interface RequestUpdate {
  status: string
  note: string
  createdAt: string
}

export interface CommunityRequest {
  id: string
  category: string
  title: string
  description: string
  status: string
  statusLabel: string
  adminResponse: string
  mergedInto: string | null
  createdAt: string
  updatedAt: string
  votes: number
  voted: boolean
  followed: boolean
  user: CommunityUser
  updates: RequestUpdate[]
}

export interface FeedbackItem {
  id: string
  type: string
  title: string
  body: string
  rating: number | null
  status: string
  priority?: string
  assignee?: string
  adminResponse: string
  createdAt: string
  user?: CommunityUser | null
}

export interface Sticker {
  id: string
  name: string
  category: string
  glyph: string
  color: string
}

export interface CommunityProfile {
  user: CommunityUser
  bio: string
  memberSince: string
  settings: {
    public: boolean
    showLibrary: boolean
    showActivity: boolean
    favoriteAnime: string[]
    favoriteCharacters: string[]
  }
  badges: { id: string; label: string; line: string }[]
  stats: {
    comments: number
    arguments: number
    debateVotes: number
    requests: number
    reactionsGiven: number
  }
  favorites: { anime: string[]; characters: string[] }
  library: {
    id: string | number
    title: string
    cover: string
    status: string
    progress: number
    episodes: number | null
    favorite: boolean
  }[]
  activity: {
    id: string
    animeId: string | null
    debateSlug: string | null
    title: string
    excerpt: string
    createdAt: string
  }[]
  self: boolean
  blocked: boolean
}

export interface RoomMember {
  id: string
  name: string
  avatar: number
  host: boolean
  lastSeen: string
}

export interface RoomMessage {
  id: string
  kind: 'text' | 'sticker'
  body: string
  sticker: string | null
  createdAt: string
  user: CommunityUser
}

export interface RoomPlayback {
  action: 'play' | 'pause' | 'seek'
  position: number
  episodeId: string
  at: string
  by: string
  version: number
}

export interface RoomSnapshot {
  id: string
  code: string
  title: string
  status: string
  privacy: string
  hostId: string
  animeId: string
  episodeId: string
  playback: RoomPlayback
  members: RoomMember[]
  messages: RoomMessage[]
  isHost: boolean
  serverTime: string
  titleInfo: { id: string; title: string; poster: string | null; demo: boolean; licenseStatus: string } | null
}

export interface AvailableTitle {
  id: string
  sourceId: number | null
  title: string
  poster: string | null
  banner: string | null
  demo: boolean
  licenseStatus: string
  episodes: { id: string; number: number; title: string; season: number }[]
}

/* -------------------------------------------------------------------------- */
/* Transport                                                                 */
/* -------------------------------------------------------------------------- */

interface Options {
  method?: string
  body?: unknown
  admin?: boolean
}

async function request<T>(path: string, options: Options = {}): Promise<T> {
  const headers: Record<string, string> = {}
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  if (options.admin) headers['x-aniora-admin'] = '1'
  const response = await fetch(path, {
    method: options.method || 'GET',
    credentials: 'same-origin',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  })
  const text = await response.text()
  let payload: unknown = null
  try {
    payload = text ? JSON.parse(text) : null
  } catch {
    payload = null
  }
  if (!response.ok) {
    const data = (payload || {}) as { error?: string; existingId?: string }
    throw new ApiError(data.error || `Request failed (${response.status})`, response.status)
  }
  return payload as T
}

const qs = (params: Record<string, string | null | undefined>) => {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) if (value) query.set(key, value)
  return query.toString() ? `?${query}` : ''
}

/* -------------------------------------------------------------------------- */
/* API                                                                       */
/* -------------------------------------------------------------------------- */

export const communityApi = {
  overview: () =>
    request<{
      stats: {
        comments: number
        debates: number
        openDebates: number
        requests: number
        feedback: number
        rooms: number
      }
      recentComments: {
        id: string
        animeId: string | null
        episodeId: string | null
        debateSlug: string | null
        title: string
        excerpt: string
        spoiler: boolean
        createdAt: string
        user: { name: string; avatar: number }
      }[]
      debates: Debate[]
      requests: CommunityRequest[]
    }>('/api/community/overview'),

  comments: (target: { animeId?: string; episodeId?: string; debateId?: string }, sort: string) =>
    request<{ threads: CommentNode[]; total: number }>(
      `/api/community/comments${qs({ ...target, sort })}`,
    ),

  addComment: (body: {
    animeId?: string
    episodeId?: string
    debateId?: string
    parentId?: string
    body: string
    spoiler?: boolean
  }) => request<{ comment: { id: string } }>('/api/community/comments', { method: 'POST', body }),

  editComment: (id: string, body: { body: string; spoiler: boolean }) =>
    request<{ edited: boolean }>(`/api/community/comments/${id}`, { method: 'PATCH', body }),

  deleteComment: (id: string) =>
    request<{ deleted: boolean }>(`/api/community/comments/${id}`, { method: 'DELETE' }),

  reactComment: (id: string, body: { value: number; sticker?: string | null }) =>
    request<{ score: number; myReaction: { value: number; sticker: string | null } | null }>(
      `/api/community/comments/${id}/react`,
      { method: 'POST', body },
    ),

  reportComment: (id: string, reason: string) =>
    request<{ reported: boolean }>(`/api/community/comments/${id}/report`, {
      method: 'POST',
      body: { reason },
    }),

  pinComment: (id: string) =>
    request<{ pinned: boolean }>(`/api/community/comments/${id}/pin`, { method: 'POST' }),

  stickers: () => request<{ stickers: Sticker[]; favorites: string[] }>('/api/community/stickers'),

  favoriteSticker: (id: string) =>
    request<{ favorite: boolean }>(`/api/community/stickers/${id}/favorite`, { method: 'POST' }),

  debates: (sort = 'trending', category = '') =>
    request<{ debates: Debate[] }>(`/api/community/debates${qs({ sort, category })}`),

  debate: (slug: string) =>
    request<{ debate: Debate; arguments: DebateArgument[] }>(`/api/community/debates/${slug}`),

  createDebate: (body: {
    title: string
    description: string
    category: string
    sideA: string
    sideB: string
    options?: string[]
    closesAt?: string | null
  }) => request<{ slug: string }>('/api/community/debates', { method: 'POST', body }),

  voteDebate: (slug: string, optionId: string) =>
    request<Debate>(`/api/community/debates/${slug}/vote`, { method: 'POST', body: { optionId } }),

  addArgument: (slug: string, body: { side: string; body: string }) =>
    request<{ id: string }>(`/api/community/debates/${slug}/arguments`, { method: 'POST', body }),

  deleteArgument: (id: string) =>
    request<{ deleted: boolean }>(`/api/community/debate-arguments/${id}`, { method: 'DELETE' }),

  closeDebate: (slug: string) =>
    request<{ closed: boolean }>(`/api/community/debates/${slug}/close`, { method: 'POST' }),

  requests: (params: { category?: string; status?: string; sort?: string } = {}) =>
    request<{ requests: CommunityRequest[]; statuses: Record<string, string> }>(
      `/api/community/requests${qs(params)}`,
    ),

  createRequest: (body: { category: string; title: string; description: string }) =>
    request<{ id: string }>('/api/community/requests', { method: 'POST', body }),

  toggleRequest: (id: string, action: 'vote' | 'follow') =>
    request<{ active: boolean; count: number }>(`/api/community/requests/${id}/${action}`, {
      method: 'POST',
    }),

  submitFeedback: (body: {
    type: string
    title: string
    body: string
    rating?: number | null
  }) => request<{ id: string }>('/api/community/feedback', { method: 'POST', body }),

  myFeedback: () => request<{ feedback: FeedbackItem[] }>('/api/community/feedback/mine'),

  profile: (id: string) => request<CommunityProfile>(`/api/community/profiles/${id}`),

  saveProfile: (body: {
    public: boolean
    showLibrary: boolean
    showActivity: boolean
    favoriteAnime: string[]
    favoriteCharacters: string[]
  }) => request<{ settings: unknown }>('/api/me/community-profile', { method: 'PUT', body }),

  block: (id: string) =>
    request<{ blocked: boolean }>(`/api/community/users/${id}/block`, { method: 'POST' }),

  roomsAvailable: () => request<{ titles: AvailableTitle[] }>('/api/community/rooms/available'),

  createRoom: (body: { animeId: string; episodeId?: string; title?: string; privacy?: string }) =>
    request<{ code: string }>('/api/community/rooms', { method: 'POST', body }),

  room: (code: string) => request<{ room: RoomSnapshot }>(`/api/community/rooms/${code}`),

  joinRoom: (code: string) =>
    request<{ joined: boolean; code: string }>(`/api/community/rooms/${code}/join`, { method: 'POST' }),

  leaveRoom: (code: string) =>
    request<{ left?: boolean; closed?: boolean }>(`/api/community/rooms/${code}/leave`, {
      method: 'POST',
    }),

  closeRoom: (code: string) =>
    request<{ closed: boolean }>(`/api/community/rooms/${code}/close`, { method: 'POST' }),

  roomState: (code: string, body: { action: string; position: number; episodeId?: string }) =>
    request<{ playback: RoomPlayback }>(`/api/community/rooms/${code}/state`, { method: 'POST', body }),

  roomMessage: (code: string, body: { body?: string; sticker?: string }) =>
    request<{ id: string }>(`/api/community/rooms/${code}/messages`, { method: 'POST', body }),

  kick: (code: string, userId: string) =>
    request<{ removed: boolean }>(`/api/community/rooms/${code}/kick`, {
      method: 'POST',
      body: { userId },
    }),

  admin: {
    polls: () =>
      request<{
        polls: {
          id: string
          animeId: number
          animeTitle: string
          question: string
          closed: boolean
          createdAt: string
          updatedAt: string
          totalVotes: number
          options: {
            id: string
            name: string
            image: string | null
            role: string
            votes: number
            percentage: number
          }[]
        }[]
      }>('/api/admin/community/character-polls', { admin: true }),

    createPoll: (body: {
      animeId: number
      animeTitle?: string
      question?: string
      closed?: boolean
      options: { name: string; role?: string; image?: string; characterId?: number }[]
    }) =>
      request<{ poll: unknown }>('/api/admin/community/character-polls', {
        method: 'POST',
        body,
        admin: true,
      }),

    updatePoll: (
      id: string,
      body: {
        question?: string
        closed?: boolean
        options?: { name: string; role?: string; image?: string; characterId?: number }[]
      },
    ) =>
      request<{ poll: unknown }>(`/api/admin/community/character-polls/${id}`, {
        method: 'PATCH',
        body,
        admin: true,
      }),

    deletePoll: (id: string) =>
      request<{ deleted: boolean }>(`/api/admin/community/character-polls/${id}`, {
        method: 'DELETE',
        admin: true,
      }),

    stats: () =>
      request<{
        comments: number
        openReports: number
        requests: number
        openRequests: number
        feedback: number
        openFeedback: number
        rooms: number
      }>('/api/admin/community/stats', { admin: true }),

    reports: () =>
      request<{
        reports: {
          id: string
          commentId: string
          reason: string
          status: string
          createdAt: string
          comment: string
          commentStatus: string
          animeId: string | null
          debateId: string | null
          reporter: string
          author: { id: string; name: string }
        }[]
      }>('/api/admin/community/reports', { admin: true }),

    resolveReport: (id: string, action: 'resolve' | 'hide' | 'delete') =>
      request<{ resolved: boolean }>(`/api/admin/community/reports/${id}`, {
        method: 'PATCH',
        body: { action },
        admin: true,
      }),

    requests: () =>
      request<{ requests: CommunityRequest[] }>('/api/admin/community/requests', { admin: true }),

    patchRequest: (
      id: string,
      body: { status?: string; adminResponse?: string; mergedInto?: string },
    ) =>
      request<{ request: CommunityRequest }>(`/api/admin/community/requests/${id}`, {
        method: 'PATCH',
        body,
        admin: true,
      }),

    feedback: () =>
      request<{ feedback: FeedbackItem[] }>('/api/admin/community/feedback', { admin: true }),

    patchFeedback: (
      id: string,
      body: { status?: string; priority?: string; assignee?: string; adminResponse?: string },
    ) =>
      request<{ updated: boolean }>(`/api/admin/community/feedback/${id}`, {
        method: 'PATCH',
        body,
        admin: true,
      }),
  },
}
