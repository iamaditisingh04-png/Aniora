import type { SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement> & { size?: number }

function Icon({ size = 18, children, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}

export const ArrowRight = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 12h16M14 6l6 6-6 6" />
  </Icon>
)

export const ArrowLeft = (p: IconProps) => (
  <Icon {...p}>
    <path d="M20 12H4M10 18l-6-6 6-6" />
  </Icon>
)

export const ArrowUpRight = (p: IconProps) => (
  <Icon {...p}>
    <path d="M7 17 17 7M8 7h9v9" />
  </Icon>
)

export const Play = (p: IconProps) => (
  <Icon {...p}>
    <path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none" />
  </Icon>
)

export const Pause = (p: IconProps) => (
  <Icon {...p}>
    <path d="M9 5v14M15 5v14" strokeWidth={2.2} />
  </Icon>
)

export const Plus = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 5v14M5 12h14" />
  </Icon>
)

export const Minus = (p: IconProps) => (
  <Icon {...p}>
    <path d="M5 12h14" />
  </Icon>
)

export const Check = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 12.5 9.5 18 20 6.5" />
  </Icon>
)

export const Search = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4.5 4.5" />
  </Icon>
)

export const Close = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Icon>
)

export const Star = (p: IconProps) => (
  <Icon {...p}>
    <path d="m12 3.5 2.6 5.6 6.1.8-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.9l6.1-.8z" />
  </Icon>
)

export const Bookmark = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6.5 4h11v16.5L12 16.8 6.5 20.5z" />
  </Icon>
)

export const BookmarkFilled = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6.5 4h11v16.5L12 16.8 6.5 20.5z" fill="currentColor" />
  </Icon>
)

export const Heart = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 20.4s-7.4-4.5-7.4-9.5a4.3 4.3 0 0 1 7.4-3c2-2.5 5.6-1.6 6.6 1 .4 1 .8 2 .8 2 0 5-7.4 9.5-7.4 9.5z" />
  </Icon>
)

export const HeartFilled = (p: IconProps) => (
  <Icon {...p}>
    <path
      d="M12 20.4s-7.4-4.5-7.4-9.5a4.3 4.3 0 0 1 7.4-3c2-2.5 5.6-1.6 6.6 1 .4 1 .8 2 .8 2 0 5-7.4 9.5-7.4 9.5z"
      fill="currentColor"
    />
  </Icon>
)

export const Gear = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="3.1" />
    <path d="M19.2 14.6a1.55 1.55 0 0 0 .3 1.72l.06.06a1.9 1.9 0 1 1-2.69 2.69l-.06-.06a1.55 1.55 0 0 0-1.72-.3 1.55 1.55 0 0 0-.94 1.42v.17a1.9 1.9 0 1 1-3.8 0v-.09a1.55 1.55 0 0 0-1-1.42 1.55 1.55 0 0 0-1.72.3l-.06.06a1.9 1.9 0 1 1-2.69-2.69l.06-.06a1.55 1.55 0 0 0 .3-1.72 1.55 1.55 0 0 0-1.42-.94H3.6a1.9 1.9 0 1 1 0-3.8h.09a1.55 1.55 0 0 0 1.42-1 1.55 1.55 0 0 0-.3-1.72l-.06-.06a1.9 1.9 0 1 1 2.69-2.69l.06.06a1.55 1.55 0 0 0 1.72.3h.06a1.55 1.55 0 0 0 .94-1.42V3.6a1.9 1.9 0 1 1 3.8 0v.09a1.55 1.55 0 0 0 .94 1.42 1.55 1.55 0 0 0 1.72-.3l.06-.06a1.9 1.9 0 1 1 2.69 2.69l-.06.06a1.55 1.55 0 0 0-.3 1.72v.06a1.55 1.55 0 0 0 1.42.94h.17a1.9 1.9 0 1 1 0 3.8h-.09a1.55 1.55 0 0 0-1.42.94z" />
  </Icon>
)

export const RotateCcw = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 9.5A8.5 8.5 0 1 1 4.6 15" />
    <path d="M4 4.5v5h5" />
  </Icon>
)

export const Menu = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 7h16M4 12h16M4 17h10" />
  </Icon>
)

export const ChevronLeft = (p: IconProps) => (
  <Icon {...p}>
    <path d="M15 5l-7 7 7 7" />
  </Icon>
)

export const ChevronRight = (p: IconProps) => (
  <Icon {...p}>
    <path d="M9 5l7 7-7 7" />
  </Icon>
)

export const ChevronDown = (p: IconProps) => (
  <Icon {...p}>
    <path d="M5 9l7 7 7-7" />
  </Icon>
)

export const Sparkle = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 3.5c.7 4.6 2.9 6.8 7.5 7.5-4.6.7-6.8 2.9-7.5 7.5-.7-4.6-2.9-6.8-7.5-7.5 4.6-.7 6.8-2.9 7.5-7.5z" />
  </Icon>
)

export const Compass = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="m15.5 8.5-2 5-5 2 2-5z" />
  </Icon>
)

export const User = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="8.5" r="3.8" />
    <path d="M4.5 20c1.4-3.6 4.1-5.4 7.5-5.4s6.1 1.8 7.5 5.4" />
  </Icon>
)

export const Logout = (p: IconProps) => (
  <Icon {...p}>
    <path d="M15 8V6.5A2.5 2.5 0 0 0 12.5 4h-6A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20h6a2.5 2.5 0 0 0 2.5-2.5V16" />
    <path d="M10 12h10M17 8.5l3.5 3.5L17 15.5" />
  </Icon>
)

export const Layers = (p: IconProps) => (
  <Icon {...p}>
    <path d="m12 3 9 5-9 5-9-5z" />
    <path d="m3 13 9 5 9-5" />
  </Icon>
)

export const Film = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3" y="4.5" width="18" height="15" rx="2" />
    <path d="M8 4.5v15M16 4.5v15M3 12h18" />
  </Icon>
)

export const Clock = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </Icon>
)

export const Trash = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13" />
  </Icon>
)

export const Sliders = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 7h9M17 7h3M4 17h4M12 17h8" />
    <circle cx="15" cy="7" r="2" />
    <circle cx="10" cy="17" r="2" />
  </Icon>
)

export const Quote = (p: IconProps) => (
  <Icon {...p} strokeWidth={1}>
    <path d="M9 6c-3 1.5-4.5 4-4.5 7.5C4.5 16.5 6 18 8 18s3-1.2 3-3-1.2-2.8-2.8-2.8c-.5 0-.9.1-1.2.2.3-1.7 1.4-3 3-4zM19 6c-3 1.5-4.5 4-4.5 7.5 0 3 1.5 4.5 3.5 4.5s3-1.2 3-3-1.2-2.8-2.8-2.8c-.5 0-.9.1-1.2.2.3-1.7 1.4-3 3-4z" />
  </Icon>
)
