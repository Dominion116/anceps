import { DEMO_SPEC } from '../landing/spec'
import type { BuilderName, Field, NewEvent, ReadingLetter, Round, RunEvent, Split } from '../types'

/**
 * A sample run, written by hand so the screens can be used before real runs exist.
 * Nothing here came from a model. Every screen that shows it says so.
 */

export const SAMPLE_SPEC = DEMO_SPEC.map(({ text }) => text).join(' ')

export const SAMPLE_EXAMPLE =
  'A non-member buys one $20 item and returns it after 5 days. They pay $20.00 and get $20.00 back.'

export const SAMPLE_FIELDS: Field[] = [
  { name: 'items', side: 'input', type: 'List', meaning: 'What was bought: the price in cents and the quantity' },
  { name: 'member', side: 'input', type: 'Yes or no', meaning: 'Whether the customer is a member' },
  { name: 'returned', side: 'input', type: 'Number', meaning: 'Which item on the list comes back' },
  { name: 'days', side: 'input', type: 'Number', meaning: 'Days between buying and returning' },
  { name: 'paid_cents', side: 'output', type: 'Whole cents', meaning: 'What the customer pays' },
  { name: 'refund_cents', side: 'output', type: 'Whole cents', meaning: 'What the customer gets back' },
]

const MODELS: Record<BuilderName, string> = {
  A: 'gpt-oss-120b',
  B: 'gpt-oss-20b',
  C: 'qwen3.8-27b',
  D: 'gpt-oss-20b',
}

const BUILDERS: BuilderName[] = ['A', 'B', 'C', 'D']

export interface ProgramReadings {
  percentFirst: boolean
  day30: boolean
  wholeLine: boolean
  /** A plain error, so the worked example fails and the program is set aside. */
  broken?: boolean
}

const ROUND_ONE: Record<BuilderName, ProgramReadings> = {
  A: { percentFirst: true, day30: true, wholeLine: false },
  B: { percentFirst: true, day30: false, wholeLine: false },
  C: { percentFirst: false, day30: true, wholeLine: false },
  D: { percentFirst: false, day30: false, wholeLine: false },
}

export function writeProgram({ percentFirst, day30, wholeLine, broken = false }: ProgramReadings) {
  const compare = broken ? '>=' : day30 ? '<=' : '<'
  const percent = '  if (input.member) paid -= Math.round(paid * 0.1)'
  const five = '  if (full >= 5000) paid -= 500'
  return [
    'function solve(input) {',
    '  const full = input.items.reduce((sum, item) => sum + item.price * item.quantity, 0)',
    '  let paid = full',
    ...(percentFirst ? [percent, five] : [five, percent]),
    '',
    '  const item = input.items[input.returned]',
    `  const value = ${wholeLine ? 'item.price * item.quantity' : 'item.price'}`,
    `  const inTime = input.days ${compare} 30`,
    '  const refund = inTime ? Math.round((value / full) * paid) : 0',
    '  return { paid_cents: paid, refund_cents: refund }',
    '}',
  ].join('\n')
}

function listAssumptions({ percentFirst, day30, wholeLine }: ProgramReadings) {
  return [
    percentFirst ? 'The 10% comes off before the $5.' : 'The $5 comes off before the 10%.',
    day30 ? 'Day 30 is still in time.' : 'A return must come before day 30.',
    wholeLine ? 'Returning an item returns the whole line.' : 'One unit is returned.',
  ]
}

const ORDER_SPLIT: Split = {
  id: 'order',
  round: 1,
  kind: 'unclear',
  quote: DEMO_SPEC[0]!.text,
  question: 'Which discount comes off first?',
  input: 'A member buys one $60 item.',
  inputsAffected: 22,
  groups: [
    { letter: 'A', builders: ['A', 'B'], answer: 'Pays $49.00', reading: 'Take 10% off, then take the $5 off.' },
    { letter: 'B', builders: ['C', 'D'], answer: 'Pays $49.50', reading: 'Take the $5 off, then take 10% off.' },
  ],
}

