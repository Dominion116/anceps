import { getQuickJS, shouldInterruptAfterDeadline } from 'quickjs-emscripten'

/**
 * Runs one program on one input inside QuickJS compiled to WebAssembly.
 * The sandbox has no network, storage, page or clock. It runs in a fresh
 * runtime every time, so one call can never leave anything behind for the next.
 */

export type Failure = 'timeout' | 'memory' | 'crash' | 'invalid'
export type Outcome = { ok: true; value: unknown } | { ok: false; error: Failure }

export interface Limits {
  timeMs: number
  memoryBytes: number
  stackBytes: number
}

export const DEFAULT_LIMITS: Limits = {
  timeMs: 200,
  memoryBytes: 16 * 1024 * 1024,
  /* 512 KB is more than the WebAssembly build has, and overflows the host instead of the program. */
  stackBytes: 128 * 1024,
}

/** No clock and no randomness, so the same program always gives the same answer. */
const PRELUDE = `
delete globalThis.Date;
Math.random = function () { throw new Error('randomness is not available'); };
`

function callSource(input: unknown): string {
  const literal = JSON.stringify(JSON.stringify(input))
  return `
;(function () {
  if (typeof solve !== 'function') return JSON.stringify({ e: 'nosolve' });
  var out = solve(JSON.parse(${literal}));
  if (out === undefined) return JSON.stringify({ e: 'undefined' });
  return JSON.stringify({ v: out });
})()
`
}

function classify(error: unknown): Failure {
  const message =
    typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message: unknown }).message)
      : String(error)
  if (/interrupted/i.test(message)) return 'timeout'
  if (/out of memory/i.test(message)) return 'memory'
  return 'crash'
}

export async function runProgram(code: string, input: unknown, limits: Limits = DEFAULT_LIMITS): Promise<Outcome> {
  const QuickJS = await getQuickJS()
  const runtime = QuickJS.newRuntime()
  try {
    runtime.setMemoryLimit(limits.memoryBytes)
    runtime.setMaxStackSize(limits.stackBytes)
    runtime.setInterruptHandler(shouldInterruptAfterDeadline(Date.now() + limits.timeMs))
    const vm = runtime.newContext()
    try {
      let result: ReturnType<typeof vm.evalCode>
      try {
        result = vm.evalCode(`${PRELUDE}\n${code}\n${callSource(input)}`, 'program.js')
      } catch {
        return { ok: false, error: 'crash' }
      }
      if (result.error) {
        const failure = classify(vm.dump(result.error))
        result.error.dispose()
        return { ok: false, error: failure }
      }
      const text: unknown = vm.dump(result.value)
      result.value.dispose()
      if (typeof text !== 'string') return { ok: false, error: 'invalid' }
      let parsed: { v?: unknown; e?: string }
      try {
        parsed = JSON.parse(text)
      } catch {
        return { ok: false, error: 'invalid' }
      }
      if (parsed.e !== undefined) return { ok: false, error: parsed.e === 'nosolve' ? 'crash' : 'invalid' }
      return { ok: true, value: parsed.v }
    } finally {
      try {
        vm.dispose()
      } catch {
        /* a program that ran out of memory can leave the context unable to close cleanly */
      }
    }
  } finally {
    try {
      runtime.dispose()
    } catch {
      /* same reason */
    }
  }
}
