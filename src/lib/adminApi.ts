import type {
  AdminAnime,
  AdminAnimeSummary,
  AdminAsset,
  AdminEpisode,
  AdminHeroMedia,
  AdminSeason,
  AdminOverview,
  AssetKind,
  AuditEvent,
  PlaybackSource,
  PublicWatchAnime,
  StorageInfo,
} from './adminTypes'

export class ApiError extends Error {
  status: number
  missing?: string[]

  constructor(message: string, status: number, missing?: string[]) {
    super(message)
    this.status = status
    this.missing = missing
  }
}

interface RequestOptions {
  method?: string
  body?: unknown
  signal?: AbortSignal
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {}
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  if (options.method && options.method !== 'GET') headers['x-aniora-admin'] = '1'

  const response = await fetch(path, {
    method: options.method || 'GET',
    credentials: 'same-origin',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
  })

  const text = await response.text()
  let payload: unknown = null
  try {
    payload = text ? JSON.parse(text) : null
  } catch {
    payload = null
  }

  if (!response.ok) {
    const data = (payload || {}) as { error?: string; missing?: string[] }
    throw new ApiError(data.error || `Request failed (${response.status})`, response.status, data.missing)
  }
  return payload as T
}

/* -------------------------------------------------------------------------- */
/* Admin                                                                     */
/* -------------------------------------------------------------------------- */

export const adminApi = {
  session: () => request<{ authenticated: boolean; email?: string }>('/api/admin/session'),

  login: (email: string, password: string) =>
    request<{ authenticated: boolean; email: string }>('/api/admin/login', {
      method: 'POST',
      body: { email, password },
    }),

  logout: () => request<{ authenticated: boolean }>('/api/admin/logout', { method: 'POST' }),

  overview: () => request<AdminOverview>('/api/admin/overview'),

  storage: () => request<StorageInfo>('/api/admin/storage'),

  audit: () => request<{ events: AuditEvent[] }>('/api/admin/audit'),

  anime: (params: { q?: string; status?: string; sort?: string } = {}) => {
    const query = new URLSearchParams()
    if (params.q) query.set('q', params.q)
    if (params.status) query.set('status', params.status)
    if (params.sort) query.set('sort', params.sort)
    const suffix = query.toString() ? `?${query}` : ''
    return request<{ items: AdminAnimeSummary[] }>(`/api/admin/anime${suffix}`)
  },

  getAnime: (id: string) => request<{ anime: AdminAnime }>(`/api/admin/anime/${id}`),

  createAnime: (body: Record<string, unknown>) =>
    request<{ anime: AdminAnime }>('/api/admin/anime', { method: 'POST', body }),

  updateAnime: (id: string, body: Record<string, unknown>) =>
    request<{ anime: AdminAnime }>(`/api/admin/anime/${id}`, { method: 'PATCH', body }),

  archiveAnime: (id: string) =>
    request<{ archived: boolean }>(`/api/admin/anime/${id}`, { method: 'DELETE' }),

  createSeason: (animeId: string, body: Record<string, unknown>) =>
    request<{ season: AdminSeason }>(`/api/admin/anime/${animeId}/seasons`, {
      method: 'POST',
      body,
    }),

  updateSeason: (id: string, body: Record<string, unknown>) =>
    request<{ season: AdminSeason }>(`/api/admin/seasons/${id}`, { method: 'PATCH', body }),

  deleteSeason: (id: string) =>
    request<{ deleted: boolean }>(`/api/admin/seasons/${id}`, { method: 'DELETE' }),

  createEpisode: (seasonId: string, body: Record<string, unknown>) =>
    request<{ episode: AdminEpisode }>(`/api/admin/seasons/${seasonId}/episodes`, {
      method: 'POST',
      body,
    }),

  updateEpisode: (id: string, body: Record<string, unknown>) =>
    request<{ episode: AdminEpisode }>(`/api/admin/episodes/${id}`, { method: 'PATCH', body }),

  deleteEpisode: (id: string) =>
    request<{ deleted: boolean }>(`/api/admin/episodes/${id}`, { method: 'DELETE' }),

  assets: (kind?: AssetKind) =>
    request<{ assets: AdminAsset[] }>(`/api/admin/assets${kind ? `?kind=${kind}` : ''}`),

  deleteAsset: (id: string, force = false) =>
    request<{ deleted: boolean }>(`/api/admin/assets/${id}${force ? '?force=1' : ''}`, {
      method: 'DELETE',
    }),

  heroMedia: () => request<{ items: AdminHeroMedia[] }>('/api/admin/hero-media'),

  updateHeroMedia: (
    id: string,
    body: { published?: boolean; isDefault?: boolean; label?: string; animeSourceId?: string },
  ) =>
    request<{ asset: AdminAsset }>(`/api/admin/hero-media/${id}`, { method: 'PATCH', body }),

  deleteHeroMedia: (id: string) =>
    request<{ deleted: boolean }>(`/api/admin/hero-media/${id}`, { method: 'DELETE' }),

  attachSubtitle: (episodeId: string, body: { assetId: string; label: string; language: string }) =>
    request<{ track: unknown }>(`/api/admin/episodes/${episodeId}/subtitles`, {
      method: 'POST',
      body,
    }),

  removeSubtitle: (episodeId: string, trackId: string) =>
    request<null>(`/api/admin/episodes/${episodeId}/subtitles/${trackId}`, {
      method: 'DELETE',
    }),
}

