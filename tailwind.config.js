/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#07060A',
        void: '#0A0810',
        charcoal: '#12101A',
        plum: '#1A1124',
        'plum-deep': '#241534',
        purple: '#6B4A8F',
        grape: '#8B5FB5',
        lav: '#CBB9E8',
        'lav-dim': '#9A86BC',
        bone: '#F3EDF7',
        // Readable text hierarchy. All four pass WCAG AA on every surface
        // in the app (7.3:1 or better on ink, cards and glass panels).
        secondary: '#D3CCDD',
        tertiary: '#B6ADBF',
        label: '#A298AE',
        ember: '#E0AA84',
      },
      fontFamily: {
        display: ['Syne', 'system-ui', 'sans-serif'],
        serif: ['"Instrument Serif"', 'Georgia', 'serif'],
        sans: ['Manrope', 'system-ui', 'sans-serif'],
      },
      letterSpacing: {
        widest2: '0.34em',
      },
      boxShadow: {
        poster: '0 40px 80px -40px rgba(0,0,0,0.9)',
        halo: '0 0 90px -20px rgba(139,95,181,0.55)',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        floaty: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        grain: {
          '0%, 100%': { transform: 'translate3d(0,0,0)' },
          '50%': { transform: 'translate3d(-2%, 1%, 0)' },
        },
      },
      animation: {
        shimmer: 'shimmer 2.2s linear infinite',
        floaty: 'floaty 7s ease-in-out infinite',
        grain: 'grain 8s steps(2) infinite',
      },
    },
  },
  plugins: [],
}
