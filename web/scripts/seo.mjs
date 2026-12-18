/**
 * Runs after `vite build`. Writes one HTML file for every page of the site, each with its own title,
 * description and share tags, a 404.html for pages that do not exist, and the sitemap. The app still
 * runs on top and keeps the tags right as people move around.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { withHead, sitemapXml } from '../src/seo/render.ts'
import { BUILT_PAGES, NOT_FOUND, PAGES } from '../src/seo/routes.ts'

const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist')
const template = readFileSync(join(dist, 'index.html'), 'utf8')

const files = []
for (const page of BUILT_PAGES) {
  const target =
    page === NOT_FOUND ? join(dist, '404.html') : page.path === '/' ? join(dist, 'index.html') : join(dist, page.path, 'index.html')
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, withHead(template, page))
  files.push([target, page])
}

writeFileSync(join(dist, 'sitemap.xml'), sitemapXml(PAGES, new Date().toISOString().slice(0, 10)))

/* A page that is missing, or has the wrong title, would be a broken site. Stop the build instead. */
for (const [target, page] of files) {
  if (!existsSync(target) || !readFileSync(target, 'utf8').includes(`<title>${page.title.replace(/&/g, '&amp;')}</title>`)) {
    throw new Error(`The built page for ${page.path} is missing or has the wrong title.`)
  }
}
for (const needed of ['sitemap.xml', 'robots.txt', 'og.png', 'favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'site.webmanifest']) {
  if (!existsSync(join(dist, needed))) throw new Error(`dist/${needed} is missing.`)
}
console.log(`Wrote ${files.length} pages, the sitemap and 404.html.`)
