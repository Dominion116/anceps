import { describe, expect, it, vi } from 'vitest'
import { sampleEvents, REPLAY_ACTIONS } from '../run/sample'
import { readRun } from '../run/state'
import type { NewEvent, RunEvent, Step } from '../types'
import { ApiError, deleteRun, getEvents, getHealth, sendAnswer, startRun } from './client'
import { answerFor, isSettled, isWorking, mergeEvents } from './events'

const BASE = 'https://api.example.test'

function reply(body: unknown, status = 200): Response {
  return new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

describe('talking to the server', () => {
  it('starts a run with the spec and examples, and gets back its id and secret', async () => {
    const fetcher = vi.fn().mockResolvedValue(reply({ id: 'abc', token: 'secret' }))
    const started = await startRun('A spec.', ['An example.'], { base: BASE, fetcher })
    expect(started).toEqual({ id: 'abc', token: 'secret' })
    const [url, init] = fetcher.mock.calls[0]!
    expect(url).toBe(`${BASE}/api/runs`)
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body)).toEqual({ spec: 'A spec.', examples: ['An example.'] })
    expect(init.cache).toBe('no-store')
  })

  it('sends the secret in a header, never in the address', async () => {
    const fetcher = vi.fn().mockResolvedValue(reply({ events: [], running: true }))
    await getEvents('abc', 'secret', 7, 20, { base: BASE, fetcher })
    const [url, init] = fetcher.mock.calls[0]!
    expect(url).toBe(`${BASE}/api/runs/abc/events?after=7&wait=20`)
    expect(String(url)).not.toContain('secret')
    expect(init.headers).toEqual({ 'X-Run-Token': 'secret' })
  })

  it('turns the server’s plain reasons into errors with their status', async () => {
    const fetcher = vi.fn().mockResolvedValue(reply({ error: 'Today’s live run has been used.' }, 429))
    await expect(startRun('s', ['e'], { base: BASE, fetcher })).rejects.toMatchObject({ status: 429, message: 'Today’s live run has been used.' })
    const invalid = vi.fn().mockResolvedValue(reply({ detail: [{ msg: 'too short' }] }, 422))
    await expect(startRun('s', ['e'], { base: BASE, fetcher: invalid })).rejects.toThrow(/Check the spec/)
    const html = vi.fn().mockResolvedValue(new Response('<html>', { status: 502 }))
    await expect(getHealth({ base: BASE, fetcher: html })).rejects.toThrow(/went wrong on the server/)
  })

  it('treats a server that does not answer as status 0, so the screen can say it is waking', async () => {
    const fetcher = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    const error = await getHealth({ base: BASE, fetcher }).catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).status).toBe(0)
  })

  it('sends answers and deletes with the right methods', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(reply({ ok: true })).mockResolvedValueOnce(reply(null, 204))
    await sendAnswer('abc', 't', { kind: 'confirm', ok: true }, { base: BASE, fetcher })
    await expect(deleteRun('abc', 't', { base: BASE, fetcher })).resolves.toBeUndefined()
    expect(fetcher.mock.calls.map(([, init]) => init.method)).toEqual(['POST', 'DELETE'])
  })
})

describe('following a run', () => {
  const sample = sampleEvents(REPLAY_ACTIONS)

  it('never shows an event twice, and keeps them in order', () => {
    const first = sample.slice(0, 5)
    const merged = mergeEvents(first, [sample[3]!, sample[4]!, sample[6]!, sample[5]!])
    expect(merged.map((event) => event.number)).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(mergeEvents(merged, [sample[0]!, sample[2]!])).toBe(merged)
  })

  it('turns a screen answer into what the server expects', () => {
    const upToChoosing = readRun(sample.filter((event) => event.number <= sample.findIndex((e) => e.type === 'edit_proposed') + 1))
    expect(answerFor({ type: 'choose', splitId: 'order', reading: 'A', words: null }, upToChoosing)).toEqual({
      kind: 'choose', splitId: 'order', reading: 'A', words: null,
    })
    const waiting = answerFor({ type: 'decide', approved: false, note: 'No' }, upToChoosing)
    expect(waiting).toEqual({ kind: 'decide', editId: 'order-1', approved: false, note: 'No' })
    expect(answerFor({ type: 'decide', approved: true, note: null }, readRun([]))).toBeNull()
  })

  it('knows when to stop asking for more', () => {
    const done = sample as RunEvent[]
    expect(isSettled(done, true)).toBe(false)
    expect(isSettled(done, false)).toBe(true)
    expect(isSettled(done.slice(0, 4), false)).toBe(false)
    expect(isSettled([], false)).toBe(false)
    const paused = [...done.slice(0, 3), { number: 4, at: 0, type: 'run_paused', data: { reason: 'x' } } as RunEvent]
    expect(isSettled(paused, false)).toBe(true)
    expect(isSettled(paused, true)).toBe(false)
  })

  it('shows the turning circle while agents work, and stops it when it is the person’s turn', () => {
    const at = (step: Step, extra: NewEvent[] = []) =>
      readRun([{ type: 'step_changed', data: { step, round: 1 } }, ...extra])
    for (const step of ['created', 'framing', 'building', 'probing', 'executing', 'reading', 'editing'] as const) {
      expect(isWorking(at(step), false, false), step).toBe(true)
    }
    expect(isWorking(at('choosing'), false, false)).toBe(false)
    expect(isWorking(at('approving'), false, false)).toBe(false)
    expect(isWorking(at('done'), false, false)).toBe(false)
    /* The fields wait for the person, until they say go. */
    expect(isWorking(at('confirm_fields'), false, false)).toBe(false)
    expect(isWorking(at('confirm_fields'), false, true)).toBe(true)
    expect(isWorking(at('confirm_fields'), true, false)).toBe(true)
    /* A run that has failed or paused is not working. */
    expect(isWorking(at('building', [{ type: 'run_failed', data: { what: 'x', next: 'y' } }]), false, false)).toBe(false)
    expect(isWorking(at('building', [{ type: 'run_paused', data: { reason: 'x' } }]), false, false)).toBe(false)
  })

  it('reads the events a server sends, with the extra field it adds, without trouble', () => {
    const events = [
      { number: 1, at: 0, type: 'run_created', data: { spec: 'S.', examples: ['E.'], sdkVersion: '0.1.27' } },
      {
        number: 2,
        at: 5,
        type: 'split_found',
        data: {
          split: {
            id: 'r1-1', round: 1, kind: 'unclear', quote: 'S.', question: 'Q?', input: 'In.', inputsAffected: 3, explained: true,
            groups: [{ letter: 'A', builders: ['A', 'B'], answer: 'x', reading: 'y' }],
          },
        },
      },
    ] as unknown as RunEvent[]
    const run = readRun(events)
    expect(run.splits[0]?.id).toBe('r1-1')
    expect(run.spec).toBe('S.')
  })
})
