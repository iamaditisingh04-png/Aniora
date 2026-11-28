import { cn } from '../../lib/cn'

export function PosterSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('relative w-full overflow-hidden rounded-[3px] bg-plum/60', className)}>
      <div className="skeleton absolute inset-0" />
      <div className="absolute inset-x-0 bottom-0 space-y-2 p-3">
        <div className="h-2 w-4/5 rounded-full bg-white/10" />
        <div className="h-2 w-2/5 rounded-full bg-white/[0.07]" />
      </div>
    </div>
  )
}

export function RailSkeleton({ count = 6, className }: { count?: number; className?: string }) {
  return (
    <div className={cn('grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6', className)}>
      {Array.from({ length: count }).map((_, i) => (
        <PosterSkeleton key={i} className="aspect-[2/3]" />
      ))}
    </div>
  )
}

export function LineSkeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton h-3 rounded-full', className)} />
}

export function BlockSkeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton rounded-sm', className)} />
}
