import { useCallback, useEffect, useRef, useState } from 'react'
import type { RunEvent } from '../types'
import { ApiError, deleteRun, getEvents, resumeRun, sendAnswer } from './client'
import type { AnswerBody } from './client'
import { isSettled, mergeEvents } from './events'

export type Link = 'connecting' | 'ok' | 'waking' | 'gone'

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms)
    signal.addEventListener('abort', () => (clearTimeout(timer), resolve()), { once: true })
  })

/**
 * Follows one live run: asks the server for new events, waiting up to 20 seconds each time.
 * A server that is asleep, or a dropped connection, is not an error: it keeps trying, and says so.
 */
export function useLiveRun(id: string, token: string) {
  const [events, setEvents] = useState<RunEvent[]>([])
  const [link, setLink] = useState<Link>('connecting')
  const [problem, setProblem] = useState<string | null>(null)
  const [round, setRound] = useState(0)
  const seen = useRef(0)
  const all = useRef<RunEvent[]>([])

  useEffect(() => {
    const stop = new AbortController()
    void (async () => {
      let failures = 0
      let delay = 1000
      while (!stop.signal.aborted) {
        try {
          const reply = await getEvents(id, token, seen.current, 20, { signal: stop.signal })
          failures = 0
          delay = 1000
          setLink('ok')
          all.current = mergeEvents(all.current, reply.events)
          const latest = all.current.at(-1)?.number ?? 0
          if (latest > seen.current) {
            seen.current = latest
            setEvents(all.current)
          }
          if (isSettled(all.current, reply.running)) return
        } catch (error) {
          if (stop.signal.aborted) return
          if (error instanceof ApiError && error.status === 404) return setLink('gone')
          failures += 1
          if (failures >= 2) setLink('waking')
          await sleep(delay, stop.signal)
          delay = Math.min(delay * 2, 10_000)
        }
      }
    })()
    return () => stop.abort()
  }, [id, token, round])

  const guard = useCallback(async (work: () => Promise<unknown>) => {
    setProblem(null)
    try {
      await work()
      return true
    } catch (error) {
      setProblem(error instanceof ApiError ? error.message : 'Something went wrong. Try again.')
      return false
    }
  }, [])

  return {
    events,
    link,
    problem,
    answer: (body: AnswerBody) => guard(() => sendAnswer(id, token, body)),
    resume: () =>
      guard(async () => {
        await resumeRun(id, token)
        setRound((now) => now + 1)
      }),
    remove: () => guard(() => deleteRun(id, token)),
  }
}

/** Reads every event of a run once, for the report. */
export function useRunOnce(id: string, token: string) {
  const [state, setState] = useState<{ events: RunEvent[]; status: 'loading' | 'ok' | 'gone' | 'unreachable' }>({
    events: [],
    status: 'loading',
  })
  useEffect(() => {
    const stop = new AbortController()
    getEvents(id, token, 0, 0, { signal: stop.signal })
      .then((reply) => setState({ events: reply.events, status: 'ok' }))
      .catch((error: unknown) => {
        if (stop.signal.aborted) return
        setState({ events: [], status: error instanceof ApiError && error.status === 404 ? 'gone' : 'unreachable' })
      })
    return () => stop.abort()
  }, [id, token])
  return state
}