const DAY_SPLIT: Split = {
  id: 'day-30',
  round: 1,
  kind: 'unclear',
  quote: DEMO_SPEC[3]!.text,
  question: 'Does a return on day 30 count?',
  input: 'A non-member buys one $20 item and returns it on day 30.',
  inputsAffected: 6,
  groups: [
    { letter: 'A', builders: ['A', 'C'], answer: 'Gets $20.00 back', reading: 'Day 30 is the last day to return it.' },
    { letter: 'B', builders: ['B', 'D'], answer: 'Gets nothing back', reading: 'Day 29 is the last day to return it.' },
  ],
}

const QUANTITY_SPLIT: Split = {
  id: 'quantity',
  round: 2,
  kind: 'silent',
  quote: null,
  question: 'If someone buys two of an item, does a return cover one or both?',
  input: 'A non-member buys two of a $20 item and returns it after 5 days.',
  inputsAffected: 4,
  groups: [
    { letter: 'A', builders: ['A', 'B'], answer: 'Gets $20.00 back', reading: 'A return covers one unit.' },
    { letter: 'B', builders: ['C'], answer: 'Gets $40.00 back', reading: 'A return covers the whole line.' },
  ],
}

export const SAMPLE_SPLITS = [ORDER_SPLIT, DAY_SPLIT, QUANTITY_SPLIT]

/** Two tries at new wording for each reading: the second is used if you reject the first. */
const WORDING: Record<string, Partial<Record<ReadingLetter, [string, string]>>> = {
  order: {
    A: [
      'Members get 10% off the full price of their order, before any other discount.',
      'Members get 10% off their order. Take this off first, before any other discount.',
    ],
    B: [
      'Members get 10% off what is left after any other discount.',
      'Members get 10% off their order. Take this off last, after any other discount.',
    ],
  },
  'day-30': {
    A: [
      'A customer who returns an item up to and including day 30 gets back what they paid for it.',
      'A customer who returns an item on day 30 or earlier gets back what they paid for it.',
    ],
    B: [
      'A customer who returns an item before day 30 gets back what they paid for it.',
      'A customer who returns an item on day 29 or earlier gets back what they paid for it.',
    ],
  },
}

/** What a person does during a run. */
export type Action =
  | { type: 'choose'; splitId: string; reading: ReadingLetter | null; words: string | null }
  | { type: 'decide'; approved: boolean; note: string | null }

/**
 * The sample run for the actions taken so far. It stops where the next action is needed.
 * Adding an action only ever adds events to the end.
 */
