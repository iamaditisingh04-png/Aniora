export interface TourStep {
  id: string
  eyebrow: string
  title: string
  body: string
  /** Route the step lives on. `null` keeps the visitor where they are. */
  route: string | null
  /** Stable selector for the element to spotlight. `null` centres the card. */
  target: string | null
  /** Preferred tooltip side when there is room. */
  placement?: 'auto' | 'top' | 'bottom'
}

const ANIME_ROUTE = '/anime/16498'

/**
 * The guided tour walks the real interface. Every target is a `data-tour`
 * attribute so layout changes never break the anchor; when an element is
 * missing (empty library, offline catalogue) the step still renders centred.
 */
export const TOUR_STEPS: TourStep[] = [
  {
    id: 'home',
    eyebrow: 'Home',
    title: 'Your universe, curated',
    body: 'The hero stage opens on the featured title. Below it, the orbit and cascading shelves, trending and seasonal rows, and personalised recommendations that shift as your library grows.',
    route: '/',
    target: '[data-tour="home-hero"]',
  },
  {
    id: 'explore',
    eyebrow: 'Explore',
    title: 'Search, filter, wander',
    body: 'Discover holds the entire index. Search by title, then narrow by genre, year, format, score or airing status — or jump straight into a seasonal collection.',
    route: '/discover',
    target: '[data-tour="discover-filters"]',
  },
  {
    id: 'details',
    eyebrow: 'Anime details',
    title: 'Every record has a world',
    body: 'Open a title to read its synopsis, score, genres and airing details, watch the trailer, browse seasons and episodes, and follow related recommendations.',
    route: ANIME_ROUTE,
    target: '[data-tour="detail-meta"]',
  },
  {
    id: 'library',
    eyebrow: 'My library',
    title: 'Build the shelf',
    body: 'Save a title from any card or record. It is filed into Currently Watching, Completed, Plan to Watch, On Hold or Dropped — and favourites are one tap away.',
    route: '/library',
    target: '[data-tour="library-statuses"]',
  },
  {
    id: 'progress',
    eyebrow: 'Watch progress',
    title: 'Never lose your place',
    body: 'Log episodes from a record or your shelf. Progress saves automatically, Continue Watching picks up where you left off, and signed-in shelves follow you between devices.',
    route: '/library',
    target: '[data-tour="library-progress"]',
  },
  {
    id: 'mood',
    eyebrow: 'MoodMatch',
    title: 'Tell us how you feel.',
    body: "We'll find your next obsession. Pick a mood, shape the kind of watch you want, and the engine scores real catalogue titles — explaining why each one belongs.",
    route: '/mood',
    target: '[data-tour="mood-intro"]',
  },
  {
    id: 'profile',
    eyebrow: 'Profile & statistics',
    title: 'Your story, measured',
    body: 'Set preferences, tune recommendations and watch your statistics build: hours, completion, favourite genres, scores and recent activity — all in one place.',
    route: '/profile',
    target: '[data-tour="profile-stats"]',
  },
  {
    id: 'finish',
    eyebrow: 'Finish',
    title: 'Your universe is ready.',
    body: 'That is the whole map. Start with a mood, save something to the shelf, or wander the index — you can replay this tour any time from Profile or Settings.',
    route: null,
    target: null,
  },
]
