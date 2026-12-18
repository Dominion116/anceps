import type { RunEvent } from '../types'

/**
 * The server's address. Set VITE_API_URL where the site is built (for example on Vercel).
 * With nothing set, live runs are simply off and the site shows only the sample.
 */
export const API_URL: string = ((import.meta.env.VITE_API_URL as string | undefined) ?? '').replace(/\/$/, '')

export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export interface Health {
  status: 'ok'
  liveRuns: 'open' | 'closed'
  busy: boolean
  queued: number
}

export interface StartedRun {
  id: string
  token: string
}

export type AnswerBody =
  | { kind: 'confirm'; ok: boolean }
  | { kind: 'choose'; splitId: string; reading: string | null; words: string | null }
  | { kind: 'decide'; editId: string; approved: boolean; note: string | null }

type Fetch = typeof fetch

interface Call {
  base?: string
  fetcher?: Fetch
  signal?: AbortSignal
}

async function call<T>(path: string, init: RequestInit & Call = {}): Promise<T> {
  const { base = API_URL, fetcher = fetch, signal, ...rest } = init
  let response: Response
  try {
    response = await fetcher(`${base}${path}`, { ...rest, signal, cache: 'no-store' })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(0, 'The server did not answer.')
  }
  if (response.status === 204) return undefined as T
  let body: unknown = null
  try {
    body = await response.json()
  } catch {
    /* A reply that is not JSON is handled below. */
  }
  if (!response.ok) {
    const message =
      typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string'
        ? body.error
        : Array.isArray((body as { detail?: unknown } | null)?.detail)
          ? 'Check the spec and the examples, then try again.'
          : 'Something went wrong on the server.'
    throw new ApiError(response.status, message)
  }
  return body as T
}

const headers = (token: string) => ({ 'X-Run-Token': token })

export const configured = () => API_URL !== ''

export function getHealth(options: Call = {}): Promise<Health> {
  return call<Health>('/api/health', options)
}

export function startRun(spec: string, examples: string[], options: Call = {}): Promise<StartedRun> {
  return call<StartedRun>('/api/runs', {
    ...options,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ spec, examples }),
  })
}

export interface EventsReply {
  events: RunEvent[]
  running: boolean
}

export function getEvents(id: string, token: string, after: number, wait: number, options: Call = {}): Promise<EventsReply> {
  return call<EventsReply>(`/api/runs/${encodeURIComponent(id)}/events?after=${after}&wait=${wait}`, {
    ...options,
    headers: headers(token),
  })
}

export function sendAnswer(id: string, token: string, body: AnswerBody, options: Call = {}): Promise<{ ok: true }> {
  return call(`/api/runs/${encodeURIComponent(id)}/answer`, {
    ...options,
    method: 'POST',
    headers: { ...headers(token), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export function resumeRun(id: string, token: string, options: Call = {}): Promise<{ started: boolean }> {
  return call(`/api/runs/${encodeURIComponent(id)}/resume`, { ...options, method: 'POST', headers: headers(token) })
}

export function deleteRun(id: string, token: string, options: Call = {}): Promise<void> {
  return call(`/api/runs/${encodeURIComponent(id)}`, { ...options, method: 'DELETE', headers: headers(token) })
}
