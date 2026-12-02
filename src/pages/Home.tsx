import { useMemo } from 'react'
import { fallbackList, getAnime, getFeatured, getList, snapshotPool } from '../lib/anilist'
import { useLibrary } from '../lib/library'
import { moodByKey } from '../lib/moods'
import { usePreferences } from '../lib/preferences'
import {
  becauseYouWatched,
  basedOnMood,
  hiddenGems,
  nextBinge,
  recommendForYou,
  similarToFavorites,
} from '../lib/recommend'
import { useAsync } from '../lib/useAsync'
import { usePageTitle } from '../lib/usePageTitle'
import type { Anime } from '../lib/types'
import { Hero } from '../components/hero/Hero'
import { OrbitCarousel } from '../components/sections/OrbitCarousel'
import { EditorsPick } from '../components/sections/EditorsPick'
import {
  PopularSection,
  RecentlyAddedSection,
  SeasonalSection,
  TrendingSection,
} from '../components/sections/DiscoveryRails'
import { ContinueWatchingSection } from '../components/sections/PersonalSections'
import { RecommendationSection } from '../components/sections/PersonalizedRails'
import { GenreDiscovery } from '../components/sections/GenreDiscovery'
import { MoodMatch } from '../components/sections/MoodMatch'
import { CascadeSection } from '../components/sections/CascadeSection'
import { DepthShelf } from '../components/sections/DepthShelf'

