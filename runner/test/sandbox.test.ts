import { describe, expect, it } from 'vitest'
import { runProgram } from '../src/sandbox.ts'

describe('the sandbox', () => {
  it('runs a program and returns its answer', async () => {
    const out = await runProgram('function solve(i) { return { a: i.x + 1 } }', { x: 1 })
    expect(out).toEqual({ ok: true, value: { a: 2 } })
  })

  it('stops an endless loop', async () => {
    const started = Date.now()
    const out = await runProgram('function solve() { while (true) {} }', {})
    expect(out).toEqual({ ok: false, error: 'timeout' })
    expect(Date.now() - started).toBeLessThan(3000)
  })

  it('stops a program that eats memory', async () => {
    const out = await runProgram("function solve() { const a = []; for (;;) a.push('x'.repeat(1000000)) }", {})
    expect(out).toEqual({ ok: false, error: 'memory' })
  }, 30_000)

  it('has no network, storage, page, process or clock', async () => {
    const code =
      'function solve() { return { f: typeof fetch, x: typeof XMLHttpRequest, r: typeof require, p: typeof process, ' +
      'w: typeof window, d: typeof Date, t: typeof setTimeout, s: typeof localStorage } }'
    const out = await runProgram(code, {})
    expect(out).toEqual({
      ok: true,
      value: { f: 'undefined', x: 'undefined', r: 'undefined', p: 'undefined', w: 'undefined', d: 'undefined', t: 'undefined', s: 'undefined' },
    })
  })

  it('contains an attempt to use the network', async () => {
    const out = await runProgram("function solve() { return fetch('http://example.com') }", {})
    expect(out).toEqual({ ok: false, error: 'crash' })
  })

  it('contains a crash, a syntax error and an endless recursion', async () => {
    expect(await runProgram("function solve() { throw new Error('no') }", {})).toEqual({ ok: false, error: 'crash' })
    expect(await runProgram('function solve( {', {})).toEqual({ ok: false, error: 'crash' })
    expect(await runProgram('function solve() { return solve() }', {})).toEqual({ ok: false, error: 'crash' })
  })

  it('gives no randomness', async () => {
    expect(await runProgram('function solve() { return Math.random() }', {})).toEqual({ ok: false, error: 'crash' })
  })

  it('treats a missing answer as invalid and a missing function as a crash', async () => {
    expect(await runProgram('function solve() {}', {})).toEqual({ ok: false, error: 'invalid' })
    expect(await runProgram('const x = 1', {})).toEqual({ ok: false, error: 'crash' })
  })

  it('leaves nothing behind between two calls', async () => {
    const code = 'globalThis.n = (globalThis.n || 0) + 1; function solve() { return { n: globalThis.n } }'
    expect(await runProgram(code, {})).toEqual({ ok: true, value: { n: 1 } })
    expect(await runProgram(code, {})).toEqual({ ok: true, value: { n: 1 } })
  })
})
