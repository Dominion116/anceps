import { describe, expect, it } from 'vitest'

/** Every component's source, so a missing alt text or a bare drawing is caught before it ships. */
const sources = import.meta.glob<string>('./**/*.tsx', { query: '?raw', import: 'default', eager: true })
const components = Object.entries(sources).filter(([path]) => !path.endsWith('.test.tsx'))

describe('images and drawings', () => {
  it('has alt text on every image', () => {
    for (const [path, source] of components) {
      for (const tag of source.match(/<img\b[^>]*>/gs) ?? []) expect(tag, path).toMatch(/\balt=/)
    }
  })

  it('hides every decorative drawing from screen readers, or names it', () => {
    for (const [path, source] of components) {
      for (const tag of source.match(/<(?:svg|canvas)\b[^>]*>/gs) ?? []) {
        const hidden = /aria-hidden=("true"|\{true\})/.test(tag)
        const named = /role="img"/.test(tag) && /aria-label=/.test(tag)
        expect(hidden || named, `${path}: ${tag.slice(0, 60)}`).toBe(true)
      }
    }
  })
})

describe('error messages', () => {
  it('are announced when they appear', () => {
    for (const [path, source] of components) {
      for (const tag of source.match(/<p\b[^>]*field__problem[^>]*>/gs) ?? []) expect(tag, path).toMatch(/role="alert"/)
    }
  })
})
