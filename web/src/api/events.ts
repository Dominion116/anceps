import type { RunState } from '../run/state'
import { openEdit } from '../run/state'
import type { Action } from '../run/sample'
import type { RunEvent } from '../types'
import type { AnswerBody } from './client'

/** Add new events to the ones we have, in order, without ever showing one twice. */
export function mergeEvents(have: RunEvent[], incoming: RunEvent[]): RunEvent[] {
  const last = have.at(-1)?.number ?? 0
  const fresh = incoming.filter((event) => event.number > last).sort((a, b) => a.number - b.number)
  return fresh.length === 0 ? have : [...have, ...fresh]
}

/** What the screen's answer means to the server. A decision about wording needs the id of the wording waiting. */
export function answerFor(action: Action, run: RunState): AnswerBody | null {
  if (action.type === 'choose') {
    return { kind: 'choose', splitId: action.splitId, reading: action.reading, words: action.words }
  }
  const edit = openEdit(run)
  return edit ? { kind: 'decide', editId: edit.id, approved: action.approved, note: action.note } : null
}

/** Has everything that will happen on this server already happened? */
export function isSettled(events: RunEvent[], running: boolean): boolean {
  if (running) return false
  const last = events.at(-1)
  if (!last) return false
  if (last.type === 'run_failed' || last.type === 'run_paused') return true
  return events.some((event) => event.type === 'step_changed' && event.data.step === 'done')
}

/** Are the agents busy, as opposed to waiting for the person, or finished? Shown as a turning circle. */
export function isWorking(run: RunState, fieldsConfirmed: boolean, confirmSent: boolean): boolean {
  if (run.failed || run.paused || run.step === 'done') return false
  if (run.step === 'confirm_fields') return confirmSent || fieldsConfirmed
  return run.step !== 'choosing' && run.step !== 'approving'
}
