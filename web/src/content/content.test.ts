import { describe, expect, it } from 'vitest'
import indexHtml from '../../index.html?raw'
import appSource from '../App.tsx?raw'
import mainSource from '../main.tsx?raw'
import sampleSource from '../run/useSampleRun.ts?raw'
import noticeSource from '../components/storageNotice.ts?raw'
import { NOTICE_KEY, noticeSeen, rememberNotice } from '../components/storageNotice'
import { DOCS, DOCS_NAV, findDoc, neighbours } from '../docs'
import { LEGAL_UPDATED, PRIVACY, TERMS } from '../legal/documents'
import { outline, plainText, type Article, type Block } from './blocks'

const ALL: Article[] = [...DOCS, PRIVACY, TERMS]

/** Every text a reader can see, so links and words can be checked in one place. */
function texts(article: Article): string[] {
  return [article.title, article.summary, ...article.blocks.map(plainText)]
}

function links(block: Block): string[] {
  const found: string[] = []
  const take = (text: string) => {
    for (const match of text.matchAll(/\]\(([^)\s]+)\)/g)) found.push(match[1]!)
  }
  switch (block.type) {
    case 'p':
      take(block.text)
      break
    case 'ul':
    case 'ol':
      block.items.forEach(take)
      break
    case 'note':
      take(block.text)
      break
    case 'table':
      block.rows.flat().forEach(take)
      break
  }
  return found
}

describe('the docs', () => {
  it('have unique addresses, titles and headings that are easy to link to', () => {
    expect(new Set(DOCS.map((a) => a.slug)).size).toBe(DOCS.length)
    expect(new Set(DOCS.map((a) => a.title)).size).toBe(DOCS.length)
    for (const article of ALL) {
      const ids = outline(article.blocks).map((item) => item.id)
      expect(ids.length, article.slug).toBeGreaterThan(0)
      expect(new Set(ids).size, `${article.slug}: duplicate heading id`).toBe(ids.length)
      for (const id of ids) expect(id, article.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    }
  })

  it('are detailed enough to be worth a docs section', () => {
    const words = DOCS.reduce((sum, a) => sum + texts(a).join(' ').split(/\s+/).length, 0)
    expect(DOCS.length).toBeGreaterThanOrEqual(10)
    expect(words).toBeGreaterThan(5000)
    for (const article of DOCS) expect(article.summary.length, article.slug).toBeGreaterThan(30)
  })

  it('list every page once in the left column, in reading order', () => {
    expect(DOCS_NAV.flatMap((g) => g.items.map((i) => i.to))).toEqual(DOCS.map((a) => `/docs/${a.slug}`))
    expect(neighbours(DOCS[0]!.slug).previous).toBeUndefined()
    expect(neighbours(DOCS.at(-1)!.slug).next).toBeUndefined()
    for (const [index, article] of DOCS.entries()) {
      const { previous, next } = neighbours(article.slug)
      expect(previous?.to).toBe(DOCS[index - 1] ? `/docs/${DOCS[index - 1]!.slug}` : undefined)
      expect(next?.to).toBe(DOCS[index + 1] ? `/docs/${DOCS[index + 1]!.slug}` : undefined)
    }
    expect(findDoc('nope')).toBeUndefined()
  })

  it('only link to pages and headings that exist', () => {
    const pages = new Set(['/new', '/replay', '/privacy', '/terms', '/docs'])
    for (const article of ALL) {
      for (const block of article.blocks) {
        for (const target of links(block)) {
          if (target.startsWith('https://')) continue
          const [path, hash] = target.split('#')
          if (!path) {
            expect(outline(article.blocks).map((i) => i.id), `${article.slug}: ${target}`).toContain(hash)
            continue
          }
          const doc = path.startsWith('/docs/') ? findDoc(path.slice('/docs/'.length)) : undefined
          expect(doc !== undefined || pages.has(path), `${article.slug}: ${target}`).toBe(true)
          if (doc && hash) expect(outline(doc.blocks).map((i) => i.id), `${article.slug}: ${target}`).toContain(hash)
        }
      }
    }
  })

  it('have tables whose rows fit their heads, and code that is not empty', () => {
    for (const article of ALL) {
      for (const block of article.blocks) {
        if (block.type === 'table') {
          expect(block.caption.length).toBeGreaterThan(0)
          for (const row of block.rows) expect(row.length, `${article.slug}: ${block.caption}`).toBe(block.head.length)
        }
        if (block.type === 'code') expect(block.text.trim().length).toBeGreaterThan(0)
      }
    }
  })

  it('do not use a word we agreed to avoid, or claim more than the app does', () => {
    for (const article of ALL) {
      const all = texts(article).join('\n')
      expect(all, article.slug).not.toMatch(/\bphase\b/i)
      expect(all, article.slug).not.toMatch(/sk-ant-|gsk_|org_[A-Za-z0-9]/)
    }
  })
})

describe('the privacy page and the storage notice', () => {
  it('name exactly what the site keeps in the browser', () => {
    const text = texts(PRIVACY).join('\n')
    expect(text).toContain('anceps-sample-run')
    expect(text).toContain(NOTICE_KEY)
    expect(sampleSource).toContain("'anceps-sample-run'")
    for (const source of [mainSource, appSource, sampleSource, noticeSource]) expect(source).not.toMatch(/document\.cookie/)
    expect(indexHtml).not.toMatch(/googletagmanager|google-analytics|plausible|segment|hotjar/i)
  })

  it('and both legal pages carry the same date', () => {
    expect(PRIVACY.meta).toContain(LEGAL_UPDATED)
    expect(TERMS.meta).toContain(LEGAL_UPDATED)
  })

  it('remembers that the notice was seen, and copes with blocked storage', () => {
    const memory = new Map<string, string>()
    const storage = { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v) }
    expect(noticeSeen(storage)).toBe(false)
    rememberNotice(storage)
    expect(noticeSeen(storage)).toBe(true)
    const blocked = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    }
    expect(noticeSeen(blocked)).toBe(false)
    expect(() => rememberNotice(blocked)).not.toThrow()
    expect(noticeSeen(undefined)).toBe(false)
  })
})
