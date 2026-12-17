import { useEffect, useMemo, useState } from 'react'
import type { Field } from '../types'
import { SAMPLE_FIELDS, sampleEvents } from './sample'
import type { Action } from './sample'

const KEY = 'anceps-sample-run'

interface Saved {
  actions: Action[]
  shown: number
  fields: Field[]
}

const FRESH: Saved = { actions: [], shown: 2, fields: SAMPLE_FIELDS }

function load(): Saved {
  try {
    const text = sessionStorage.getItem(KEY)
    return text ? (JSON.parse(text) as Saved) : FRESH
  } catch {
    return FRESH
  }
}

function save(run: Saved) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(run))
  } catch {
    /* Storage can be blocked. The run still works until the page closes. */
  }
}

/** Begin again, with the fields that were just confirmed. */
export function startSampleRun(fields: Field[] = SAMPLE_FIELDS) {
  save({ ...FRESH, fields })
}

/** Every event of the sample run so far, for screens that only read it. */
export function readSampleRun() {
  const { actions, shown, fields } = load()
  return sampleEvents(actions, fields).slice(0, shown)
}

/** Plays the sample run in the browser and waits wherever a person is needed. */
export function useSampleRun(held: boolean) {
  const [run, setRun] = useState(load)
  const script = useMemo(() => sampleEvents(run.actions, run.fields), [run.actions, run.fields])
  const events = useMemo(() => script.slice(0, run.shown), [script, run.shown])

  useEffect(() => save(run), [run])

  const next = script[run.shown]
  const last = script[run.shown - 1]
  useEffect(() => {
    if (!next || held) return
    const timer = setTimeout(
      () => setRun((now) => ({ ...now, shown: now.shown + 1 })),
      next.at - (last?.at ?? 0),
    )
    return () => clearTimeout(timer)
  }, [next, last, held])

  return {
    events,
    act: (action: Action) => setRun((now) => ({ ...now, actions: [...now.actions, action] })),
    restart: () => setRun((now) => ({ ...FRESH, fields: now.fields })),
  }
}
