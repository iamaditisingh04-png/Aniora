export type AssetKind =
  | 'poster'
  | 'banner'
  | 'character'
  | 'thumbnail'
  | 'hero-image'
  | 'trailer'
  | 'hero-video'
  | 'episode-video'
  | 'subtitle'

export interface AdminLicense {
  status: 'unlicensed' | 'cleared' | 'owned' | 'demo' | 'expired'
  holder: string
  territory: string
  expiresAt: string | null
  notes: string
}

export interface AdminSubtitle {
  id: string
  assetId: string
  label: string
  language: string
  createdAt: string
}

export interface AdminEpisode {
  id: string
  number: number
  title: string
  description: string
  thumbnail: string | null
  duration: number | null
  available: boolean
  published: boolean
  source: { type: string; url: string; provider: string } | null
  videoAssetId?: string | null
  subtitles: AdminSubtitle[]
  createdAt: string
  updatedAt: string
}

export interface AdminSeason {
  id: string
  number: number
  title: string
  published: boolean
  episodes: AdminEpisode[]
  createdAt: string
  updatedAt: string
}

export interface AdminAnime {
  id: string
  sourceId: number | null
  title: string
  romajiTitle: string
  slug: string
  synopsis: string
  year: number | null
  status: string
  format: string
  genres: string[]
  studio: string
  poster: string | null
  banner: string | null
  trailerUrl: string | null
  published: boolean
  archived?: boolean
  demo?: boolean
  license: AdminLicense
  seasons: AdminSeason[]
  createdAt: string
  updatedAt: string
}

export interface AdminAnimeSummary {
  id: string
  sourceId: number | null
  title: string
  romajiTitle: string
  year: number | null
  status: string
  format: string
  poster: string | null
  published: boolean
  license: AdminLicense
  genres: string[]
  studio: string
  seasons: number
  episodes: number
  updatedAt: string
  demo: boolean
  archived?: boolean
}

export interface AdminAsset {
  id: string
  kind: AssetKind
  filename: string
  mime: string | null
  bytes: number
  provider: string
  storageKey: string
  checksum: string
  animeId: string | null
  animeSourceId?: string | null
  episodeId: string | null
  language: string | null
  label: string | null
  collection?: string | null
  url: string | null
  createdAt: string
  processing: {
    status: string
    hls?: boolean
    thumbnails?: boolean
    metadata?: boolean
    message?: string
    jobId?: string | null
  } | null
  heroPublished?: boolean
  heroDefault?: boolean
}

export interface AdminHeroMedia {
  id: string
  mediaId?: string | null
  kind: AssetKind
  type: 'image' | 'video'
  filename: string
  mime: string | null
  bytes: number
  provider: string
  url: string
  label: string | null
  animeId: string | null
  sourceId: string | null
  animeTitle: string | null
  published: boolean
  isDefault: boolean
  createdAt: string
  processing: AdminAsset['processing']
}

export type OwnerMediaCategory = 'homepage' | 'trailer' | 'episode' | 'other'
export type OwnerMediaStatus = 'draft' | 'published' | 'archived'

export interface OwnerMedia {
  id: string
  assetId: string
  category: OwnerMediaCategory
  title: string
  description: string
  animeId: string | null
  animeSourceId: string | null
  animeTitle: string | null
  seasonNumber: number | null
  episodeNumber: number | null
  language: string
  collection: string
  thumbnailAssetId: string | null
  subtitleAssetIds: string[]
  status: OwnerMediaStatus
  licenseOwner: string
  licenseType: string
  distributionPermission: string
  licenseExpiry: string | null
  sourceAttribution: string
  usageRestrictions: string
  homepageSlot: '' | 'default' | 'seasonal' | 'event' | 'featured'
  homepageFeatured: boolean
  createdBy: string
  createdAt: string
  updatedAt: string
  filename: string | null
  kind: AssetKind | null
  mime: string | null
  bytes: number
  provider: string | null
  previewUrl: string | null
  thumbnailUrl: string | null
  processing: AdminAsset['processing']
  assetExists: boolean
}

export interface OwnerMediaStats {
  total: number
  videos: number
  backgrounds: number
  trailers: number
  episodes: number
  licensedEpisodes: number
  published: number
  draft: number
  archived: number
  processing: number
  failed: number
  storageBytes: number
  storageByProvider: Record<string, number>
}

export interface OwnerMediaResponse {
  items: OwnerMedia[]
  stats: OwnerMediaStats
  storage: StorageInfo
  limits: StorageInfo['rules']
  owner: string
}

export interface AdminOverview {
  totals: {
    titles: number
    seasons: number
    episodes: number
    videoAssets: number
    published: number
    draft: number
    pendingUploads: number
    failedJobs: number
    registeredUsers: number
    uniqueSessions: number
    totalAssets: number
  }
  growth: { label: string; added: number; total: number }[]
  uploads: { label: string; uploads: number }[]
  playback: { label: string; seconds: number; views: number }[]
  popular: { title: string; seconds: number; events: number }[]
  recent: AuditEvent[]
  usersNote: string
  storage: { active: string; providers: StorageProvider[]; processing: ProcessingStatus }
  email: string
}

export interface AuditEvent {
  id: string
  at: string
  actor: string
  action: string
  target: string
  detail: string
}

export interface StorageProvider {
  name: string
  configured: boolean
  available?: boolean
  credentialsPresent?: boolean
  missing: string[]
  note: string
}

export interface ProcessingStatus {
  configured: boolean
  provider: string | null
  missing: string[]
  note: string
}

export interface StorageInfo {
  active: string
  requested?: string
  providers: StorageProvider[]
  processing: ProcessingStatus
  rules: { kind: AssetKind; category: string; maxBytes: number; extensions: string[] }[]
}

export interface PublicWatchAnime {
  id: string
  sourceId: number | null
  slug: string
  title: string
  romajiTitle: string
  synopsis: string
  year: number | null
  status: string
  format: string
  genres: string[]
  studio: string
  poster: string | null
  banner: string | null
  trailerUrl: string | null
  demo: boolean
  licenseStatus: string
  licenseHolder: string
  seasons: {
    id: string
    number: number
    title: string
    episodes: {
      id: string
      number: number
      title: string
      description: string
      thumbnail: string | null
      duration: number | null
      available: boolean
      subtitles: { id: string; label: string; language: string }[]
      playbackReady: boolean
    }[]
  }[]
}

export interface PlaybackSource {
  source: { type: string; url: string; provider?: string; demo?: boolean }
  episode: {
    id: string
    number: number
    title: string
    subtitles: { id: string; label: string; language: string; url: string | null }[]
  }
}
