import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'
import type { Anime } from '../../lib/types'
import { AnimeCard } from '../anime/AnimeCard'
import { PosterRail } from '../anime/PosterRail'
import { SectionHeading } from '../ui/SectionHeading'
import { PosterSkeleton, RailSkeleton } from '../ui/Skeletons'

interface DiscoverSectionProps {
  index: string
  eyebrow: string
  title: ReactNode
  description?: string
  items: Anime[]
  loading: boolean
  layout?: 'rail' | 'grid'
  action?: { label: string; onClick: () => void }
  eager?: boolean
  className?: string
}

const CARD_WIDTH = 'w-[162px] sm:w-[176px] lg:w-[190px] xl:w-[204px]'

export function DiscoverSection({
  index,
  eyebrow,
  title,
  description,
  items,
  loading,
  layout = 'rail',
  action,
  eager = false,
  className,
}: DiscoverSectionProps) {
  const showSkeleton = loading && items.length === 0

  return (
    <section className={cn('py-10 md:py-14', className)}>
      <div className="shell">
        <SectionHeading
          index={index}
          eyebrow={eyebrow}
          title={title}
          description={description}
          action={action}
        />
      </div>

      <div className="shell mt-8">
        {showSkeleton ? (
          layout === 'rail' ? (
            <div className="flex gap-4 overflow-hidden">
              {Array.from({ length: 6 }).map((_, i) => (
                <PosterSkeleton key={i} className="aspect-[2/3] w-[162px] shrink-0 sm:w-[176px] lg:w-[190px]" />
              ))}
            </div>
          ) : (
            <RailSkeleton count={6} />
          )
        ) : items.length === 0 ? (
          <p className="border-y border-dashed border-white/[0.08] py-10 text-center text-[11px] uppercase tracking-[0.2em] text-bone/25">
            Nothing in this shelf right now
          </p>
        ) : layout === 'rail' ? (
          <PosterRail>
            {items.slice(0, 16).map((anime, i) => (
              <div key={anime.id} className={CARD_WIDTH}>
                <AnimeCard anime={anime} className="w-full" eager={eager && i < 3} />
              </div>
            ))}
          </PosterRail>
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {items.slice(0, 12).map((anime, i) => (
              <AnimeCard key={anime.id} anime={anime} className="w-full" eager={eager && i < 4} />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
