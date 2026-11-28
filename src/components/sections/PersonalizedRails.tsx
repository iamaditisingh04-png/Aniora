import type { ReactNode } from 'react'
import type { Recommendation } from '../../lib/recommend'
import { AnimeCard } from '../anime/AnimeCard'
import { PosterRail } from '../anime/PosterRail'
import { Stagger, StaggerItem } from '../ui/Reveal'
import { SectionHeading } from '../ui/SectionHeading'

const CARD_WIDTH = 'w-[168px] sm:w-[182px] lg:w-[196px]'

interface RecommendationSectionProps {
  index: string
  eyebrow: string
  title: ReactNode
  description: string
  items: Recommendation[]
  action?: { label: string; to: string }
  layout?: 'rail' | 'grid'
  showReason?: boolean
}

/**
 * Shared shell for the personalized rows. Every card comes from the scoring
 * engine, so the same title can surface with a different reason per section.
 */
export function RecommendationSection({
  index,
  eyebrow,
  title,
  description,
  items,
  action,
  layout = 'rail',
  showReason = false,
}: RecommendationSectionProps) {
  if (!items.length) return null

  return (
    <section className="relative py-14 md:py-20">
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
        {layout === 'grid' ? (
          <Stagger className="grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 lg:grid-cols-5">
            {items.slice(0, 10).map((rec) => (
              <StaggerItem key={rec.anime.id}>
                <AnimeCard anime={rec.anime} className="w-full" />
                {showReason && (
                  <p className="mt-1.5 line-clamp-2 text-[8.5px] leading-relaxed text-bone/30">
                    {rec.reasons[0]}
                  </p>
                )}
              </StaggerItem>
            ))}
          </Stagger>
        ) : (
          <PosterRail>
            <Stagger className="flex gap-[clamp(0.9rem,1.6vw,1.75rem)]" stagger={0.05}>
              {items.slice(0, 12).map((rec) => (
                <StaggerItem key={rec.anime.id} className={CARD_WIDTH}>
                  <AnimeCard anime={rec.anime} className="w-full" />
                  {showReason && (
                    <p className="mt-1.5 line-clamp-2 text-[8.5px] leading-relaxed text-bone/30">
                      {rec.reasons[0]}
                    </p>
                  )}
                </StaggerItem>
              ))}
            </Stagger>
          </PosterRail>
        )}
      </div>
    </section>
  )
}
