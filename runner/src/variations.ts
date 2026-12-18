import { canonicalJson } from './compare.ts'
import { validate, type Schema } from './contract.ts'

/**
 * Edge variations added by code, so that the finding does not depend only on what the
 * prober thought of. Each variation changes one number or one yes-or-no in a given input.
 */

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Numbers written in the spec, with dollar amounts also turned into cents. */
export function specNumbers(spec: string): number[] {
  const found = new Set<number>()
  for (const match of spec.matchAll(/\$\s?(\d+(?:\.\d+)?)/g)) found.add(Math.round(Number(match[1]) * 100))
  for (const match of spec.matchAll(/\d+(?:\.\d+)?/g)) {
    const number = Number(match[0])
    if (Number.isInteger(number)) found.add(number)
  }
  return [...found].filter((n) => n >= 0 && n <= 10_000_000)
}

type Path = (string | number)[]

function leaves(schema: Schema, value: unknown, path: Path, out: { path: Path; schema: Schema }[]): void {
  if (schema.type === 'integer' || schema.type === 'boolean') out.push({ path, schema })
  else if (schema.type === 'array' && Array.isArray(value)) {
    for (const [index, item] of value.entries()) leaves(schema.of, item, [...path, index], out)
  } else if (schema.type === 'object' && typeof value === 'object' && value !== null) {
    for (const [name, sub] of Object.entries(schema.fields)) {
      leaves(sub, (value as Record<string, unknown>)[name], [...path, name], out)
    }
  }
}

function setAt(value: unknown, path: Path, replacement: unknown): unknown {
  if (path.length === 0) return replacement
  const [head, ...rest] = path
  if (Array.isArray(value)) return value.map((item, index) => (index === head ? setAt(item, rest, replacement) : item))
  const record = value as Record<string, unknown>
  return { ...record, [head as string]: setAt(record[head as string], rest, replacement) }
}

function getAt(value: unknown, path: Path): unknown {
  let current = value
  for (const step of path) current = (current as Record<string | number, unknown>)[step]
  return current
}

export function variations(
  seeds: unknown[],
  schema: Schema,
  numbers: number[],
  taken: Set<string>,
  limit: number,
  seed: number,
): unknown[] {
  const options: unknown[] = []
  for (const base of seeds) {
    const found: { path: Path; schema: Schema }[] = []
    leaves(schema, base, [], found)
    for (const leaf of found) {
      const now = getAt(base, leaf.path)
      if (leaf.schema.type === 'boolean') {
        options.push(setAt(base, leaf.path, !now))
        continue
      }
      if (typeof now !== 'number') continue
      const candidates = new Set<number>([now - 1, now + 1, 2, 3])
      if (leaf.schema.type === 'integer' && leaf.schema.min !== undefined) {
        candidates.add(leaf.schema.min)
        candidates.add(leaf.schema.min + 1)
      }
      for (const n of numbers) {
        candidates.add(n - 1)
        candidates.add(n)
        candidates.add(n + 1)
      }
      candidates.delete(now)
      /* The same rule as shrinking: an amount of 100 or more is never turned into a few cents. */
      if (now >= 100) for (const candidate of [...candidates]) if (candidate < 100) candidates.delete(candidate)
      for (const candidate of candidates) options.push(setAt(base, leaf.path, candidate))
    }
  }
  const random = mulberry32(seed)
  const order = options.map((option, index) => ({ option, index, key: random() }))
  order.sort((a, b) => a.key - b.key || a.index - b.index)
  const out: unknown[] = []
  const seen = new Set(taken)
  for (const { option } of order) {
    if (out.length >= limit) break
    if (validate(schema, option) !== null) continue
    const key = canonicalJson(option)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(option)
  }
  return out
}
