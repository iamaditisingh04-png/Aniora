import { ButtonLink } from '../components/ui/Button'
import { usePageTitle } from '../lib/usePageTitle'

export default function NotFound() {
  usePageTitle('Lost in the archive')
  return (
    <div className="shell flex min-h-[80vh] flex-col items-center justify-center py-32 text-center">
      <p className="font-mono text-[10px] tracking-[0.34em] text-lav-dim">404</p>
      <h1 className="mt-5 font-display text-[clamp(1.8rem,5.4vw,4.4rem)] font-extrabold uppercase leading-[0.94] tracking-[-0.04em] text-bone">
        This page drifted
        <br />
        <span className="font-serif font-normal normal-case italic text-lav">out of orbit</span>
      </h1>
      <p className="mt-5 max-w-sm text-sm leading-relaxed text-tertiary">
        The record you were looking for is not in this archive. The rest of the universe is still
        where you left it.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <ButtonLink to="/">Return home</ButtonLink>
        <ButtonLink to="/discover" variant="outline">
          Browse the index
        </ButtonLink>
      </div>
    </div>
  )
}
