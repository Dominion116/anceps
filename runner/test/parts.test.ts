import { describe, expect, it } from 'vitest'
import { answerKey, canonicalJson } from '../src/compare.ts'
import { validate, validateOutput } from '../src/contract.ts'
import { shrink } from '../src/shrink.ts'
import { specNumbers, variations } from '../src/variations.ts'
import { CHECKOUT, SPEC } from './fixtures.ts'

describe('comparing answers', () => {
  it('ignores the order of keys', () => {
    expect(canonicalJson({ b: 1, a: { d: 2, c: 3 } })).toBe(canonicalJson({ a: { c: 3, d: 2 }, b: 1 }))
  })

  it('counts a crash, a timeout and a bad answer as their own answers', () => {
    const keys = [
      answerKey({ ok: false, error: 'crash' }),
      answerKey({ ok: false, error: 'timeout' }),
      answerKey({ ok: false, error: 'invalid' }),
      answerKey({ ok: true, value: { paid_cents: 0, refund_cents: 0 } }),
    ]
    expect(new Set(keys).size).toBe(4)
  })
})

describe('the contract', () => {
  const good = { items: [{ price: 2000, quantity: 1 }], member: false, returned: 0, days: 5 }

  it('accepts a good input and rejects bad ones', () => {
    expect(validate(CHECKOUT.input, good)).toBeNull()
    expect(validate(CHECKOUT.input, { ...good, returned: 1 })).toMatch(/no item 1/)
    expect(validate(CHECKOUT.input, { ...good, days: -1 })).toMatch(/below 0/)
    expect(validate(CHECKOUT.input, { ...good, extra: 1 })).toMatch(/unexpected field/)
    expect(validate(CHECKOUT.input, { ...good, member: 'yes' })).toMatch(/true or false/)
    expect(validate(CHECKOUT.input, { ...good, items: [] })).toMatch(/fewer than 1/)
  })

  it('wants whole-number answers with exactly the right fields', () => {
    expect(validateOutput(CHECKOUT, { paid_cents: 1, refund_cents: 2 })).toBeNull()
    expect(validateOutput(CHECKOUT, { paid_cents: 1.5, refund_cents: 2 })).toMatch(/whole number/)
    expect(validateOutput(CHECKOUT, { paid_cents: 1 })).toMatch(/refund_cents/)
    expect(validateOutput(CHECKOUT, { paid_cents: 1, refund_cents: 2, tip: 3 })).toMatch(/unexpected/)
  })
})

describe('shrinking', () => {
  it('removes items and lowers numbers while the test keeps passing', async () => {
    const start = {
      items: [
        { price: 8000, quantity: 3 },
        { price: 1200, quantity: 2 },
        { price: 990, quantity: 1 },
      ],
      member: true,
      returned: 0,
      days: 40,
    }
    /* The split needs a member and a total of at least 5000. */
    const total = (value: unknown) =>
      (value as typeof start).items.reduce((sum, item) => sum + item.price * item.quantity, 0)
    const stillSplits = async (candidate: unknown) => (candidate as typeof start).member && total(candidate) >= 5000
    const small = (await shrink(start, CHECKOUT.input, stillSplits)) as typeof start
    expect(small.member).toBe(true)
    expect(small.items).toHaveLength(1)
    expect(small.items[0]).toEqual({ price: 5000, quantity: 1 })
    expect(small.returned).toBe(0)
    expect(small.days).toBe(0)
    expect(validate(CHECKOUT.input, small)).toBeNull()
  })
})

describe('edge variations', () => {
  const seed = [{ items: [{ price: 2000, quantity: 1 }], member: false, returned: 0, days: 5 }]

  it('finds the numbers in the spec, with dollars turned into cents', () => {
    const numbers = specNumbers(SPEC)
    for (const n of [5000, 500, 50, 5, 10, 30]) expect(numbers).toContain(n)
  })

  it('is the same every time for the same seed, and every input fits the contract', () => {
    const run = (s: number) => variations(seed, CHECKOUT.input, specNumbers(SPEC), new Set(), 20, s)
    expect(run(7)).toEqual(run(7))
    expect(run(7)).not.toEqual(run(8))
    const out = run(7)
    expect(out).toHaveLength(20)
    expect(new Set(out.map(canonicalJson)).size).toBe(20)
    for (const item of out) expect(validate(CHECKOUT.input, item)).toBeNull()
  })

  it('tries the edges of the spec, such as day 29, 30 and 31', () => {
    const days = new Set(
      variations(seed, CHECKOUT.input, specNumbers(SPEC), new Set(), 1000, 1).map((v) => (v as { days: number }).days),
    )
    for (const day of [29, 30, 31]) expect(days).toContain(day)
  })
})

describe('checking a contract the framer wrote', () => {
  it('accepts the demo contract, with its worked example', async () => {
    const { checkContract } = await import('../src/contract.ts')
    expect(checkContract(CHECKOUT)).toBeNull()
  })

  it('names the problem in plain words', async () => {
    const { checkContract } = await import('../src/contract.ts')
    const withInput = (input: unknown) => ({ ...CHECKOUT, input })
    expect(checkContract({ ...CHECKOUT, output: { paid_cents: 'decimal' } })).toMatch(/whole cents/)
    expect(checkContract(withInput({ type: 'object', fields: { n: { type: 'index', into: 'items' } } }))).toMatch(/"into"/)
    expect(checkContract(withInput({ type: 'blob' }))).toMatch(/unknown type/)
    const badExample = { ...CHECKOUT, examples: [{ input: { items: [], member: false, returned: 0, days: 1 }, output: {} }] }
    expect(checkContract(badExample)).toMatch(/example 0/)
  })
})
