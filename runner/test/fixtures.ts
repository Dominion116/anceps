import { readFileSync } from 'node:fs'
import type { Contract, Example } from '../src/contract.ts'

const here = new URL('../../specs/checkout/', import.meta.url)

export const CHECKOUT = JSON.parse(readFileSync(new URL('contract.json', here), 'utf8')) as Contract & {
  examples: Example[]
}
export const SPEC = readFileSync(new URL('spec.txt', here), 'utf8').trim()

export interface Readings {
  percentFirst: boolean
  day30: boolean
  wholeLine?: boolean
  /** A wrong rule, so the worked example fails. */
  broken?: boolean
}

/** Four programs written by hand for the demo spec. Nothing here came from a model. */
export function writeProgram({ percentFirst, day30, wholeLine = false, broken = false }: Readings): string {
  const compare = broken ? '>=' : day30 ? '<=' : '<'
  const percent = '  if (input.member) paid -= Math.round(paid * 0.1)'
  const five = '  if (full >= 5000) paid -= 500'
  return [
    'function solve(input) {',
    '  const full = input.items.reduce((sum, item) => sum + item.price * item.quantity, 0)',
    '  let paid = full',
    ...(percentFirst ? [percent, five] : [five, percent]),
    '  const item = input.items[input.returned]',
    `  const value = ${wholeLine ? 'item.price * item.quantity' : 'item.price'}`,
    `  const inTime = input.days ${compare} 30`,
    '  const refund = inTime ? Math.round((value / full) * paid) : 0',
    '  return { paid_cents: paid, refund_cents: refund }',
    '}',
  ].join('\n')
}

export const FOUR = [
  { id: 'A', code: writeProgram({ percentFirst: true, day30: true }) },
  { id: 'B', code: writeProgram({ percentFirst: true, day30: false }) },
  { id: 'C', code: writeProgram({ percentFirst: false, day30: true }) },
  { id: 'D', code: writeProgram({ percentFirst: false, day30: false }) },
]