export function sampleEvents(actions: Action[], fields: Field[] = SAMPLE_FIELDS): RunEvent[] {
  const events: RunEvent[] = []
  let clock = 0
  let used = 0

  const add = (wait: number, event: NewEvent) => {
    clock += wait
    events.push({ ...event, number: events.length + 1, at: clock } as RunEvent)
  }

  const build = (round: Round, readings: Record<BuilderName, ProgramReadings>) => {
    add(400, { type: 'step_changed', data: { step: 'building', round } })
    for (const builder of BUILDERS) {
      add(150, { type: 'builder_started', data: { round, builder, model: MODELS[builder] } })
    }
    for (const builder of ['B', 'D', 'A', 'C'] as const) {
      const code = writeProgram(readings[builder])
      const assumptions = listAssumptions(readings[builder])
      add(900, { type: 'program_submitted', data: { round, builder, code, assumptions } })
    }
  }

  add(0, { type: 'run_created', data: { spec: SAMPLE_SPEC, examples: [SAMPLE_EXAMPLE], sdkVersion: null } })
  add(0, { type: 'contract_confirmed', data: { fields } })
  build(1, ROUND_ONE)
  add(700, { type: 'step_changed', data: { step: 'probing', round: 1 } })
  add(1200, { type: 'inputs_ready', data: { round: 1, fromProber: 12, fromCode: 48, carriedOver: 0 } })
  add(400, { type: 'step_changed', data: { step: 'executing', round: 1 } })
  add(1200, { type: 'execution_finished', data: { round: 1, programs: 4, inputs: 60, splits: 2 } })
  add(400, { type: 'step_changed', data: { step: 'reading', round: 1 } })
  add(1200, { type: 'split_found', data: { split: ORDER_SPLIT } })
  add(900, { type: 'split_found', data: { split: DAY_SPLIT } })
  add(400, { type: 'step_changed', data: { step: 'choosing', round: 1 } })

  const choices = new Map<string, ReadingLetter | null>()
  const ownWords = new Map<string, string>()
  while (choices.size < 2) {
    const action = actions[used]
    if (action?.type !== 'choose') return events
    used += 1
    choices.set(action.splitId, action.reading)
    if (action.words) ownWords.set(action.splitId, action.words)
    add(0, { type: 'choice_made', data: { splitId: action.splitId, reading: action.reading, words: action.words } })
  }

  const approved = new Set<string>()
  for (const split of [ORDER_SPLIT, DAY_SPLIT]) {
    const reading = choices.get(split.id) ?? null
    const own = ownWords.get(split.id)
    const tries = reading ? (WORDING[split.id]?.[reading] ?? []) : own ? [own] : []
    for (const [index, after] of tries.entries()) {
      const editId = `${split.id}-${index + 1}`
      add(300, { type: 'step_changed', data: { step: 'editing', round: 1 } })
      add(1400, { type: 'edit_proposed', data: { editId, splitId: split.id, before: split.quote ?? '', after } })
      add(0, { type: 'step_changed', data: { step: 'approving', round: 1 } })
      const action = actions[used]
      if (action?.type !== 'decide') return events
      used += 1
      add(0, { type: 'edit_decided', data: { editId, approved: action.approved, note: action.note } })
      if (action.approved) {
        approved.add(split.id)
        break
      }
    }
  }

  /* With no change to the spec there is nothing to check again. */
  if (approved.size === 0) {
    add(400, { type: 'step_changed', data: { step: 'done', round: 1 } })
    return events
  }

  const settle = (builder: BuilderName): ProgramReadings => {
    const before = ROUND_ONE[builder]
    const order = approved.has('order') ? choices.get('order') : null
    const day = approved.has('day-30') ? choices.get('day-30') : null
    return {
      percentFirst: order ? order === 'A' : before.percentFirst,
      day30: day ? day === 'A' : before.day30,
      wholeLine: builder === 'C',
      broken: builder === 'D',
    }
  }
  build(2, { A: settle('A'), B: settle('B'), C: settle('C'), D: settle('D') })
  add(300, {
    type: 'program_set_aside',
    data: { round: 2, builder: 'D', reason: 'It gave the wrong answer for your worked example.' },
  })
  add(700, { type: 'step_changed', data: { step: 'probing', round: 2 } })
  add(1200, { type: 'inputs_ready', data: { round: 2, fromProber: 12, fromCode: 0, carriedOver: 60 } })
  add(400, { type: 'step_changed', data: { step: 'executing', round: 2 } })
  add(1200, {
    type: 'execution_finished',
    data: { round: 2, programs: 3, inputs: 72, splits: 3 - approved.size },
  })
  for (const splitId of approved) {
    add(500, { type: 'split_checked', data: { splitId, held: choices.get(splitId) ? true : null } })
  }
  add(400, { type: 'step_changed', data: { step: 'reading', round: 2 } })
  add(1200, { type: 'split_found', data: { split: QUANTITY_SPLIT } })
  add(700, { type: 'step_changed', data: { step: 'done', round: 2 } })
  return events
}

/** The actions the sample replay shows. */
export const REPLAY_ACTIONS: Action[] = [
  { type: 'choose', splitId: 'order', reading: 'A', words: null },
  { type: 'choose', splitId: 'day-30', reading: 'A', words: null },
  { type: 'decide', approved: true, note: null },
  { type: 'decide', approved: true, note: null },
]
