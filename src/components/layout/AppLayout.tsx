import { useCallback, useState, type ReactNode } from 'react'
import { usePreferences } from '../../lib/preferences'
import { LibraryToast } from '../ui/LibraryToast'
import { Footer } from './Footer'
import { Navbar } from './Navbar'
import { SearchOverlay } from './SearchOverlay'

const AMBIENCE = {
  noir: {
    a: 'rgba(107,74,143,0.16)',
    b: 'rgba(59,38,84,0.14)',
  },
  plum: {
    a: 'rgba(139,95,181,0.24)',
    b: 'rgba(74,46,110,0.2)',
  },
  ember: {
    a: 'rgba(160,104,64,0.2)',
    b: 'rgba(84,52,40,0.16)',
  },
} as const

export function AppLayout({ children }: { children: ReactNode }) {
  const [searchOpen, setSearchOpen] = useState(false)
  const openSearch = useCallback(() => setSearchOpen(true), [])
  const closeSearch = useCallback(() => setSearchOpen(false), [])
  const { prefs } = usePreferences()
  const tone = AMBIENCE[prefs.theme] ?? AMBIENCE.noir

  return (
    <div className="relative min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-bone focus:px-5 focus:py-2.5 focus:text-[11px] focus:font-semibold focus:uppercase focus:tracking-[0.16em] focus:text-ink"
      >
        Skip to content
      </a>
      {/* atmospheric wash */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-0 transition-[background] duration-700"
        style={{
          background: `radial-gradient(1100px 620px at 78% -10%, ${tone.a}, transparent 62%), radial-gradient(900px 500px at 0% 40%, ${tone.b}, transparent 65%), linear-gradient(180deg, #07060A 0%, #08070C 55%, #07060A 100%)`,
        }}
      />
      <Navbar onSearch={openSearch} />
      <main id="main" className="relative z-10">
        {children}
      </main>
      <Footer />
      <LibraryToast />
      <SearchOverlay open={searchOpen} onClose={closeSearch} />
    </div>
  )
}
