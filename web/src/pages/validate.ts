/** The rules the New test form checks before anything is sent. Pure, so they can be tested. */

export const WORD_LIMIT = 400

export interface Problem {
  field: 'spec' | 'examples' | 'way'
  text: string
}

export function countWords(text: string): number {
  const trimmed = text.trim()
  return trimmed ? trimmed.split(/\s+/).length : 0
}

/** The first thing wrong with the spec and the examples, in the order the form shows them, or null. */
export function checkSpecForm(spec: string, examples: string[]): Problem | null {
  const words = countWords(spec)
  if (words === 0) return { field: 'spec', text: 'Paste your spec, or load the sample spec.' }
  if (words > WORD_LIMIT) {
    return { field: 'spec', text: `Shorten the spec by ${words - WORD_LIMIT} words. The limit is ${WORD_LIMIT}.` }
  }
  if (!examples.some((example) => example.trim())) {
    return { field: 'examples', text: 'Add one worked example. It is how we spot a broken program.' }
  }
  return null
}
