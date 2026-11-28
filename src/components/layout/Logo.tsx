import { Link } from 'react-router-dom'
import { cn } from '../../lib/cn'

export function Logo({ className, to = '/' }: { className?: string; to?: string }) {
  return (
    <Link
      to={to}
      aria-label="ANIORA home"
      className={cn('group inline-flex items-baseline gap-2.5', className)}
    >
      <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden className="translate-y-[1px]">
        <path
          d="M12 1.6c.8 5.6 3.6 8.4 9.2 9.2-5.6.8-8.4 3.6-9.2 9.2-.8-5.6-3.6-8.4-9.2-9.2C8.4 10 11.2 7.2 12 1.6z"
          fill="currentColor"
          className="text-lav/90 transition-transform duration-700 group-hover:rotate-90"
          style={{ transformOrigin: 'center' }}
        />
      </svg>
      <span className="font-display text-[15px] font-bold uppercase tracking-[0.42em] text-bone">
        Aniora
      </span>
    </Link>
  )
}
