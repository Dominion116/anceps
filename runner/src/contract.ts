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

/** Is this schema well formed? Returns a plain reason, or null. */
export function checkSchema(schema: unknown, siblings?: Record<string, unknown>): string | null {
  if (!isRecord(schema)) return 'a field description must be an object'
  switch (schema.type) {
    case 'integer':
      for (const key of ['min', 'max'] as const) {
        if (schema[key] !== undefined && typeof schema[key] !== 'number') return `${key} must be a number`
      }
      if (typeof schema.min === 'number' && typeof schema.max === 'number' && schema.min > schema.max) return 'min is above max'
      return null
    case 'boolean':
      return null
    case 'index': {
      if (typeof schema.into !== 'string') return 'an index needs "into", the name of a list'
      const target = siblings?.[schema.into]
      if (!isRecord(target) || target.type !== 'array') return `"into" must name a list next to it: ${schema.into}`
      return null
    }
    case 'array': {
      for (const key of ['min_items', 'max_items'] as const) {
        if (schema[key] !== undefined && typeof schema[key] !== 'number') return `${key} must be a number`
      }
      return checkSchema(schema.of)
    }
    case 'object': {
      if (!isRecord(schema.fields) || Object.keys(schema.fields).length === 0) return 'an object needs fields'
      for (const [name, sub] of Object.entries(schema.fields)) {
        const problem = checkSchema(sub, schema.fields)
        if (problem) return `${name}: ${problem}`
      }
      return null
    }
    default:
      return `unknown type ${String(schema.type)}`
  }
}

/** Checks a whole contract, including that its worked examples fit it. */
export function checkContract(value: unknown): string | null {
  if (!isRecord(value)) return 'the contract must be an object'
  const input = checkSchema(value.input)
  if (input) return `input: ${input}`
  if (!isRecord(value.input) || value.input.type !== 'object') return 'input must be an object with fields'
  if (!isRecord(value.output) || Object.keys(value.output).length === 0) return 'output must name at least one field'
  for (const [name, kind] of Object.entries(value.output)) {
    if (kind !== 'integer') return `output ${name} must be "integer": money is in whole cents`
  }
  const contract = value as unknown as Contract
  const examples = (value as { examples?: unknown }).examples
  if (examples !== undefined) {
    if (!Array.isArray(examples)) return 'examples must be a list'
    for (const [index, example] of examples.entries()) {
      if (!isRecord(example)) return `example ${index} must have an input and an output`
      const bad = validate(contract.input, example.input) ?? validateOutput(contract, example.output)
      if (bad) return `example ${index}: ${bad}`
    }
  }
  return null
}
