/**
 * The event format. The server, the sample run and the replay all use it.
 * A run is a list of events, and every screen is worked out from that list.
 */

export type BuilderName = 'A' | 'B' | 'C' | 'D'
export type ReadingLetter = 'A' | 'B' | 'C' | 'D'
export type Round = 1 | 2

export type Step =
  | 'created'
  | 'framing'
  | 'confirm_fields'
  | 'building'
  | 'probing'
  | 'executing'
  | 'reading'
  | 'choosing'
  | 'editing'
  | 'approving'
  | 'done'

export interface Field {
  name: string
  side: 'input' | 'output'
  type: string
  meaning: string
}

export interface SplitGroup {
  letter: ReadingLetter
  /** The programs that gave this answer. */
  builders: BuilderName[]
  /** The answer in plain words, for example "Pays $49.00". */
  answer: string
  /** How these programs read the sentence. */
  reading: string
}

export interface Split {
  id: string
  round: Round
  /** unclear: the text allows both. silent: the text does not cover it. mistake: a program got it wrong. */
  kind: 'unclear' | 'silent' | 'mistake'
  /** Word for word from the spec. Null when no sentence covers the case. */
  quote: string | null
  question: string
  /** The simplest input that shows the split, in plain words. */
  input: string
  inputsAffected: number
  groups: SplitGroup[]
}

interface EventData {
  run_created: { spec: string; examples: string[]; sdkVersion: string | null }
  step_changed: { step: Step; round: Round }
  contract_proposed: { fields: Field[] }
  contract_confirmed: { fields: Field[] }
  builder_started: { round: Round; builder: BuilderName; model: string }
  program_submitted: { round: Round; builder: BuilderName; code: string; assumptions: string[] }
  program_set_aside: { round: Round; builder: BuilderName; reason: string }
  inputs_ready: { round: Round; fromProber: number; fromCode: number; carriedOver: number }
  execution_finished: { round: Round; programs: number; inputs: number; splits: number }
  split_found: { split: Split }
  /** reading is null when the person wrote their own sentence in words. */
  choice_made: { splitId: string; reading: ReadingLetter | null; words: string | null }
  edit_proposed: { editId: string; splitId: string; before: string; after: string }
  edit_decided: { editId: string; approved: boolean; note: string | null }
  /** held is null when the fix could not be checked. */
  split_checked: { splitId: string; held: boolean | null }
  wait_started: { reason: 'limit' | 'queue' | 'waking'; seconds: number | null; detail: string }
  wait_ended: Record<string, never>
  usage_reported: { role: string; model: string; requests: number | null; tokens: number | null }
  run_paused: { reason: string }
  run_resumed: Record<string, never>
  run_failed: { what: string; next: string }
}

export type EventType = keyof EventData

/** at: milliseconds since the run started. */
export type RunEvent = {
  [T in EventType]: { number: number; at: number; type: T; data: EventData[T] }
}[EventType]

/** An event before it gets its number and time. */
export type NewEvent = { [T in EventType]: { type: T; data: EventData[T] } }[EventType]
