
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getAnime } from '../lib/anilist'
import { cn } from '../lib/cn'
import {
  countdown,
  episodeTotal,
  formatLabel,
  plainText,
  popularityLabel,
  runtimeLabel,
  scoreOf,
  statusLabel,
  timeAgo,
} from '../lib/format'
import { seedFromAnime, useLibrary } from '../lib/library'
import { STATUS_META, STATUS_ORDER } from '../lib/status'
import type { AnimeCharacter, LibraryStatus, RelatedNode } from '../lib/types'
import { useAsync } from '../lib/useAsync'
import { usePageTitle } from '../lib/usePageTitle'
import { useAuth } from '../lib/auth'
import { AnimeCard } from '../components/anime/AnimeCard'
import { SpinCard } from '../components/immersive/SpinCard'
import { Button, ButtonLink } from '../components/ui/Button'
import { EpisodeInput } from '../components/ui/EpisodeInput'
import { FavoriteButton } from '../components/ui/FavoriteButton'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Minus,
  Play,
  Plus,
  RotateCcw,
  Star,
  Trash,
} from '../components/ui/Icons'
import { ProgressBar, SaveButton } from '../components/ui/SaveButton'
import { SmartImage } from '../components/ui/SmartImage'
import { TrailerModal } from '../components/ui/TrailerModal'
import { BlockSkeleton, LineSkeleton } from '../components/ui/Skeletons'
import { CommentsSection } from '../components/community/CommentsSection'

const NON_ANIME = new Set(['MANGA', 'NOVEL', 'ONE_SHOT'])

const STATUS_OPTIONS: { key: LibraryStatus; label: string }[] = STATUS_ORDER.map((key) => ({
  key,
  label: STATUS_META[key].short,
}))

interface CharacterPollOption {
  id: string
  characterId: number
  name: string
  image: string | null
  role: string
  votes: number
  percentage: number
}

interface CharacterPoll {
  id: string
  animeId: number
  question: string
  totalVotes: number
  myVote: string | null
  closed?: boolean
  options: CharacterPollOption[]
}

/** The API may return either a poll directly or wrapped as { poll }. */
function normalizeCharacterPoll(payload: unknown): CharacterPoll | null {
  if (!payload || typeof payload !== 'object') return null

  const envelope = payload as { poll?: unknown }
  const candidate = (envelope.poll ?? payload) as Partial<CharacterPoll> | null
  if (!candidate || typeof candidate !== 'object') return null

  return {
    id: typeof candidate.id === 'string' ? candidate.id : '',
    animeId: Number(candidate.animeId) || 0,
    question: typeof candidate.question === 'string' ? candidate.question : 'Who is your favourite character?',
    totalVotes: Number(candidate.totalVotes) || 0,
    myVote: typeof candidate.myVote === 'string' ? candidate.myVote : null,
    closed: Boolean(candidate.closed),
    options: Array.isArray(candidate.options) ? candidate.options : [],
  }
}

