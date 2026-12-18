import { canonicalJson } from './compare.ts'
import { validate, type Schema } from './contract.ts'

/**
 * Makes an input simpler while a test keeps passing: fewer items, lower numbers, false for true.
 * Every step makes the input strictly smaller, so the search always ends.
 */

function smaller(value: number, allowedLow: number): number[] {
  /* A number of 100 or more never shrinks below 100: $1.00 makes a clearer example than 5 cents, with no half-cent rounding to confuse it. */
  const low = value >= 100 ? Math.max(allowedLow, 100) : allowedLow
  const steps = new Set<number>()
  if (value > low) steps.add(low)
  for (const unit of [10000, 1000, 100, 10]) {
    const rounded = Math.floor(value / unit) * unit
    if (rounded < value && rounded >= low) steps.add(rounded)
  }
  /* Halve the distance to the lowest allowed number, then a quarter of it, an eighth, and so on, so a limit is found in a few steps. */
  const distance = value - low
  for (let k = 1; 2 ** (k - 1) <= distance; k++) {
    const next = value - Math.ceil(distance / 2 ** k)
    if (next < value && next >= low) steps.add(next)
  }
  return [...steps].sort((x, y) => x - y)
}

function neighbours(schema: Schema, value: unknown): unknown[] {
  switch (schema.type) {
    case 'integer':
      return typeof value === 'number' ? smaller(value, schema.min ?? 0) : []
    case 'boolean':
      return value === true ? [false] : []
    case 'index':
      return typeof value === 'number' && value > 0 ? [0] : []
    case 'array': {
      if (!Array.isArray(value)) return []
      const out: unknown[] = []
      const least = schema.min_items ?? 0
      if (value.length > least) {
        for (let index = 0; index < value.length; index++) out.push(value.filter((_, at) => at !== index))
      }
      for (const [index, item] of value.entries()) {
        for (const change of neighbours(schema.of, item)) out.push(value.map((old, at) => (at === index ? change : old)))
      }
      return out
    }
    case 'object': {
      if (typeof value !== 'object' || value === null) return []
      const record = value as Record<string, unknown>
      const out: unknown[] = []
      /* Lists first, then small numbers before big ones: a quantity of 3 should drop before a price of 8000. */
      const rank = (name: string): number => {
        const current = record[name]
        return Array.isArray(current) ? -1 : typeof current === 'number' ? current : Number.MAX_SAFE_INTEGER
      }
      const entries = Object.entries(schema.fields).sort(([x], [y]) => rank(x) - rank(y))
      for (const [name, sub] of entries) {
        const current = record[name]
        if (sub.type === 'array' && Array.isArray(current)) {
          /* Removing an item also has to move the positions that point into the list. */
          const least = sub.min_items ?? 0
          if (current.length > least) {
            for (let removed = 0; removed < current.length; removed++) {
              const next: Record<string, unknown> = { ...record, [name]: current.filter((_, at) => at !== removed) }
              let possible = true
              for (const [other, otherSchema] of Object.entries(schema.fields)) {
                if (otherSchema.type !== 'index' || otherSchema.into !== name) continue
                const position = record[other]
                if (typeof position !== 'number' || position === removed) possible = false
                else if (position > removed) next[other] = position - 1
              }
              if (possible) out.push(next)
            }
          }
          for (const [index, item] of current.entries()) {
            for (const change of neighbours(sub.of, item)) {
              out.push({ ...record, [name]: current.map((old, at) => (at === index ? change : old)) })
            }
          }
        } else {
          for (const change of neighbours(sub, current)) out.push({ ...record, [name]: change })
        }
      }
      return out
    }
  }
}

export interface ShrinkOptions {
  maxChecks?: number
}

export async function shrink(
  start: unknown,
  schema: Schema,
  stillSplits: (candidate: unknown) => Promise<boolean>,
  options: ShrinkOptions = {},
): Promise<unknown> {
  const maxChecks = options.maxChecks ?? 400
  let current = start
  let checks = 0
  let progressed = true
  while (progressed && checks < maxChecks) {
    progressed = false
    for (const candidate of neighbours(schema, current)) {
      if (validate(schema, candidate) !== null) continue
      if (canonicalJson(candidate) === canonicalJson(current)) continue
      checks += 1
      if (await stillSplits(candidate)) {
        current = candidate
        progressed = true
        break
      }
      if (checks >= maxChecks) break
    }
  }
  return current
}
