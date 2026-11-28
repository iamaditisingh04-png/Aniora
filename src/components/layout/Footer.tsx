import { Link } from 'react-router-dom'
import { ArrowUpRight } from '../ui/Icons'
import { Logo } from './Logo'

const COLUMNS = [
  {
    title: 'Explore',
    links: [
      { label: 'Home', to: '/' },
      { label: 'Discover', to: '/discover' },
      { label: 'This season', to: '/discover?sort=TRENDING_DESC' },
      { label: 'Top rated', to: '/discover?sort=SCORE_DESC' },
    ],
  },
  {
    title: 'Your universe',
    links: [
      { label: 'My library', to: '/library' },
      { label: 'Continue watching', to: '/library?tab=watching' },
      { label: 'MoodMatch', to: '/mood' },
      { label: 'Profile & stats', to: '/profile' },
      { label: 'Statistics', to: '/stats' },
      { label: 'Settings', to: '/settings' },
    ],
  },
  {
    title: 'Studio',
    links: [
      { label: 'Admin Studio', to: '/admin' },
      { label: 'Media centre', to: '/admin/media' },
      { label: 'Catalogue', to: '/admin/anime' },
    ],
  },
]

export function Footer() {
  return (
    <footer className="relative mt-24 overflow-hidden border-t border-white/[0.08] bg-void">
      <div className="pointer-events-none absolute -left-40 top-0 h-[420px] w-[420px] rounded-full bg-purple/15 blur-[130px]" />
      <div className="shell relative pt-16">
        <div className="grid gap-14 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <Logo className="mb-6" />
            <p className="max-w-sm font-serif text-2xl italic leading-snug text-bone/70">
              Your anime universe. Your story.
            </p>
            <p className="mt-4 max-w-sm text-xs leading-relaxed text-bone/35">
              ANIORA is a personal lens on the medium — a quiet place to find the next story that
              rearranges you, and to remember the ones that already did.
            </p>
            <a
              href="https://anilist.co"
              target="_blank"
              rel="noreferrer noopener"
              className="mt-8 inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.22em] text-lav-dim transition hover:text-bone"
            >
              Catalogue data via AniList <ArrowUpRight size={13} />
            </a>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {COLUMNS.map((column) => (
              <div key={column.title}>
                <p className="eyebrow mb-4">{column.title}</p>
                <ul className="space-y-2.5">
                  {column.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        to={link.to}
                        className="text-[12.5px] text-bone/50 transition-colors hover:text-bone"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-16 select-none overflow-hidden">
          <p className="whitespace-nowrap bg-gradient-to-b from-bone/[0.13] to-bone/[0.01] bg-clip-text font-display text-[clamp(3.2rem,15vw,13rem)] font-bold uppercase leading-[0.8] tracking-[-0.045em] text-transparent">
            Aniora
          </p>
        </div>

        <div className="mt-8 flex flex-col gap-4 border-t border-white/[0.07] py-6 text-[10px] uppercase tracking-[0.2em] text-bone/30 sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} Aniora — a fan-made universe</span>
          <div className="flex items-center gap-5">
            <span>Cinematic discovery</span>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="transition hover:text-bone"
            >
              Back to top ↑
            </button>
          </div>
        </div>
      </div>
    </footer>
  )
}