const unique = (items: Anime[]): Anime[] => {
  const seen = new Set<number>()
  return items.filter((item) => {
    if (!item || seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
}

export default function Home() {
  usePageTitle('Your anime universe. Your story.')

  /* Cached per key, so returning to Home paints instantly instead of refetching. */
  const featuredQuery = useAsync(getFeatured, [], { cacheKey: 'home:featured' })
  const trendingQuery = useAsync(() => getList('trending'), [], { cacheKey: 'home:trending' })
  const popularQuery = useAsync(() => getList('popular'), [], { cacheKey: 'home:popular' })
  const seasonalQuery = useAsync(() => getList('seasonal'), [], { cacheKey: 'home:seasonal' })
  const recentQuery = useAsync(() => getList('recent'), [], { cacheKey: 'home:recent' })
  const editorsQuery = useAsync(() => getAnime(1735), [], { cacheKey: 'home:editors' })

  const { entries, continueWatching, stats } = useLibrary()
  const { prefs } = usePreferences()

  /*
   * The bundled catalogue renders the rails on the first paint, so Home is
   * complete before a single network response lands. Live AniList data then
   * replaces it in place — no skeleton flash, no layout shift.
   */
  const featured = featuredQuery.data ?? fallbackList('featured')
  const trending = trendingQuery.data ?? fallbackList('trending')
  const popular = popularQuery.data ?? fallbackList('popular')
  const seasonal = seasonalQuery.data ?? fallbackList('seasonal')
  const recent = recentQuery.data ?? fallbackList('recent')
  const editors = editorsQuery.data ?? fallbackList('featured')[0] ?? null

  const orbitItems = useMemo(
    () => unique([...(trending.length ? trending : fallbackList('trending')), ...featured]).slice(0, 10),
    [trending, featured],
  )

  const suggestions = popular

  /** Live lists plus the cached catalogue — the engine's candidate pool. */
  const pool = useMemo(
    () => unique([...trending, ...popular, ...seasonal, ...recent, ...snapshotPool()]),
    [trending, popular, seasonal, recent],
  )

  const recommended = useMemo(
    () => recommendForYou(pool, prefs, entries, 10),
    [pool, prefs, entries],
  )
  const because = useMemo(
    () => becauseYouWatched(pool, prefs, entries, 10),
    [pool, prefs, entries],
  )
  const favoritesLike = useMemo(
    () => similarToFavorites(pool, prefs, entries, 10),
    [pool, prefs, entries],
  )
  const binge = useMemo(() => nextBinge(pool, prefs, entries, 10), [pool, prefs, entries])
  const gems = useMemo(() => hiddenGems(pool, prefs, entries, 10), [pool, prefs, entries])
  const moodItems = useMemo(() => basedOnMood(pool, prefs, entries, 10), [pool, prefs, entries])

  const moodLabels = prefs.moods
    .map((key) => moodByKey(key)?.label)
    .filter((label): label is string => Boolean(label))
    .slice(0, 3)

  return (
    <>
      <Hero featured={featured} />
      <OrbitCarousel items={orbitItems} />
      <CascadeSection items={[...orbitItems, ...popular].slice(0, 7)} />
      <EditorsPick anime={editors} loading={editorsQuery.loading && !editors} />
      <TrendingSection items={trending} loading={trendingQuery.loading} />
      <PopularSection items={popular} loading={popularQuery.loading} />
      <SeasonalSection items={seasonal} loading={seasonalQuery.loading} />
      <ContinueWatchingSection entries={continueWatching} suggestions={suggestions} />
      <DepthShelf items={(trending.length ? trending : popular).slice(0, 3)} />

      <RecommendationSection
        index="08"
        eyebrow={entries.length ? 'Tuned to your library' : 'A first thread to pull'}
        title={
          <>
            Recommended <span className="font-serif italic text-lav">for you</span>
          </>
        }
        description={
          entries.length
            ? `Scored from the genres you finish, the titles you favorite and the scores you leave${
                stats.topGenres[0] ? ` — ${stats.topGenres[0].genre.toLowerCase()} sits at the centre` : ''
              }.`
            : 'Your shelf is still empty, so these are the archive’s most-loved titles — save one and this row starts reading you back.'
        }
        items={recommended}
        layout="grid"
        action={{ label: 'Set your taste', to: '/settings' }}
      />

      {because.seed && (
        <RecommendationSection
          index="09"
          eyebrow="Because you watched"
          title={
            <>
              More like{' '}
              <span className="font-serif italic text-lav">{because.seed.title}</span>
            </>
          }
          description={`Same register, different story — ranked from the genres of ${because.seed.title} and everything else you have finished.`}
          items={because.items}
          action={{ label: 'Your library', to: '/library' }}
        />
      )}

      {favoritesLike.seeds.length > 0 && (
        <RecommendationSection
          index="10"
          eyebrow="Similar to your favorites"
          title={
            <>
              In the vein of{' '}
              <span className="font-serif italic text-lav">{favoritesLike.seeds[0].title}</span>
            </>
          }
          description={`Drawn from ${favoritesLike.seeds
            .slice(0, 2)
            .map((seed) => seed.title)
            .join(' and ')} — the favorites you marked, not the ones the algorithm likes.`}
          items={favoritesLike.items}
          action={{ label: 'Favorites', to: '/library?tab=favorites' }}
        />
      )}

      <RecommendationSection
        index="11"
        eyebrow="Your next binge"
        title={
          <>
            Long enough to <span className="font-serif italic text-lav">disappear into</span>
          </>
        }
        description="Twenty-plus episodes, rated 7.2 or higher, filtered against the lengths and formats you prefer."
        items={binge}
        action={{ label: 'Long series', to: '/discover' }}
      />

      <RecommendationSection
        index="12"
        eyebrow="Hidden gems"
        title={
          <>
            Quiet titles, <span className="font-serif italic text-lav">loud reputations</span>
          </>
        }
        description="High scores, small followings — the ones the popularity chart never pushed at you."
        items={gems}
        showReason
      />

      {moodItems.length > 0 && moodLabels.length > 0 && (
        <RecommendationSection
          index="13"
          eyebrow="Based on your mood"
          title={
            <>
              Last reading:{' '}
              <span className="font-serif italic text-lav">{moodLabels.join(' · ')}</span>
            </>
          }
          description="Held from your last MoodMatch session. Change the feeling and this row changes with it."
          items={moodItems}
          action={{ label: 'Open MoodMatch', to: '/mood' }}
        />
      )}

      <GenreDiscovery />
      <MoodMatch />
      <RecentlyAddedSection items={recent} loading={recentQuery.loading} />
    </>
  )
}
