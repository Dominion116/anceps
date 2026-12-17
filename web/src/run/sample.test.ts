import { describe, expect, it } from 'vitest'
import { openEdit, readRun, splitStatus } from './state'
import { REPLAY_ACTIONS, SAMPLE_SPEC, SAMPLE_SPLITS, sampleEvents } from './sample'
import type { Action } from './sample'
import type { BuilderName, Round } from '../types'

interface Order {
  items: { price: number; quantity: number }[]
  member: boolean
  returned: number
  days: number
}

const choose: Action[] = REPLAY_ACTIONS.slice(0, 2)
const reject: Action = { type: 'decide', approved: false, note: null }
const approve: Action = { type: 'decide', approved: true, note: null }

/* These programs are our own sample text, so running them here is safe. */
function solve(round: Round, builder: BuilderName, order: Order) {
  const run = readRun(sampleEvents(REPLAY_ACTIONS))
  const code = run.builders.find((item) => item.round === round && item.name === builder)?.code
  return new Function('input', `${code}\nreturn solve(input)`)(order) as { paid_cents: number; refund_cents: number }
}

describe('sample programs give the answers the screens show', () => {
  it('order of discounts', () => {
    const order = { items: [{ price: 6000, quantity: 1 }], member: true, returned: 0, days: 5 }
    expect((['A', 'B', 'C', 'D'] as const).map((name) => solve(1, name, order).paid_cents)).toEqual([4900, 4900, 4950, 4950])
    expect((['A', 'B', 'C'] as const).map((name) => solve(2, name, order).paid_cents)).toEqual([4900, 4900, 4900])
  })

  it('day 30', () => {
    const order = { items: [{ price: 2000, quantity: 1 }], member: false, returned: 0, days: 30 }
    expect((['A', 'B', 'C', 'D'] as const).map((name) => solve(1, name, order).refund_cents)).toEqual([2000, 0, 2000, 0])
    expect((['A', 'B', 'C'] as const).map((name) => solve(2, name, order).refund_cents)).toEqual([2000, 2000, 2000])
  })

  it('returned quantity', () => {
    const order = { items: [{ price: 2000, quantity: 2 }], member: false, returned: 0, days: 5 }
    expect((['A', 'B', 'C'] as const).map((name) => solve(2, name, order).refund_cents)).toEqual([2000, 2000, 4000])
  })

  it('every program but the one set aside passes the worked example', () => {
    const order = { items: [{ price: 2000, quantity: 1 }], member: false, returned: 0, days: 5 }
    const right = { paid_cents: 2000, refund_cents: 2000 }
    for (const name of ['A', 'B', 'C', 'D'] as const) expect(solve(1, name, order)).toEqual(right)
    for (const name of ['A', 'B', 'C'] as const) expect(solve(2, name, order)).toEqual(right)
    expect(solve(2, 'D', order)).not.toEqual(right)
  })
})

describe('the run', () => {
  it('quotes the spec word for word', () => {
    for (const { quote } of SAMPLE_SPLITS) if (quote) expect(SAMPLE_SPEC).toContain(quote)
  })

  it('only ever adds events when an action is taken', () => {
    for (let count = 0; count < REPLAY_ACTIONS.length; count += 1) {
      const before = sampleEvents(REPLAY_ACTIONS.slice(0, count))
      const after = sampleEvents(REPLAY_ACTIONS.slice(0, count + 1))
      expect(after.slice(0, before.length)).toEqual(before)
      expect(after.length).toBeGreaterThan(before.length)
    }
  })

  it('finishes with two fixes held and one split still open', () => {
    const run = readRun(sampleEvents(REPLAY_ACTIONS))
    expect(run.step).toBe('done')
    expect(run.splits.map((split) => splitStatus(run, split))).toEqual(['held', 'held', 'left_open'])
    expect(run.spec).not.toBe(SAMPLE_SPEC)
  })

  it('never changes the spec without approval', () => {
    const waiting = readRun(sampleEvents(choose))
    expect(openEdit(waiting)).not.toBeNull()
    expect(waiting.spec).toBe(SAMPLE_SPEC)

    const rejected = readRun(sampleEvents([...choose, reject, reject, reject, reject]))
    expect(rejected.step).toBe('done')
    expect(rejected.spec).toBe(SAMPLE_SPEC)
    expect(rejected.round).toBe(1)
  })

  it('offers second wording after a rejection', () => {
    const run = readRun(sampleEvents([...choose, reject, approve, approve]))
    expect(run.step).toBe('done')
    expect(run.edits).toHaveLength(3)
    expect(run.splits.map((split) => splitStatus(run, split))).toEqual(['held', 'held', 'left_open'])
  })

  it('does not claim to have checked your own wording', () => {
    const own: Action = { type: 'choose', splitId: 'order', reading: null, words: 'Members pay 90% of the total.' }
    const run = readRun(sampleEvents([own, REPLAY_ACTIONS[1]!, approve, approve]))
    expect(run.spec).toContain('Members pay 90% of the total.')
    expect(splitStatus(run, SAMPLE_SPLITS[0]!)).toBe('not_checked')
  })
})
