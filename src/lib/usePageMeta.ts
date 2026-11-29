import { useEffect } from 'react'

interface PageMeta {
  title: string
  description?: string
  image?: string | null
  type?: 'website' | 'article' | 'video.other'
  noindex?: boolean
  jsonLd?: Record<string, unknown> | null
}

function setMeta(selector: string, attribute: 'name' | 'property', key: string, content: string) {
  let tag = document.head.querySelector<HTMLMetaElement>(selector)
  if (!tag) {
    tag = document.createElement('meta')
    tag.setAttribute(attribute, key)
    document.head.appendChild(tag)
  }
  tag.setAttribute('content', content)
}

function setLink(rel: string, href: string) {
  let tag = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`)
  if (!tag) {
    tag = document.createElement('link')
    tag.rel = rel
    document.head.appendChild(tag)
  }
  tag.href = href
}

const DEFAULT_DESCRIPTION =
  'ANIORA is a cinematic anime universe: discover, track and personalise the stories that stay with you.'

/**
 * Per-page titles, descriptions, Open Graph, canonical URLs and JSON-LD.
 * Everything is derived from the running origin, so no localhost URL is baked
 * into the build. Private pages can opt out of indexing.
 */
export function usePageMeta({
  title,
  description = DEFAULT_DESCRIPTION,
  image,
  type = 'website',
  noindex = false,
  jsonLd = null,
}: PageMeta) {
  useEffect(() => {
    const fullTitle = title ? `${title} — ANIORA` : 'ANIORA — Your anime universe. Your story.'
    document.title = fullTitle

    const origin = window.location.origin
    const url = `${origin}${window.location.pathname}`
    const shareImage = image || `${origin}/og.webp`

    setMeta('meta[name="description"]', 'name', 'description', description.slice(0, 300))
    setMeta('meta[name="robots"]', 'name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow')
    setMeta('meta[property="og:title"]', 'property', 'og:title', fullTitle)
    setMeta('meta[property="og:description"]', 'property', 'og:description', description.slice(0, 300))
    setMeta('meta[property="og:type"]', 'property', 'og:type', type)
    setMeta('meta[property="og:url"]', 'property', 'og:url', url)
    setMeta('meta[property="og:site_name"]', 'property', 'og:site_name', 'ANIORA')
    setMeta('meta[property="og:image"]', 'property', 'og:image', shareImage)
    setMeta('meta[property="og:image:alt"]', 'property', 'og:image:alt', title || 'ANIORA')
    setMeta('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image')
    setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', fullTitle)
    setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description.slice(0, 300))
    setMeta('meta[name="twitter:image"]', 'name', 'twitter:image', shareImage)
    setLink('canonical', url)

    const scriptId = 'aniora-page-jsonld'
    const existing = document.getElementById(scriptId)
    if (jsonLd) {
      const script = existing ?? document.createElement('script')
      script.id = scriptId
      script.setAttribute('type', 'application/ld+json')
      script.textContent = JSON.stringify(jsonLd)
      if (!existing) document.head.appendChild(script)
    } else if (existing) {
      existing.remove()
    }
  }, [title, description, image, type, noindex, jsonLd])
}

/** Keeps a private page out of search engines without changing its title. */
export function usePrivatePage() {
  useEffect(() => {
    setMeta('meta[name="robots"]', 'name', 'robots', 'noindex, nofollow')
  }, [])
}
