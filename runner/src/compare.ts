import type { Outcome } from './sandbox.ts'

/** JSON with sorted keys, so key order never creates a false split. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`
  if (typeof value === 'object' && value !== null) {
    const record = value as Record<string, unknown>
    const keys = Object.keys(record).sort()
    return `{${keys.map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`).join(',')}}`
  }
  return JSON.stringify(value) ?? 'null'
}

/** A crash, a timeout or a bad answer is its own answer, written with a leading "!". */
export function answerKey(outcome: Outcome): string {
  return outcome.ok ? canonicalJson(outcome.value) : `!${outcome.error}`
}

/** The same, for one output field only. */
export function fieldKey(outcome: Outcome, field: string): string {
  if (!outcome.ok) return `!${outcome.error}`
  const value = outcome.value as Record<string, unknown>
  return canonicalJson(value[field])
}
