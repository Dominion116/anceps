import { OG_IMAGE_ALT, OG_IMAGE_PATH, SITE_NAME, SITE_URL } from './routes.ts'
import type { PageMeta } from './routes.ts'

/** One tag of the page's head. Written once here, used by the app, the build and the tests. */
export interface Tag {
  tag: 'meta' | 'link'
  /** The attribute that names the tag, such as name="description". */
  key: 'name' | 'property' | 'rel'
  id: string
  /** The attribute that holds the value. */
  value: 'content' | 'href'
  text: string
}

export function absolute(path: string): string {
  return path === '/' ? `${SITE_URL}/` : `${SITE_URL}${path}`
}

export function tagsFor(meta: PageMeta): Tag[] {
  const url = absolute(meta.canonical ?? meta.path)
  const image = `${SITE_URL}${OG_IMAGE_PATH}`
  const meta_ = (key: 'name' | 'property', id: string, text: string): Tag => ({ tag: 'meta', key, id, value: 'content', text })
  return [
    meta_('name', 'description', meta.description),
    meta_('name', 'robots', meta.index ? 'index, follow' : 'noindex, nofollow'),
    { tag: 'link', key: 'rel', id: 'canonical', value: 'href', text: url },
    meta_('property', 'og:site_name', SITE_NAME),
    meta_('property', 'og:type', 'website'),
    meta_('property', 'og:title', meta.title),
    meta_('property', 'og:description', meta.description),
    meta_('property', 'og:url', url),
    meta_('property', 'og:image', image),
    meta_('property', 'og:image:width', '1200'),
    meta_('property', 'og:image:height', '630'),
    meta_('property', 'og:image:alt', OG_IMAGE_ALT),
    meta_('name', 'twitter:card', 'summary_large_image'),
    meta_('name', 'twitter:title', meta.title),
    meta_('name', 'twitter:description', meta.description),
    meta_('name', 'twitter:image', image),
    meta_('name', 'twitter:image:alt', OG_IMAGE_ALT),
  ]
}

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export const HEAD_START = '<!--seo:start-->'
export const HEAD_END = '<!--seo:end-->'

/** The title and tags as HTML, between the two markers that index.html holds. */
export function headBlock(meta: PageMeta): string {
  const lines = [
    `<title>${escape(meta.title)}</title>`,
    ...tagsFor(meta).map(({ tag, key, id, value, text }) =>
      tag === 'meta'
        ? `<meta ${key}="${id}" ${value}="${escape(text)}" />`
        : `<link ${key}="${id}" ${value}="${escape(text)}" />`,
    ),
  ]
  return `${HEAD_START}\n    ${lines.join('\n    ')}\n    ${HEAD_END}`
}

/** A copy of the page template with this page's title and tags. */
export function withHead(template: string, meta: PageMeta): string {
  const start = template.indexOf(HEAD_START)
  const end = template.indexOf(HEAD_END)
  if (start === -1 || end === -1 || end < start) throw new Error('index.html is missing the seo markers.')
  return template.slice(0, start) + headBlock(meta) + template.slice(end + HEAD_END.length)
}

export function sitemapXml(pages: PageMeta[], today: string): string {
  const urls = pages
    .filter((page) => page.index && page.canonical === undefined)
    .map((page) => `  <url>\n    <loc>${escape(absolute(page.path))}</loc>\n    <lastmod>${today}</lastmod>\n  </url>`)
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
}
