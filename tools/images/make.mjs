/**
 * Makes the favicon set and the share image from SVG, using the same typefaces as the site.
 *
 *   cd tools/images && npm install && node make.mjs
 *
 * It writes into ../../web/public. The results are committed, so the site build needs none of this.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Resvg } from '@resvg/resvg-js'

const here = dirname(fileURLToPath(import.meta.url))
const out = join(here, '..', '..', 'web', 'public')
const fonts = join(here, '.fonts')
mkdirSync(fonts, { recursive: true })

const FONTS = {
  'SourceSerif4.ttf': 'https://raw.githubusercontent.com/google/fonts/main/ofl/sourceserif4/SourceSerif4%5Bopsz%2Cwght%5D.ttf',
  'Inter.ttf': 'https://raw.githubusercontent.com/google/fonts/main/ofl/inter/Inter%5Bopsz%2Cwght%5D.ttf',
}
for (const [name, url] of Object.entries(FONTS)) {
  if (existsSync(join(fonts, name))) continue
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Could not download ${name}: ${response.status}`)
  writeFileSync(join(fonts, name), Buffer.from(await response.arrayBuffer()))
}

const render = (svg, width) =>
  new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    font: { fontFiles: Object.keys(FONTS).map((name) => join(fonts, name)), loadSystemFonts: false, defaultFontFamily: 'Inter' },
  })
    .render()
    .asPng()

const COLORS = { ink: '#111111', canvas: '#ffffff', primary: '#0070e0', a: '#005fc2', b: '#c2410c', line: '#d4d4d8', subtle: '#6b6b6b', body: '#333333' }
const ART = ['#0050c8', '#0070e0', '#3a8ff0', '#6fabf6', '#a3cbfa', '#d3e6fd']

/** The mark: a white serif A on black, with one small blue square, like a pixel of the blue panels. */
const icon = (inset = 0) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" fill="${COLORS.ink}"/>
  <text x="16" y="${23.5 - inset * 0.5}" text-anchor="middle" font-family="Source Serif 4" font-size="${24 - inset}" fill="#ffffff">A</text>
  <rect x="24" y="24" width="4" height="4" fill="${COLORS.primary}"/>
</svg>`

function ico(images) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)
  let offset = 6 + images.length * 16
  const entries = images.map(({ size, png }) => {
    const entry = Buffer.alloc(16)
    entry.writeUInt8(size === 256 ? 0 : size, 0)
    entry.writeUInt8(size === 256 ? 0 : size, 1)
    entry.writeUInt16LE(1, 4)
    entry.writeUInt16LE(32, 6)
    entry.writeUInt32LE(png.length, 8)
    entry.writeUInt32LE(offset, 12)
    offset += png.length
    return entry
  })
  return Buffer.concat([header, ...entries, ...images.map(({ png }) => png)])
}

/* Icons */
writeFileSync(join(out, 'icon-192.png'), render(icon(), 192))
writeFileSync(join(out, 'icon-512.png'), render(icon(3), 512))
writeFileSync(join(out, 'apple-touch-icon.png'), render(icon(), 180))
writeFileSync(join(out, 'favicon.svg'), icon() + '\n')
writeFileSync(
  join(out, 'favicon.ico'),
  ico([16, 32, 48].map((size) => ({ size, png: render(icon(), size) }))),
)

/* The share image, 1200 by 630 */
function mulberry(seed) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const random = mulberry(7)
const PX = { x: 760, y: 96, w: 344, h: 438, cell: 18 }
let pixels = ''
for (let row = 0; row < PX.h / PX.cell; row++) {
  for (let column = 0; column < PX.w / PX.cell; column++) {
    const chance = random()
    if (chance < 0.42) continue
    const fill = ART[Math.floor(random() * ART.length)]
    pixels += `<rect x="${PX.x + column * PX.cell}" y="${PX.y + row * PX.cell}" width="${PX.cell}" height="${PX.cell}" fill="${fill}" opacity="${(0.35 + random() * 0.65).toFixed(2)}"/>`
  }
}

const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${COLORS.canvas}"/>
  <rect x="40.5" y="40.5" width="1119" height="549" fill="none" stroke="${COLORS.line}" stroke-dasharray="6 6"/>
  ${[[40, 40], [1160, 40], [40, 590], [1160, 590]].map(([x, y]) => `<rect x="${x - 5}" y="${y - 5}" width="10" height="10" fill="#fff" stroke="#a1a1aa"/>`).join('')}

  <text x="96" y="132" font-family="Inter" font-size="22" font-weight="500" letter-spacing="3" fill="${COLORS.subtle}">SPEC TESTING</text>
  <text x="92" y="270" font-family="Source Serif 4" font-size="150" font-weight="300" letter-spacing="-5" fill="${COLORS.ink}">Anceps</text>
  <text x="96" y="352" font-family="Source Serif 4" font-size="50" fill="${COLORS.ink}">Find out how many ways</text>
  <text x="96" y="414" font-family="Source Serif 4" font-size="50" fill="${COLORS.ink}">your spec can be read.</text>
  <text x="96" y="486" font-family="Inter" font-size="25" fill="${COLORS.body}">Four AI agents build from one spec, alone.</text>
  <text x="96" y="522" font-family="Inter" font-size="25" fill="${COLORS.body}">Where they disagree, we find the sentence.</text>
  <text x="96" y="566" font-family="Inter" font-size="21" font-weight="500" fill="${COLORS.primary}">ancepss.vercel.app</text>

  <rect x="${PX.x}" y="${PX.y}" width="${PX.w}" height="${PX.h}" fill="${COLORS.primary}"/>
  ${pixels}
  <rect x="800" y="150" width="264" height="330" fill="#ffffff"/>
  <text x="824" y="196" font-family="Inter" font-size="16" font-weight="500" letter-spacing="1.5" fill="${COLORS.subtle}">ONE SENTENCE</text>
  <rect x="824" y="214" width="216" height="10" fill="#e4e4e7"/>
  <rect x="824" y="236" width="170" height="10" fill="#e4e4e7"/>
  <rect x="824" y="262" width="216" height="16" fill="#fde7c8"/>
  <rect x="824" y="294" width="120" height="10" fill="#e4e4e7"/>
  <rect x="824" y="344" width="216" height="52" fill="#e6f0ff" stroke="${COLORS.a}" stroke-width="2"/>
  <rect x="836" y="356" width="28" height="28" fill="${COLORS.a}"/>
  <text x="850" y="377" text-anchor="middle" font-family="Inter" font-size="19" font-weight="700" fill="#fff">A</text>
  <text x="878" y="377" font-family="Inter" font-size="19" font-weight="500" fill="${COLORS.ink}">Reading A</text>
  <rect x="824" y="410" width="216" height="52" fill="#fff1ea" stroke="${COLORS.b}" stroke-width="2" stroke-dasharray="6 4"/>
  <rect x="836" y="422" width="28" height="28" fill="${COLORS.b}"/>
  <text x="850" y="443" text-anchor="middle" font-family="Inter" font-size="19" font-weight="700" fill="#fff">B</text>
  <text x="878" y="443" font-family="Inter" font-size="19" font-weight="500" fill="${COLORS.ink}">Reading B</text>
</svg>`
writeFileSync(join(here, 'og.svg'), og)
writeFileSync(join(out, 'og.png'), render(og, 1200))

console.log('Wrote icon-192.png, icon-512.png, apple-touch-icon.png, favicon.svg, favicon.ico and og.png to web/public.')
