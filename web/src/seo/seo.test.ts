import { describe, expect, it } from 'vitest'
import indexHtml from '../../index.html?raw'
import manifestText from '../../public/site.webmanifest?raw'
import robotsText from '../../public/robots.txt?raw'
import vercelText from '../../vercel.json?raw'
import appSource from '../App.tsx?raw'
import { DOCS } from '../docs'
import { HEAD_END, HEAD_START, headBlock, sitemapXml, tagsFor, withHead } from './render'
import { BUILT_PAGES, HOME, NOT_FOUND, OG_IMAGE_PATH, PAGES, SITE_URL, metaFor } from './routes'

const indexed = PAGES.filter((page) => page.index)
const assets = Object.keys(import.meta.glob('../../public/*')).map((path) => path.split('/').at(-1))

describe('a title and a description on every page', () => {
  it('give each page its own title, short enough to show in full', () => {
    const titles = PAGES.map((page) => page.title)
    expect(new Set(titles).size).toBe(titles.length)
    for (const page of BUILT_PAGES) {
      expect(page.title.length, page.path).toBeGreaterThan(10)
      expect(page.title.length, page.path).toBeLessThanOrEqual(60)
    }
  })

  it('give each page its own description, of a length search engines show', () => {
    const descriptions = PAGES.map((page) => page.description)
    expect(new Set(descriptions).size).toBe(descriptions.length)
    for (const page of indexed) {
      expect(page.description.length, page.path).toBeGreaterThanOrEqual(70)
      expect(page.description.length, page.path).toBeLessThanOrEqual(160)
    }
    for (const page of BUILT_PAGES) expect(page.description.length, page.path).toBeGreaterThanOrEqual(40)
  })

  it('cover every docs page, and nothing else', () => {
    const covered = PAGES.filter((page) => page.path.startsWith('/docs/')).map((page) => page.path)
    expect(covered.sort()).toEqual(DOCS.map((article) => `/docs/${article.slug}`).sort())
  })

  it('cover every fixed page the app can show', () => {
    const paths = [...appSource.matchAll(/path="([^"*:]*)"/g)].map((match) => match[1]!)
    for (const path of paths) {
      if (path === '/run/sample' || path.startsWith('/run')) continue
      expect(PAGES.some((page) => page.path === path), `no meta for ${path}`).toBe(true)
    }
    expect(appSource).toContain('<Seo />')
  })
})

describe('finding the meta for an address', () => {
  it('finds a page with or without a slash at the end', () => {
    expect(metaFor('/new')).toBe(metaFor('/new/'))
    expect(metaFor('/')).toBe(HOME)
    expect(metaFor('/docs/faq').title).toContain('Questions')
  })

  it('keeps private runs and reports out of search engines', () => {
    expect(metaFor('/run/abc123').index).toBe(false)
    expect(metaFor('/run/sample').index).toBe(false)
    expect(metaFor('/run/abc123/report').index).toBe(false)
  })

  it('gives anything that is not a page the "not found" meta', () => {
    for (const path of ['/nope', '/docs/nope', '/run', '/new/extra']) expect(metaFor(path), path).toBe(NOT_FOUND)
    expect(NOT_FOUND.index).toBe(false)
  })
})