/* -------------------------------------------------------------------------- */
/* Public                                                                    */
/* -------------------------------------------------------------------------- */

export const watchApi = {
  anime: (id: string) => request<{ anime: PublicWatchAnime }>(`/api/watch/${id}`),

  source: (episodeId: string) => request<PlaybackSource>(`/api/playback/source/${episodeId}`),

  playback: (body: {
    episodeId: string
    position: number
    duration: number
    delta: number
    sessionId: string
    event: string
  }) => request<null>('/api/playback', { method: 'POST', body }),
}

/* -------------------------------------------------------------------------- */
/* Upload with real progress + cancellation                                  */
/* -------------------------------------------------------------------------- */

export interface UploadMeta {
  kind: AssetKind
  animeId?: string
  animeSourceId?: string
  episodeId?: string
  language?: string
  label?: string
}

export function uploadAsset(
  file: File,
  meta: UploadMeta,
  onProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<AdminAsset> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/api/admin/media/upload')
    xhr.withCredentials = true
    xhr.setRequestHeader('x-aniora-admin', '1')
    xhr.setRequestHeader('x-asset-kind', meta.kind)
    xhr.setRequestHeader('x-filename', encodeURIComponent(file.name))
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream')
    if (meta.animeId) xhr.setRequestHeader('x-anime-id', meta.animeId)
    if (meta.animeSourceId) xhr.setRequestHeader('x-anime-source-id', meta.animeSourceId)
    if (meta.episodeId) xhr.setRequestHeader('x-episode-id', meta.episodeId)
    if (meta.language) xhr.setRequestHeader('x-language', meta.language)
    if (meta.label) xhr.setRequestHeader('x-label', meta.label)

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100))
    }
    xhr.onload = () => {
      let payload: { asset?: AdminAsset; error?: string; missing?: string[] } = {}
      try {
        payload = JSON.parse(xhr.responseText)
      } catch {
        /* empty response */
      }
      if (xhr.status >= 200 && xhr.status < 300 && payload.asset) {
        onProgress(100)
        resolve(payload.asset)
      } else {
        reject(new ApiError(payload.error || `Upload failed (${xhr.status})`, xhr.status, payload.missing))
      }
    }
    xhr.onerror = () => reject(new ApiError('The upload connection failed. Nothing was stored.', 0))
    xhr.onabort = () =>
      reject(Object.assign(new ApiError('Upload cancelled.', 0), { name: 'AbortError' }))
    signal?.addEventListener('abort', () => xhr.abort())
    xhr.send(file)
  })
}
