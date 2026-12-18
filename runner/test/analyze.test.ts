import { describe, expect, it } from 'vitest'
import { analyze } from '../src/analyze.ts'
import { CHECKOUT, FOUR, SPEC, writeProgram } from './fixtures.ts'

const item = (price: number, quantity = 1) => ({ price, quantity })
const inputs = [
  { value: { items: [item(6000)], member: true, returned: 0, days: 5 }, source: 'prober' as const },
  { value: { items: [item(2000)], member: false, returned: 0, days: 30 }, source: 'prober' as const },
  { value: { items: [item(2000)], member: false, returned: 0, days: 5 }, source: 'prober' as const },
  { value: { items: [item(6000)], member: false, returned: 0, days: 5 }, source: 'prober' as const },
]

const base = { contract: CHECKOUT, examples: CHECKOUT.examples, spec: SPEC }

describe('the four demo programs', () => {
  it('give the two splits we expect, and shrink each to its simplest input', async () => {
    const result = await analyze({ ...base, programs: FOUR, inputs, addVariations: 30, seed: 3 })
    expect(result.broken).toEqual([])
    expect(result.working).toEqual(['A', 'B', 'C', 'D'])

    const order = result.splits.find((split) => split.signature === 'A+B | C+D')
    expect(order).toBeDefined()
    expect(['paid_cents', 'refund_cents']).toContain(order!.field)
    expect(order!.input).toEqual({ items: [item(5000)], member: true, returned: 0, days: 0 })

    const day = result.splits.find((split) => split.signature === 'A+C | B+D')
    expect(day).toBeDefined()
    expect(day!.field).toBe('refund_cents')
    expect(day!.input).toEqual({ items: [item(100)], member: false, returned: 0, days: 30 })
    expect(day!.answers.map((a) => a.programs)).toEqual([['A', 'C'], ['B', 'D']])
  })

  it('count how many inputs show each split, and add code variations', async () => {
    const result = await analyze({ ...base, programs: FOUR, inputs, addVariations: 30, seed: 3 })
    expect(result.inputs.filter((i) => i.source === 'code')).toHaveLength(30)
    expect(result.splits.every((split) => split.affected >= 1)).toBe(true)
    const sorted = [...result.splits].sort((a, b) => b.affected - a.affected)
    expect(result.splits.map((s) => s.signature)).toEqual(sorted.map((s) => s.signature))
  })

  it('set aside a program that fails the worked example', async () => {
    const programs = [...FOUR.slice(0, 3), { id: 'D', code: writeProgram({ percentFirst: false, day30: false, broken: true }) }]
    const result = await analyze({ ...base, programs, inputs })
    expect(result.broken).toEqual([{ id: 'D', reason: 'It gave the wrong answer for your worked example.' }])
    expect(result.working).toEqual(['A', 'B', 'C'])
  })

  it('count a crash as its own answer', async () => {
    const crash = { id: 'D', code: "function solve() { throw new Error('x') }" }
    const result = await analyze({
      ...base,
      programs: [...FOUR.slice(0, 3), crash],
      examples: [],
      inputs,
    })
    expect(result.working).toEqual(['A', 'B', 'C', 'D'])
    expect(result.splits.some((split) => split.blocks.some((block) => block.join() === 'D'))).toBe(true)
  })

  it('drop inputs that do not fit the contract, and say why', async () => {
    const bad = { value: { items: [item(100)], member: true, returned: 4, days: 5 }, source: 'prober' as const }
    const result = await analyze({ ...base, programs: FOUR, inputs: [...inputs, bad] })
    expect(result.inputs).toHaveLength(inputs.length)
    expect(result.rejectedInputs[0]!.reason).toMatch(/no item 4/)
  })

  it('find no split when everyone agrees', async () => {
    const same = FOUR.map((p) => ({ id: p.id, code: FOUR[0]!.code }))
    const result = await analyze({ ...base, programs: same, inputs, addVariations: 20 })
    expect(result.splits).toEqual([])
    expect(result.splitsFound).toBe(0)
  })
})
