import { useEffect, useMemo, useState } from 'react'
import type { RunEvent } from '../types'

/* A person's thinking time is not recorded, so the replay rests here instead. */
const READING_TIME: Partial<Record<RunEvent['type'], number>> = {
  choice_made: 2200,
  edit_decided: 2600,
}
const LONGEST_WAIT = 4000

/** Plays a finished list of events. */
export function useReplay(all: RunEvent[]) {
  const [shown, setShown] = useState(2)
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState(1)
  const events = useMemo(() => all.slice(0, shown), [all, shown])
  const finished = shown >= all.length

  useEffect(() => {
    const next = all[shown]
    if (!playing || !next) return
    const gap = next.at - (all[shown - 1]?.at ?? 0)
    const wait = Math.max(Math.min(gap, LONGEST_WAIT), READING_TIME[next.type] ?? 0) / speed
    const timer = setTimeout(() => setShown((count) => count + 1), wait)
    return () => clearTimeout(timer)
  }, [all, shown, playing, speed])

  function nextStep() {
    const index = all.findIndex((event, position) => position >= shown && event.type === 'step_changed')
    setShown(index === -1 ? all.length : index + 1)
  }

  function restart() {
    setShown(2)
    setPlaying(true)
  }

  return { events, finished, playing, setPlaying, speed, setSpeed, nextStep, restart }
}
