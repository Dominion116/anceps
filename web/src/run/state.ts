import type { BuilderName, Field, NewEvent, ReadingLetter, Round, RunEvent, Split, Step } from '../types'

export interface Builder {
  round: Round
  name: BuilderName
  model: string
  status: 'building' | 'ready' | 'set_aside'
  code: string | null
  assumptions: string[]
  reason: string | null
}

export interface Choice {
  reading: ReadingLetter | null
  words: string | null
}

export interface Edit {
  id: string
  splitId: string
  before: string
  after: string
  decision: 'open' | 'approved' | 'rejected'
}

export interface RoundResult {
  programs: number
  inputs: number
  splits: number
}

export interface RunState {
  step: Step
  round: Round
  originalSpec: string
  spec: string
  examples: string[]
  sdkVersion: string | null
  fields: Field[]
  builders: Builder[]
  results: Partial<Record<Round, RoundResult>>
  splits: Split[]
  choices: Record<string, Choice>
  edits: Edit[]
  checks: Record<string, boolean | null>
  usage: { role: string; model: string; requests: number | null; tokens: number | null }[]
  wait: { reason: 'limit' | 'queue' | 'waking'; seconds: number | null; detail: string } | null
  paused: string | null
  failed: { what: string; next: string } | null
}

/** Work out what to show from the events so far. */
export function readRun(events: (RunEvent | NewEvent)[]): RunState {
  const run: RunState = {
    step: 'created',
    round: 1,
    originalSpec: '',
    spec: '',
    examples: [],
    sdkVersion: null,
    fields: [],
    builders: [],
    results: {},
    splits: [],
    choices: {},
    edits: [],
    checks: {},
    usage: [],
    wait: null,
    paused: null,
    failed: null,
  }
  for (const event of events) apply(run, event)
  return run
}

function apply(run: RunState, event: RunEvent | NewEvent) {
  switch (event.type) {
    case 'run_created':
      run.originalSpec = event.data.spec
      run.spec = event.data.spec
      run.examples = event.data.examples
      run.sdkVersion = event.data.sdkVersion
      break
    case 'step_changed':
      run.step = event.data.step
      run.round = event.data.round
      break
    case 'contract_proposed':
    case 'contract_confirmed':
      run.fields = event.data.fields
      break
    case 'builder_started':
      run.builders.push({
        round: event.data.round,
        name: event.data.builder,
        model: event.data.model,
        status: 'building',
        code: null,
        assumptions: [],
        reason: null,
      })
      break
    case 'program_submitted': {
      const builder = findBuilder(run, event.data.round, event.data.builder)
      if (builder) {
        builder.status = 'ready'
        builder.code = event.data.code
        builder.assumptions = event.data.assumptions
      }
      break
    }
    case 'program_set_aside': {
      const builder = findBuilder(run, event.data.round, event.data.builder)
      if (builder) {
        builder.status = 'set_aside'
        builder.reason = event.data.reason
      }
      break
    }
    case 'inputs_ready':
      break
    case 'execution_finished': {
      const { round, ...result } = event.data
      run.results[round] = result
      break
    }
    case 'split_found':
      run.splits.push(event.data.split)
      break
    case 'choice_made':
      run.choices[event.data.splitId] = { reading: event.data.reading, words: event.data.words }
      break
    case 'edit_proposed': {
      const { editId, ...edit } = event.data
      run.edits.push({ id: editId, ...edit, decision: 'open' })
      break
    }
    case 'edit_decided': {
      const { editId, approved } = event.data
      const edit = run.edits.find(({ id }) => id === editId)
      if (!edit) break
      edit.decision = approved ? 'approved' : 'rejected'
      /* The spec changes here and nowhere else: only after approval. */
      if (approved) run.spec = run.spec.replace(edit.before, () => edit.after)
      break
    }
    case 'split_checked':
      run.checks[event.data.splitId] = event.data.held
      break
    case 'usage_reported':
      run.usage.push(event.data)
      break
    case 'wait_started':
      run.wait = event.data
      break
    case 'wait_ended':
      run.wait = null
      break
    case 'run_paused':
      run.paused = event.data.reason
      break
    case 'run_resumed':
      run.paused = null
      run.failed = null
      break
    case 'run_failed':
      run.failed = event.data
      break
  }
}

function findBuilder(run: RunState, round: Round, name: BuilderName) {
  return run.builders.find((builder) => builder.round === round && builder.name === name)
}

export type SplitStatus = 'open' | 'chosen' | 'approved' | 'held' | 'not_held' | 'not_checked' | 'left_open' | 'mistake'

export const STATUS_TEXT: Record<SplitStatus, string> = {
  open: 'Needs your answer',
  chosen: 'You chose',
  approved: 'Wording approved',
  held: 'Fix held',
  not_held: 'Fix did not hold',
  not_checked: 'Fix not checked',
  left_open: 'Still open',
  mistake: 'A program’s mistake',
}

export function splitStatus(run: RunState, split: Split): SplitStatus {
  if (split.kind === 'mistake') return 'mistake'
  const held = run.checks[split.id]
  if (held === true) return 'held'
  if (held === false) return 'not_held'
  if (held === null) return 'not_checked'
  if (run.edits.some((edit) => edit.splitId === split.id && edit.decision === 'approved')) return 'approved'
  if (run.step === 'done') return 'left_open'
  return run.choices[split.id] ? 'chosen' : 'open'
}

/** The words that stand for a split in the spec as it is now. */
export function splitWords(run: RunState, split: Split) {
  const edit = run.edits.find((item) => item.splitId === split.id && item.decision === 'approved')
  return edit ? edit.after : split.quote
}

export function openEdit(run: RunState) {
  return run.edits.find((edit) => edit.decision === 'open') ?? null
}
