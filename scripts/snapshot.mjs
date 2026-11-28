import { writeFile } from 'node:fs/promises'

const FIELDS = `
  id
  title { romaji english native }
  description
  coverImage { extraLarge large color }
  bannerImage
  averageScore
  meanScore
  popularity
  favourites
  episodes
  duration
  status
  format
  season
  seasonYear
  genres
  isAdult
  trailer { id site thumbnail }
  studios(isMain: true) { nodes { name } }
  nextAiringEpisode { episode timeUntilAiring }
`

const gql = async (query, variables = {}) => {
  const res = await fetch('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  })
  if (!res.ok) throw new Error(`AniList ${res.status}`)
  const json = await res.json()
  if (json.errors) throw new Error(JSON.stringify(json.errors).slice(0, 300))
  return json.data
}

const list = (media, extra = {}) =>
  `Page(perPage: ${media}) { media(type: ANIME, isAdult: false, ${extra}) { ${FIELDS} } }`

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const currentSeason = () => {
  const m = new Date().getUTCMonth() + 1
  return m <= 3 ? 'WINTER' : m <= 6 ? 'SPRING' : m <= 9 ? 'SUMMER' : 'FALL'
}

const run = async () => {
  const year = new Date().getFullYear()
  const jobs = {
    featured: `query { ${list(8, 'id_in: [1735, 16498, 113415, 154587, 101922]')} }`,
    trending: `query { ${list(24, 'sort: TRENDING_DESC')} }`,
    popular: `query { ${list(24, 'sort: POPULARITY_DESC')} }`,
    seasonal: `query { ${list(24, `season: ${currentSeason()}, seasonYear: ${year}, sort: POPULARITY_DESC`)} }`,
    recent: `query { ${list(24, 'sort: START_DATE_DESC')} }`,
    topRated: `query { ${list(24, 'sort: SCORE_DESC')} }`,
    upcoming: `query { ${list(24, 'status: NOT_YET_RELEASED, sort: POPULARITY_DESC')} }`,
    airing: `query { ${list(24, 'status: RELEASING, sort: TRENDING_DESC')} }`,
  }
  const out = {}
  for (const [key, query] of Object.entries(jobs)) {
    process.stdout.write(`${key}… `)
    const data = await gql(query)
    out[key] = data.Page.media.filter((m) => m && m.coverImage?.extraLarge)
    console.log(out[key].length)
    await sleep(900)
  }
  await writeFile(
    new URL('../src/data/snapshot.json', import.meta.url),
    JSON.stringify(out),
  )
  console.log('snapshot saved')
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