function CharacterGallery({ characters }: { characters: AnimeCharacter[] }) {
  const [selected, setSelected] = useState<AnimeCharacter | null>(null)

  if (!characters.length) return null

  return (
    <section className="mt-14 border-t border-white/[0.08] pt-9">
      <div className="flex items-center gap-3">
        <span className="h-px w-8 bg-lav/40" />
        <span className="eyebrow">The cast</span>
      </div>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-[clamp(1.4rem,2.4vw,2rem)] font-semibold tracking-[-0.02em] text-bone">
            Meet the <span className="font-serif italic text-lav">characters</span>
          </h2>
          <p className="mt-2 text-[11px] text-tertiary">
            Character information and portraits powered by AniList.
          </p>
        </div>
        <span className="text-[9px] uppercase tracking-[0.18em] text-label">
          {characters.length} characters
        </span>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {characters.map((character) => (
          <button
            key={character.id}
            type="button"
            onClick={() => setSelected(character)}
            className="group overflow-hidden rounded-[5px] border border-white/[0.08] bg-white/[0.025] text-left transition hover:-translate-y-1 hover:border-lav/40"
          >
            <div className="relative aspect-[4/5] overflow-hidden bg-white/[0.04]">
              <SmartImage
                src={character.image?.large || character.image?.medium || ''}
                alt={character.name.full}
                className="h-full w-full"
                imgClassName="object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-ink/90 to-transparent" />
              <span className="absolute bottom-3 left-3 text-[8px] uppercase tracking-[0.2em] text-lav">
                Character
              </span>
            </div>
            <div className="p-3">
              <p className="truncate text-[12px] font-medium text-bone">
                {character.name.full}
              </p>
              {character.name.native && (
                <p className="mt-1 truncate text-[10px] text-label">
                  {character.name.native}
                </p>
              )}
            </div>
          </button>
        ))}
      </div>

      {selected && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-ink/85 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label={`${selected.name.full} details`}
          onClick={() => setSelected(null)}
        >
          <div
            className="relative grid w-full max-w-2xl overflow-hidden rounded-[6px] border border-white/10 bg-[#100e17] sm:grid-cols-[220px_1fr]"
            onClick={(event) => event.stopPropagation()}
          >
            <SmartImage
              src={selected.image?.large || selected.image?.medium || ''}
              alt={selected.name.full}
              className="aspect-[4/5] w-full sm:aspect-auto sm:min-h-[320px]"
            />
            <div className="p-6 sm:p-8">
              <p className="eyebrow mb-3">Character profile</p>
              <h3 className="font-display text-2xl font-semibold text-bone">
                {selected.name.full}
              </h3>
              {selected.name.native && (
                <p className="mt-2 text-sm text-lav">{selected.name.native}</p>
              )}
              <p className="mt-5 max-h-52 overflow-y-auto whitespace-pre-line text-[12px] leading-[1.8] text-tertiary">
                {selected.description?.replace(/~!/g, '').replace(/!~/g, '') ||
                  'No character description is available.'}
              </p>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="mt-7 rounded-full border border-white/15 px-5 py-2 text-[9px] uppercase tracking-[0.18em] text-secondary transition hover:border-lav/50 hover:text-bone"
              >
                Close profile
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

function CharacterPoll({
  animeId,
  animeTitle,
  characters,
}: {
  animeId: number
  animeTitle: string
  characters: AnimeCharacter[]
}) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [poll, setPoll] = useState<CharacterPoll | null>(null)
  const [loading, setLoading] = useState(true)
  const [voting, setVoting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    async function loadPoll() {
      setLoading(true)
      setError('')

      try {
        const response = await fetch(
          `/api/community/character-polls/${animeId}`,
          { credentials: 'same-origin' },
        )

        if (!response.ok) {
          if (response.status === 404) {
            throw new Error('The character poll is being prepared.')
          }
          throw new Error('Could not load the character poll.')
        }

        const payload: unknown = await response.json()
        const nextPoll = normalizeCharacterPoll(payload)
        if (!nextPoll) throw new Error('The character poll response was invalid.')
        if (!cancelled) setPoll(nextPoll)
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not load the poll.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    if (characters.length) loadPoll()
    else {
      setLoading(false)
      setError('Character information is not available for this title yet.')
    }

    return () => {
      cancelled = true
    }
  }, [animeId, characters.length])

  async function vote(optionId: string) {
    if (!user) {
      navigate('/login')
      return
    }

    if (!poll || voting) return

    setVoting(true)
    setError('')

    try {
      const response = await fetch(
        `/api/community/character-polls/${animeId}/vote`,
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ optionId }),
        },
      )

      const payload: unknown = await response.json()
      const data = payload as { error?: string }

      if (!response.ok) {
        throw new Error(data.error || 'Your vote could not be saved.')
      }

      const nextPoll = normalizeCharacterPoll(payload)
      if (!nextPoll) throw new Error('The updated poll response was invalid.')
      setPoll(nextPoll)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Your vote could not be saved.')
    } finally {
      setVoting(false)
    }
  }

  if (!characters.length) return null

  return (
    <section className="mt-14 border-t border-white/[0.08] pt-9">
      <div className="flex items-center gap-3">
        <span className="h-px w-8 bg-ember/50" />
        <span className="eyebrow">Community vote</span>
      </div>

      <div className="mt-3">
        <h2 className="font-display text-[clamp(1.4rem,2.4vw,2rem)] font-semibold tracking-[-0.02em] text-bone">
          Who is your <span className="font-serif italic text-lav">favourite?</span>
        </h2>
        <p className="mt-2 text-[11px] text-tertiary">
          {poll?.closed
            ? `Voting has closed for ${animeTitle}. The final results are below.`
            : `Pick your favourite character from ${animeTitle}. One vote per account.`}
        </p>
      </div>

      {loading ? (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {Array.from({ length: Math.min(characters.length, 4) }).map((_, index) => (
            <BlockSkeleton key={index} className="aspect-[4/5] w-full" />
          ))}
        </div>
      ) : error && !poll ? (
        <p className="mt-5 rounded border border-white/10 bg-white/[0.03] p-4 text-[11px] text-tertiary">
          {error}
        </p>
      ) : poll && poll.options.length > 0 ? (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {poll.options.map((option) => {
              const selected = poll.myVote === option.id

              return (
                <button
                  key={option.id}
                  type="button"
                  disabled={voting || Boolean(poll.closed)}
                  onClick={() => vote(option.id)}
                  className={cn(
                    'group relative overflow-hidden rounded-[5px] border text-left transition',
                    selected
                      ? 'border-lav/70 bg-lav/[0.08]'
                      : 'border-white/[0.08] bg-white/[0.025] hover:border-lav/40',
                    (voting || poll.closed) && 'cursor-wait opacity-70',
                  )}
                >
                  <div className="relative aspect-[4/5] overflow-hidden bg-white/[0.04]">
                    {option.image ? (
                      <SmartImage
                        src={option.image}
                        alt={option.name}
                        className="h-full w-full"
                        imgClassName="object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-label">
                        No image
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-ink/90 via-transparent to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-3">
                      <p className="truncate text-[12px] font-semibold text-bone">
                        {option.name}
                      </p>
                      <p className="mt-1 text-[9px] uppercase tracking-[0.16em] text-lav">
                        {option.percentage}% · {option.votes} votes
                      </p>
                    </div>
                    {selected && (
                      <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-lav text-ink">
                        <Check size={14} />
                      </span>
                    )}
                  </div>
                  <div className="h-1 bg-white/[0.06]">
                    <div
                      className="h-full bg-lav transition-all duration-500"
                      style={{ width: `${Math.max(0, Math.min(100, option.percentage))}%` }}
                    />
                  </div>
                  <div className="p-2.5">
                    <span className="text-[9px] uppercase tracking-[0.16em] text-tertiary">
                      {poll.closed
                        ? selected
                          ? 'Your vote · closed'
                          : 'Voting closed'
                        : selected
                          ? 'Your vote'
                          : user
                            ? 'Vote for character'
                            : 'Sign in to vote'}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-4">
            <p className="text-[10px] uppercase tracking-[0.16em] text-label">
              {poll.closed ? 'Voting closed · ' : ''}
              {poll.totalVotes.toLocaleString()} total votes
            </p>
            {!user && !poll.closed && (
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="text-[9px] uppercase tracking-[0.18em] text-lav transition hover:text-bone"
              >
                Sign in to participate <ArrowRight size={11} className="ml-1 inline" />
              </button>
            )}
          </div>
          {error && <p className="mt-3 text-[11px] text-red-300/80">{error}</p>}
        </>
      ) : poll ? (
        <p className="mt-5 rounded border border-white/10 bg-white/[0.03] p-4 text-[11px] text-tertiary">
          The poll loaded, but no character options were returned. Please refresh in a moment.
        </p>
      ) : null}
    </section>
  )
}

export default function AnimeDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const animeId = Number(id)
  const query = useAsync(
    () => (Number.isFinite(animeId) ? getAnime(animeId) : Promise.resolve(null)),
    [animeId],
  )
  const anime = query.data
  const reduce = useReducedMotion()
  const bannerRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({
    target: bannerRef,
    offset: ['start start', 'end start'],
  })
  const [trailerOpen, setTrailerOpen] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const lib = useLibrary()

  const bannerY = useTransform(scrollYProgress, [0, 1], ['0%', '16%'])
  const bannerScale = useTransform(scrollYProgress, [0, 1], [1.04, 1.14])
  const bannerFade = useTransform(scrollYProgress, [0, 0.9], [1, 0.35])

  const pageTitle = anime ? anime.title.english || anime.title.romaji : 'Record'

  usePageTitle(pageTitle, {
    description: anime
      ? [
          `${pageTitle}${anime.seasonYear ? ` (${anime.seasonYear})` : ''}`,
          anime.genres.slice(0, 3).join(' · '),
          anime.description?.replace(/<[^>]+>/g, ' ').slice(0, 150),
        ]
          .filter(Boolean)
          .join(' — ')
      : undefined,
    image: anime?.coverImage?.extraLarge || anime?.coverImage?.large || null,
    type: 'article',
    jsonLd: anime
      ? {
          '@context': 'https://schema.org',
          '@type': 'TVSeries',
          name: pageTitle,
          description: anime.description?.replace(/<[^>]+>/g, ' ').trim() || undefined,
          image: anime.coverImage?.extraLarge || anime.coverImage?.large || undefined,
          genre: anime.genres,
          datePublished: anime.seasonYear ? String(anime.seasonYear) : undefined,
          numberOfEpisodes: anime.episodes || undefined,
        }
      : null,
  })

  const related = useMemo(() => {
    const edges = anime?.relations?.edges ?? []
    const seen = new Set<number>()

    return edges
      .filter((edge) => {
        const node = edge.node
        if (!node || !node.coverImage?.extraLarge) return false
        if (NON_ANIME.has(node.format ?? '')) return false
        if (seen.has(node.id)) return false
        seen.add(node.id)
        return true
      })
      .map((edge) => edge.node as RelatedNode)
      .slice(0, 6)
  }, [anime])

  const recommended = useMemo(() => {
    const nodes = anime?.recommendations?.nodes ?? []
    const seen = new Set<number>()

    return nodes
      .map((node) => node.mediaRecommendation)
      .filter((node): node is RelatedNode => {
        if (!node || !node.coverImage?.extraLarge) return false
        if (seen.has(node.id)) return false
        seen.add(node.id)
        return true
      })
      .slice(0, 8)
  }, [anime])

  if (query.loading && !anime) {
    return (
      <div className="pt-[92px]">
        <BlockSkeleton className="h-[62vh] w-full" />
        <div className="shell -mt-24 grid gap-12 pb-24 lg:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            <LineSkeleton className="h-10 w-2/3" />
            <LineSkeleton className="w-full" />
            <LineSkeleton className="w-11/12" />
            <LineSkeleton className="w-4/5" />
          </div>
          <BlockSkeleton className="h-72 w-full" />
        </div>
      </div>
    )
  }

  if (!anime) {
    return (
      <div className="shell flex min-h-[75vh] flex-col items-center justify-center py-32 text-center">
        <p className="eyebrow mb-4">Record unavailable</p>
        <h1 className="font-display text-[clamp(2rem,5vw,3.4rem)] font-extrabold uppercase leading-tight tracking-[-0.03em] text-bone">
          This record is
          <br />
          <span className="font-serif font-normal normal-case italic text-lav">
            not answering
          </span>
        </h1>
        <p className="mt-4 max-w-sm text-xs leading-relaxed text-tertiary">
          The archive could not return this title. It may have been removed, or the connection is
          resting.
        </p>
        <div className="mt-8 flex gap-3">
          <ButtonLink to="/discover">Back to the index</ButtonLink>
          <Button variant="outline" onClick={query.reload}>
            Try again
          </Button>
        </div>
      </div>
    )
  }

  const title = anime.title.english || anime.title.romaji
  const total = episodeTotal(anime)
  const seed = seedFromAnime(anime)
  const entry = lib.getEntry(anime.id)
  const synopsis = plainText(anime.description)
  const studio = anime.studios?.nodes?.[0]?.name ?? null

 const characters: AnimeCharacter[] = (anime.characters?.edges ?? [])
  .map((edge: { node: AnimeCharacter }) => edge.node)
  .filter((character: AnimeCharacter) =>
    Boolean(character?.id && character?.name?.full),
  )
  function requireSignIn(action: () => void) {
    if (!user) {
      navigate('/login')
      return
    }
    action()
  }

  return (
    <article>
      {/* Cinematic header */}
      <div

        ref={bannerRef}
        className="relative h-[min(88svh,880px)] min-h-[600px] overflow-hidden"
      >
        <motion.div
          className="absolute inset-0"
          style={reduce ? undefined : { y: bannerY, scale: bannerScale, opacity: bannerFade }}
        >
          <SmartImage
            src={anime.bannerImage ?? anime.coverImage.extraLarge}
            alt=""
            className="h-full w-full"
            imgClassName="object-cover object-center"
            eager
          />
        </motion.div>

        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(7,6,10,0.85)_0%,rgba(7,6,10,0.35)_28%,rgba(7,6,10,0.55)_62%,#07060A_100%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(7,6,10,0.95)_0%,rgba(7,6,10,0.55)_45%,rgba(7,6,10,0.15)_75%,rgba(7,6,10,0.7)_100%)]" />
        <div className="absolute inset-0 bg-gradient-to-t from-plum/25 via-transparent to-transparent mix-blend-color" />

        <div
          data-tour="detail-meta"
          className="shell relative flex h-full flex-col justify-end pb-12 pt-28"
        >
          <Link
            to="/discover"
            className="mb-auto inline-flex w-fit items-center gap-2 text-[10px] uppercase tracking-[0.22em] text-tertiary transition hover:text-bone"
          >
            <ArrowLeft size={13} /> The index
          </Link>

          <div className="mt-16 grid items-end gap-8 md:grid-cols-[170px_minmax(0,1fr)] md:gap-10 lg:grid-cols-[210px_minmax(0,1fr)]">
            <motion.div
              initial={reduce ? false : { opacity: 0, y: 26 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
              className="hidden md:block"
            >
              <div className="poster-shell overflow-hidden rounded-[4px] border border-white/15 shadow-[0_40px_90px_-40px_rgba(0,0,0,0.95)]">
                <SmartImage
                  src={anime.coverImage.extraLarge}
                  alt={title}
                  className="aspect-[2/3] w-full"
                  eager
                />
              </div>
            </motion.div>

            <div>
              <motion.div
                initial={reduce ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.05 }}
                className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] uppercase tracking-[0.2em] text-tertiary"
              >
                <span className="text-lav">{formatLabel(anime.format) ?? 'Anime'}</span>
                {anime.seasonYear && <span>{anime.seasonYear}</span>}
                {statusLabel(anime.status) && <span>{statusLabel(anime.status)}</span>}
                {anime.nextAiringEpisode && (
                  <span className="flex items-center gap-1.5 text-ember">
                    <Clock size={11} /> Ep {anime.nextAiringEpisode.episode} in{' '}
                    {countdown(anime.nextAiringEpisode.timeUntilAiring)}
                  </span>
                )}
              </motion.div>

              <motion.h1
                initial={reduce ? false : { opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.95, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                className="mt-4 font-display text-[clamp(2.1rem,5.4vw,4.6rem)] font-extrabold uppercase leading-[0.92] tracking-[-0.042em] text-bone"
              >
                {title}
              </motion.h1>

              {anime.title.native && (
                <p className="mt-3 font-serif text-sm italic tracking-[0.06em] text-tertiary">
                  {anime.title.native}
                </p>
              )}

              <motion.div
                initial={reduce ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.2 }}
                className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[10.5px] uppercase tracking-[0.18em] text-tertiary"
              >
                {scoreOf(anime) && (
                  <span className="flex items-center gap-1.5 text-[13px] font-semibold tracking-normal text-bone">
                    <Star size={13} className="text-ember" /> {scoreOf(anime)}
                    <span className="text-[9px] font-normal uppercase tracking-[0.16em] text-label">
                      / 10
                    </span>
                  </span>
                )}
                {total && <span>{total} episodes</span>}
                {anime.duration && <span>{anime.duration} min</span>}
                {studio && <span>{studio}</span>}
              </motion.div>

              <motion.div
                initial={reduce ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.28 }}
                className="mt-7 flex flex-wrap items-center gap-2.5"
              >
                <SaveButton seed={seed} withLabel className={cn('h-11 px-5', entry && 'border-lav/60')} />
                <FavoriteButton seed={seed} withLabel className={cn('h-11', entry?.favorite && 'border-lav/60')} />
                <Button
                  variant="outline"
                  onClick={() => setTrailerOpen(true)}
                  icon={<Play size={12} />}
                  className="h-11"
                >
                  Trailer
                </Button>

                {!entry ? (
                  <Button
                    variant="subtle"
                    className="h-11"
                    onClick={() => requireSignIn(() => lib.add(seed, 'watching'))}
                    icon={<Plus size={13} />}
                  >
                    Start watching
                  </Button>
                ) : (
                  <Button
                    variant="subtle"
                    className="h-11"
                    onClick={() => requireSignIn(() => lib.stepProgress(seed, 1))}
                    icon={<Plus size={13} />}
                  >
                    Log episode {entry.progress + 1}
                  </Button>
                )}
              </motion.div>

              <div className="mt-6 flex flex-wrap gap-1.5">
                {anime.genres.map((genre) => (
                  <Link
                    key={genre}
                    to={`/discover?genre=${encodeURIComponent(genre)}`}
                    className="rounded-full border border-white/12 px-3 py-1 text-[9px] uppercase tracking-[0.16em] text-tertiary transition hover:border-lav/45 hover:text-bone"
                  >
                    {genre}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="shell relative grid gap-12 pb-6 pt-4 lg:grid-cols-[minmax(0,1fr)_356px] lg:gap-16">
        <div>
          <div className="flex items-center gap-3">
            <span className="h-px w-8 bg-lav/40" />
            <span className="eyebrow">Synopsis</span>
          </div>
          <p
            className={cn(
              'mt-4 max-w-2xl text-[13.5px] leading-[1.85] text-secondary',
              !expanded && 'line-clamp-5',
            )}
          >
            {synopsis ||
              'No synopsis is on record for this title. The catalogue lists it without a description.'}
          </p>

          {synopsis.length > 300 && (
            <button
              type="button"
              onClick={() => setExpanded((value) => !value)}
              className="mt-3 text-[10px] uppercase tracking-[0.2em] text-lav-dim underline decoration-lav/30 underline-offset-4 transition hover:text-bone"
            >
              {expanded ? 'Collapse' : 'Read full synopsis'}
            </button>
          )}

          {anime.trailer?.id && (
            <div className="mt-10">
              <div className="flex items-center gap-3">
                <span className="h-px w-8 bg-lav/40" />
                <span className="eyebrow">Preview</span>
              </div>
              <button
                type="button"
                onClick={() => setTrailerOpen(true)}
                className="group relative mt-4 block aspect-video w-full overflow-hidden rounded-[4px] border border-white/10"
              >
                <SmartImage
                  src={anime.trailer.thumbnail ?? anime.bannerImage}
                  alt={`${title} trailer`}
                  className="h-full w-full"
                  imgClassName="transition-transform duration-[1.4s] group-hover:scale-105"
                />
                <span className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/20 to-transparent" />
                <span className="absolute inset-0 flex items-center justify-center">
                  <span className="flex h-16 w-16 items-center justify-center rounded-full border border-white/30 bg-ink/40 text-bone backdrop-blur-md transition-transform duration-500 group-hover:scale-110">
                    <Play size={20} />
                  </span>
                </span>
                <span className="absolute bottom-4 left-5 text-[9px] uppercase tracking-[0.24em] text-secondary">
                  Watch the trailer
                </span>
              </button>
            </div>
          )}

          <dl className="mt-12 grid grid-cols-2 gap-6 border-t border-white/[0.08] pt-8 sm:grid-cols-4">
            {[
              { label: 'Format', value: formatLabel(anime.format) ?? '—' },
              { label: 'Episodes', value: total ? String(total) : '—' },
              { label: 'Runtime', value: runtimeLabel(anime) ?? '—' },
              { label: 'Status', value: statusLabel(anime.status) ?? '—' },
              {
                label: 'Season',
                value: anime.season
                  ? `${anime.season.charAt(0)}${anime.season.slice(1).toLowerCase()} ${anime.seasonYear ?? ''}`
                  : '—',
              },
              { label: 'Studio', value: studio ?? '—' },
              { label: 'Popularity', value: popularityLabel(anime.popularity) ?? '—' },
              { label: 'Favourites', value: popularityLabel(anime.favourites) ?? '—' },
            ].map((stat) => (
              <div key={stat.label}>
                <dt className="text-[8.5px] uppercase tracking-[0.24em] text-label">
                  {stat.label}
                </dt>
                <dd className="mt-1.5 truncate text-[13px] text-bone">{stat.value}</dd>
              </div>
            ))}
          </dl>

          {/* Collectible */}
          <div className="mt-12 border-t border-white/[0.08] pt-8">
            <div className="mb-3 flex items-center gap-3">
              <span className="h-px w-8 bg-lav/40" />
              <span className="eyebrow">Collectible record</span>
            </div>
            <h2 className="font-display text-[clamp(1.35rem,2.2vw,1.8rem)] font-semibold tracking-[-0.02em] text-bone">
              The sleeve, <span className="font-serif italic text-lav">in your hand</span>
            </h2>
            <p className="mt-2 max-w-lg text-[12px] leading-relaxed text-tertiary">
              Spin the card for the reverse side — year, episode count, studio and status, plus the
              shortcuts you need.
            </p>
            <div className="mt-5 w-[228px] max-w-full">
              <SpinCard anime={anime} year={anime.seasonYear} studio={studio} />
            </div>
          </div>

          {/* Character gallery and poll */}
          <CharacterGallery characters={characters} />
          <CharacterPoll animeId={anime.id} animeTitle={title} characters={characters} />
        </div>

        {/* Tracker */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Link
            to={`/watch/${anime.id}`}
            className="mb-4 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-bone text-[10px] font-semibold uppercase tracking-[0.18em] text-ink transition hover:bg-white"
          >
            <Play size={12} /> Watch on ANIORA
          </Link>

          <div className="glass rounded-[5px] p-5">
            <div className="flex items-center justify-between">
              <p className="eyebrow">Your thread</p>
              <span
                className={cn(
                  'rounded-full border px-2.5 py-1 text-[8.5px] uppercase tracking-[0.18em]',
                  entry
                    ? STATUS_META[entry.status].chip
                    : 'border-white/10 bg-white/[0.06] text-tertiary',
                )}
              >
                {entry ? STATUS_META[entry.status].label : 'Untracked'}

              </span>
            </div>

            {entry ? (
              <>
                <div className="mt-5 flex items-baseline justify-between gap-2">
                  <span className="text-[8.5px] uppercase tracking-[0.24em] text-label">
                    Episode
                  </span>
                  <span className="font-display text-[1.9rem] font-semibold leading-none text-bone">
                    {entry.progress}
                    <span className="text-label"> / {entry.episodes ?? '?'}</span>
                  </span>
                </div>
                <ProgressBar className="mt-4" current={entry.progress} total={entry.episodes} />

                <div className="mt-5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => requireSignIn(() => lib.stepProgress(seed, -1))}
                    aria-label="Remove one episode"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-white/12 text-secondary transition hover:border-lav/45 hover:text-bone"
                  >
                    <Minus size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => requireSignIn(() => lib.stepProgress(seed, 1))}
                    className="flex h-10 flex-1 items-center justify-center gap-2 rounded-full border border-lav/35 bg-lav/10 text-[9.5px] font-semibold uppercase tracking-[0.18em] text-lav transition hover:bg-lav/20"
                  >
                    <Plus size={13} /> Episode{' '}
                    {Math.min(entry.progress + 1, entry.episodes ?? 9999)}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      requireSignIn(() =>
                        lib.setProgress(seed, (entry.episodes ?? entry.progress) || entry.progress),
                      )
                    }
                    aria-label="Mark all episodes watched"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-white/12 text-secondary transition hover:border-lav/45 hover:text-bone"
                  >
                    <Check size={15} />
                  </button>
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-white/[0.07] pt-4">
                  <label
                    htmlFor="detail-progress"
                    className="text-[8.5px] uppercase tracking-[0.22em] text-label"
                  >
                    Watched
                  </label>
                  <EpisodeInput
                    value={entry.progress}
                    max={entry.episodes}
                    onCommit={(value) =>
                      requireSignIn(() => lib.setProgress(seed, value))
                    }
                    label="Episodes watched"
                    className="ml-auto"
                  />
                  <span className="text-[9px] text-label">/ {entry.episodes ?? '—'}</span>
                  <button
                    type="button"
                    onClick={() => requireSignIn(() => lib.resetProgress(seed))}
                    disabled={entry.progress === 0}
                    aria-label="Reset episode progress"
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 text-label transition hover:border-lav/40 hover:text-bone disabled:opacity-50"
                  >
                    <RotateCcw size={11} />
                  </button>
                </div>

                <div className="mt-5">
                  <p className="text-[8.5px] uppercase tracking-[0.22em] text-label">
                    Shelf
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {STATUS_OPTIONS.map((option) => (
                      <button
                        key={option.key}
                        type="button"
                        onClick={() =>
                          requireSignIn(() => lib.setStatus(seed, option.key))
                        }
                        className={cn(
                          'rounded-full border px-2.5 py-1 text-[8px] uppercase tracking-[0.1em] transition',
                          entry.status === option.key
                            ? STATUS_META[option.key].chip
                            : 'border-white/10 text-label hover:text-secondary',
                        )}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-5 border-t border-white/[0.07] pt-4">
                  <div className="flex items-center justify-between">
                    <p className="text-[8.5px] uppercase tracking-[0.22em] text-label">
                      Your score
                    </p>
                    <span className="font-display text-sm text-bone">
                      {entry.rating ? `${entry.rating} / 10` : '—'}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    step={1}
                    value={entry.rating ?? 5}
                    onChange={(event) =>
                      requireSignIn(() => lib.setRating(seed, Number(event.target.value)))
                    }
                    aria-label="Rate this anime out of ten"
                    className="mt-3 h-1 w-full cursor-pointer appearance-none rounded-full bg-white/15"
                    style={{ accentColor: '#CBB9E8' }}
                  />
                  <div className="mt-3 flex items-center justify-between text-[9px] text-label">
                    <span>Updated {timeAgo(entry.updatedAt)}</span>
                    {entry.rating ? (
                      <button
                        type="button"
                        onClick={() => requireSignIn(() => lib.setRating(seed, null))}
                        className="uppercase tracking-[0.16em] transition hover:text-bone"
                      >
                        Clear score
                      </button>
                    ) : null}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => requireSignIn(() => lib.remove(anime.id))}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-full border border-white/[0.08] py-2.5 text-[8.5px] uppercase tracking-[0.2em] text-label transition hover:border-red-400/30 hover:text-red-300/80"
                >
                  <Trash size={12} /> Remove from library
                </button>
              </>
            ) : (
              <>
                <p className="mt-4 text-[12px] leading-relaxed text-tertiary">
                  Not in your library yet. Start tracking and ANIORA will keep the episode count,
                  the score and your place in it.
                </p>
                <Button
                  className="mt-5 w-full"
                  onClick={() => requireSignIn(() => lib.add(seed, 'watching'))}
                  icon={<Plus size={13} />}
                >
                  Start tracking
                </Button>
                <button
                  type="button"
                  onClick={() => requireSignIn(() => lib.setStatus(seed, 'planned'))}
                  className="mt-3 w-full rounded-full border border-white/12 py-2.5 text-[9px] uppercase tracking-[0.18em] text-tertiary transition hover:border-lav/40 hover:text-bone"
                >
                  Save for later
                </button>
              </>
            )}
          </div>

          {anime.streamingEpisodes && anime.streamingEpisodes.length > 0 && (
            <div className="mt-4 rounded-[5px] border border-white/[0.07] p-5">
              <p className="eyebrow mb-3">Latest episodes</p>
              <ul className="space-y-2">
                {anime.streamingEpisodes.slice(0, 4).map((episode) => (
                  <li key={episode.title}>
                    <a
                      href={episode.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="flex items-center justify-between gap-3 text-[11px] text-tertiary transition hover:text-bone"
                    >
                      <span className="truncate">{episode.title}</span>
                      <ArrowRight size={12} className="shrink-0 text-label" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>

      <CommentsSection
        target={{ animeId: String(anime.id) }}
        title="Series discussion"
        subtitle="Talk about the whole series here. Episode-specific threads live on the watch page."
      />

      {/* Related anime */}
      {related.length > 0 && (
        <section className="shell mt-20 border-t border-white/[0.07] pt-12">
          <div className="flex items-end justify-between">
            <div>
              <p className="eyebrow mb-3">Connected threads</p>
              <h2 className="font-display text-[clamp(1.5rem,2.6vw,2.2rem)] font-semibold tracking-[-0.02em] text-bone">
                Related <span className="font-serif italic text-lav">records</span>
              </h2>
            </div>
            <span className="hidden text-[9px] uppercase tracking-[0.22em] text-label sm:block">
              Sequels, prequels & side stories
            </span>
          </div>
          <div className="mt-7 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-6">
            {related.map((node) => (
              <AnimeCard key={node.id} anime={node} className="w-full" />
            ))}
          </div>
        </section>
      )}

      {/* Recommendations */}
      {recommended.length > 0 && (
        <section className="shell mt-20 border-t border-white/[0.07] pt-12">
          <div className="flex items-end justify-between">
            <div>
              <p className="eyebrow mb-3">If this one lands</p>
              <h2 className="font-display text-[clamp(1.5rem,2.6vw,2.2rem)] font-semibold tracking-[-0.02em] text-bone">
                Watch <span className="font-serif italic text-lav">next</span>
              </h2>
            </div>
            <Link
              to="/discover"
              className="hidden items-center gap-2 text-[9px] uppercase tracking-[0.22em] text-lav-dim transition hover:text-bone sm:flex"
            >
              The index <ArrowRight size={12} />
            </Link>
          </div>
          <div className="mt-7 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {recommended.map((node) => (
              <AnimeCard key={node.id} anime={node} className="w-full" showSave={false} />
            ))}
          </div>
        </section>
      )}

      <div className="shell mt-16">
        <Link
          to="/discover"
          className="inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.22em] text-label transition hover:text-bone"
        >
          <ArrowLeft size={13} /> Back to the index
        </Link>
      </div>

      <TrailerModal
        open={trailerOpen}
        onClose={() => setTrailerOpen(false)}
        trailerId={anime.trailer?.id ?? null}
        site={anime.trailer?.site ?? null}
        title={title}
      />
    </article>
  )
}
