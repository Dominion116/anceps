import { describe, expect, it } from 'vitest'
import { LATE_FEES_EXAMPLE, LATE_FEES_SPEC } from '../run/specs'
import { WORD_LIMIT, checkSpecForm, countWords } from './validate'

describe('the New test form checks', () => {
  const words = (n: number) => Array.from({ length: n }, (_, i) => `w${i}`).join(' ')

  it('count words however they are spaced', () => {
    expect(countWords('')).toBe(0)
    expect(countWords('   ')).toBe(0)
    expect(countWords(' one  two\nthree\t')).toBe(3)
  })

  it('say what is wrong, one thing at a time, in the order the form shows', () => {
    expect(checkSpecForm('', [''])).toEqual({ field: 'spec', text: 'Paste your spec, or load the sample spec.' })
    expect(checkSpecForm(words(WORD_LIMIT + 7), ['An example.'])).toEqual({
      field: 'spec',
      text: `Shorten the spec by 7 words. The limit is ${WORD_LIMIT}.`,
    })
    expect(checkSpecForm('A spec.', ['', '  '])?.field).toBe('examples')
  })

  it('accept a spec at the limit with one example, even if others are empty', () => {
    expect(checkSpecForm(words(WORD_LIMIT), ['', 'A worked example.'])).toBeNull()
  })

  it('accept the late-fees spec that the page loads, with its example', () => {
    expect(checkSpecForm(LATE_FEES_SPEC, [LATE_FEES_EXAMPLE])).toBeNull()
    expect(countWords(LATE_FEES_SPEC)).toBeLessThan(WORD_LIMIT)
  })
})
