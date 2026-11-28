import { usePageMeta } from './usePageMeta'

type PageTitleOptions = Omit<Parameters<typeof usePageMeta>[0], 'title'>

export function usePageTitle(title: string, options: PageTitleOptions = {}) {
  usePageMeta({ title, ...options })
}
