import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from '../ui/Icons'
import { Tilt } from '../ui/Tilt'
import { SectionHeading } from '../ui/SectionHeading'

interface GenreTile {
  name: string
  line: string
  tone: string
}

const GENRES: GenreTile[] = [
  { name: 'Action', line: 'Kinetic, unrelenting', tone: '330, 62%, 40%' },
  { name: 'Fantasy', line: 'Worlds beyond the map', tone: '266, 62%, 42%' },
  { name: 'Romance', line: 'The almost, the aching', tone: '340, 52%, 42%' },
  { name: 'Thriller', line: 'Something is coming', tone: '214, 48%, 38%' },
  { name: 'Slice of Life', line: 'Ordinary, held close', tone: '36, 40%, 40%' },
  { name: 'Sci-Fi', line: 'Tomorrow, refracted', tone: '190, 46%, 36%' },
  { name: 'Mystery', line: 'The shape of a question', tone: '248, 44%, 36%' },
  { name: 'Sports', line: 'One more point', tone: '150, 40%, 34%' },
]

export function GenreDiscovery() {
  return (
    <section className="relative py-16 md:py-24">
      <div className="shell">
        <SectionHeading
          index="14"
          eyebrow="Genre atlas"
          title={
            <>
              Wander by <span className="font-serif italic text-lav">instinct</span>
            </>
          }
          description="Eight doors into the catalogue. Each opens a live, filterable index."
          action={{ label: 'All genres', to: '/discover' }}
        />

        <div className="mt-10 grid grid-cols-2 gap-2.5 md:grid-cols-4">
          {GENRES.map((genre, index) => (
            <motion.div
              key={genre.name}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.65, delay: index * 0.04, ease: [0.22, 1, 0.36, 1] }}
            >
              <Tilt max={5} className="h-full">
                <Link
                  to={`/discover?genre=${encodeURIComponent(genre.name)}`}
                  className="group relative flex h-full min-h-[142px] flex-col justify-between overflow-hidden rounded-[4px] border border-white/[0.08] p-4 transition-colors duration-500 hover:border-lav/35 md:min-h-[168px] md:p-5"
                  style={{
                    background: `radial-gradient(135% 125% at 80% -12%, hsla(${genre.tone}, 0.62), rgba(16,13,24,0.94) 64%), #100d18`,
                  }}
                >
                  <span
                    aria-hidden
                    className="pointer-events-none absolute -right-3 -top-5 font-display text-[4.6rem] font-extrabold leading-none tracking-tighter text-white/[0.08] transition-transform duration-700 group-hover:-translate-y-1 group-hover:text-white/[0.13]"
                  >
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="relative">
                    <span className="block font-display text-[15px] font-semibold tracking-[-0.01em] text-bone md:text-[17px]">
                      {genre.name}
                    </span>
                    <span className="mt-1 block font-serif text-[11.5px] italic text-tertiary">
                      {genre.line}
                    </span>
                  </span>
                  <span className="relative flex items-center justify-between">
                    <span className="text-[8.5px] uppercase tracking-[0.22em] text-label">
                      Enter
                    </span>
                    <span className="flex h-7 w-7 items-center justify-center rounded-full border border-white/12 text-tertiary transition duration-500 group-hover:border-lav/50 group-hover:text-lav">
                      <ArrowUpRight size={12} />
                    </span>
                  </span>
                </Link>
              </Tilt>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
