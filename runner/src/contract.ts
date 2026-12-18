/**
 * The contract names the input and output fields of a spec, so that code can check
 * every input and every answer. It says nothing about how the rules work.
 */

export type Schema =
  | { type: 'integer'; min?: number; max?: number }
  | { type: 'boolean' }
  /** A position in the sibling array called `into`. */
  | { type: 'index'; into: string }
  | { type: 'array'; of: Schema; min_items?: number; max_items?: number }
  | { type: 'object'; fields: Record<string, Schema> }

export interface Contract {
  input: Schema
  /** Every output field is a whole number. Money is in whole cents. */
  output: Record<string, 'integer'>
}

export interface Example {
  input: unknown
  output: unknown
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Returns null when the value fits the schema, otherwise a plain reason. */
export function validate(schema: Schema, value: unknown, parent?: Record<string, unknown>): string | null {
  switch (schema.type) {
    case 'integer': {
      if (typeof value !== 'number' || !Number.isInteger(value)) return 'not a whole number'
      if (schema.min !== undefined && value < schema.min) return `below ${schema.min}`
      if (schema.max !== undefined && value > schema.max) return `above ${schema.max}`
      return null
    }
    case 'boolean':
      return typeof value === 'boolean' ? null : 'not true or false'
    case 'index': {
      if (typeof value !== 'number' || !Number.isInteger(value)) return 'not a whole number'
      const target = parent?.[schema.into]
      if (!Array.isArray(target)) return `no list called ${schema.into}`
      return value >= 0 && value < target.length ? null : `no item ${value} in ${schema.into}`
    }
    case 'array': {
      if (!Array.isArray(value)) return 'not a list'
      if (schema.min_items !== undefined && value.length < schema.min_items) return `fewer than ${schema.min_items} items`
      if (schema.max_items !== undefined && value.length > schema.max_items) return `more than ${schema.max_items} items`
      for (const [index, item] of value.entries()) {
        const problem = validate(schema.of, item)
        if (problem) return `item ${index}: ${problem}`
      }
      return null
    }
    case 'object': {
      if (!isRecord(value)) return 'not an object'
      for (const key of Object.keys(value)) {
        if (!(key in schema.fields)) return `unexpected field ${key}`
      }
      for (const [name, sub] of Object.entries(schema.fields)) {
        if (!(name in value)) return `missing field ${name}`
        const problem = validate(sub, value[name], value)
        if (problem) return `${name}: ${problem}`
      }
      return null
    }
  }
}

/** An answer must have exactly the output fields, each a whole number. */
export function validateOutput(contract: Contract, value: unknown): string | null {
  if (!isRecord(value)) return 'the answer is not an object'
  const names = Object.keys(contract.output)
  for (const key of Object.keys(value)) {
    if (!names.includes(key)) return `unexpected field ${key}`
  }
  for (const name of names) {
    const field = value[name]
    if (typeof field !== 'number' || !Number.isInteger(field)) return `${name} is not a whole number`
  }
  return null
}