describe('the tags in the head', () => {
  const find = (page = HOME, id: string) => tagsFor(page).find((tag) => tag.id === id)

  it('hold the description, an address people can reach, and the share image with its alt text', () => {
    expect(find(HOME, 'description')?.text).toBe(HOME.description)
    expect(find(HOME, 'canonical')?.text).toBe(`${SITE_URL}/`)
    expect(find(HOME, 'og:image')?.text).toBe(`${SITE_URL}${OG_IMAGE_PATH}`)
    expect(find(HOME, 'og:image:alt')?.text.length).toBeGreaterThan(20)
    expect(find(HOME, 'twitter:card')?.text).toBe('summary_large_image')
    expect(find(HOME, 'og:url')?.text).toMatch(/^https:\/\//)
  })

  it('tell search engines when a page is private or missing', () => {
    expect(find(HOME, 'robots')?.text).toBe('index, follow')
    expect(find(metaFor('/run/x'), 'robots')?.text).toBe('noindex, nofollow')
    expect(find(NOT_FOUND, 'robots')?.text).toBe('noindex, nofollow')
  })

  it('point /docs at the overview as its canonical address', () => {
    expect(find(metaFor('/docs'), 'canonical')?.text).toBe(`${SITE_URL}/docs/overview`)
  })

  it('are escaped, and replace only what sits between the markers', () => {
    const odd = { ...HOME, title: 'A & B "quoted" <tag>', description: 'It says "hello" & <goodbye>, which is long enough.' }
    const block = headBlock(odd)
    expect(block).toContain('A &amp; B &quot;quoted&quot; &lt;tag&gt;')
    expect(block).not.toContain('<tag>')
    const page = withHead(`<head><meta charset="utf-8" />\n${HEAD_START}\nold\n${HEAD_END}<link rel="x" /></head>`, odd)
    expect(page).toContain('<meta charset="utf-8" />')
    expect(page).toContain('<link rel="x" /></head>')
    expect(page).not.toContain('old')
    expect(() => withHead('<head></head>', odd)).toThrow(/markers/)
  })

  it('are already in index.html for the home page, exactly as the build would write them', () => {
    expect(indexHtml.replace(/\r\n/g, '\n')).toBe(withHead(indexHtml.replace(/\r\n/g, '\n'), HOME))
  })
})

describe('the sitemap and robots.txt', () => {
  const xml = sitemapXml(PAGES, '2026-12-18')

  it('list every page that should be found, once, and nothing private', () => {
    const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]!)
    expect(new Set(urls).size).toBe(urls.length)
    for (const url of urls) expect(url).toMatch(new RegExp(`^${SITE_URL}`))
    expect(urls).toContain(`${SITE_URL}/`)
    expect(urls).toContain(`${SITE_URL}/privacy`)
    expect(urls).toContain(`${SITE_URL}/docs/overview`)
    expect(urls).not.toContain(`${SITE_URL}/docs`) // it is a redirect to the overview
    expect(xml).not.toContain('/run')
    expect(xml).not.toContain('/404')
    expect(xml).toContain('<lastmod>2026-12-18</lastmod>')
  })

  it('are told about in robots.txt, which keeps crawlers out of runs', () => {
    expect(robotsText).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`)
    expect(robotsText).toMatch(/Disallow: \/run\//)
    expect(robotsText).toMatch(/Allow: \//)
  })
})

describe('the icons and the share image', () => {
  it('are all in the public folder', () => {
    for (const file of ['favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'og.png', 'robots.txt', 'site.webmanifest']) {
      expect(assets, file).toContain(file)
    }
  })

  it('are linked from index.html', () => {
    for (const link of ['/favicon.ico', '/favicon.svg', '/apple-touch-icon.png', '/site.webmanifest']) expect(indexHtml).toContain(`href="${link}"`)
    expect(indexHtml).toContain('width=device-width')
  })

  it('give the web manifest a name and an icon at each size', () => {
    const manifest = JSON.parse(manifestText) as { name: string; icons: { sizes: string; src: string }[] }
    expect(manifest.name).toBe('Anceps')
    expect(manifest.icons.map((icon) => icon.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']))
  })
})

describe('what the host does with an address', () => {
  it('sends only the private run addresses to the app, so anything else that is missing is a real 404', () => {
    const config = JSON.parse(vercelText) as { rewrites: { source: string }[] }
    expect(config.rewrites.map((rewrite) => rewrite.source).sort()).toEqual(['/run/:id', '/run/:id/report'])
  })

  it('tells search engines, in a header, not to list a private run', () => {
    const config = JSON.parse(vercelText) as { headers: { source: string; headers: { key: string; value: string }[] }[] }
    const runs = config.headers.find((entry) => entry.source === '/run/(.*)')
    expect(runs?.headers).toContainEqual({ key: 'X-Robots-Tag', value: 'noindex, nofollow' })
  })
})
