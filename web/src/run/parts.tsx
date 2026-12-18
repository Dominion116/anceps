import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { SplitGroup, Step } from '../types'
import type { RunState, SplitStatus } from './state'
import { STATUS_TEXT } from './state'
import './parts.css'

export function SampleNote({ children, controls }: { children: ReactNode; controls?: ReactNode }) {
  return (
    <div className="sample-note">
      <p>
        <strong>Sample data</strong>
        <span>{children}</span>
      </p>
      {controls}
    </div>
  )
}

/** The same strip as the sample note, for a run that is real. */
export function LiveNote({ children, busy = false }: { children: ReactNode; busy?: boolean }) {
  return (
    <div className="sample-note">
      <p>
        {busy ? <span className="spinner" aria-hidden="true" /> : null}
        <span className="visually-hidden" role="status">
          {busy ? 'Working. Please wait.' : ''}
        </span>
        <strong>Live run</strong>
        <span>{children}</span>
      </p>
    </div>
  )
}

export function StatusBadge({ status }: { status: SplitStatus }) {
  return <span className={`status status--${status}`}>{STATUS_TEXT[status]}</span>
}

export function Answer({ group }: { group: SplitGroup }) {
  return (
    <div className={`answer answer--${group.letter.toLowerCase()}`}>
      <span className="answer__letter">
        <span className="visually-hidden">Reading </span>
        {group.letter}
      </span>
      <div>
        <p className="answer__value">{group.answer}</p>
        <p>{group.reading}</p>
        <p className="answer__who">
          {group.builders.length === 1 ? 'Builder' : 'Builders'} {group.builders.join(', ')}
        </p>
      </div>
    </div>
  )
}

const STEPS: { label: string; steps: Step[] }[] = [
  { label: 'Build', steps: ['created', 'framing', 'confirm_fields', 'building'] },
  { label: 'Compare', steps: ['probing', 'executing'] },
  { label: 'Explain', steps: ['reading'] },
  { label: 'Choose', steps: ['choosing'] },
  { label: 'Approve', steps: ['editing', 'approving'] },
]

const DOING: Record<Step, string> = {
  created: 'Getting ready',
  framing: 'Finding the input and output fields',
  confirm_fields: 'Waiting for you to confirm the fields',
  building: 'Four agents are writing their programs',
  probing: 'An agent is writing test inputs',
  executing: 'Running every program on every input',
  reading: 'An agent is finding the sentences responsible',
  choosing: 'Your turn: say what you meant',
  editing: 'An agent is writing clearer wording',
  approving: 'Your turn: approve or reject the wording',
  done: 'Finished',
}

export function describeStep(run: RunState) {
  return DOING[run.step]
}

export function Progress({ run }: { run: RunState }) {
  const done = run.step === 'done'
  /* In round 2 all five steps are behind us and only the recheck is left. */
  const current = run.round === 2 ? STEPS.length : STEPS.findIndex(({ steps }) => steps.includes(run.step))
  const labels = [...STEPS.map(({ label }) => label), 'Recheck']
  return (
    <ol className="progress" aria-label="Steps">
      {labels.map((label, index) => {
        const state = done || index < current ? 'past' : index === current ? 'now' : 'next'
        const skipped = done && run.round === 1 && label === 'Recheck'
        return (
          <li key={label} data-state={skipped ? 'next' : state} aria-current={state === 'now' ? 'step' : undefined}>
            {label}
            {skipped ? ' (not needed)' : null}
          </li>
        )
      })}
    </ol>
  )
}

interface TroubleProps {
  run: RunState
  onContinue: () => void
}

/** Waiting, queue, pause and failure. Each says what is happening and what to do next. */
export function Trouble({ run, onContinue }: TroubleProps) {
  if (run.failed) {
    return (
      <div className="trouble trouble--failed" role="alert">
        <div>
          <h2>{run.failed.what}</h2>
          <p>{run.failed.next}</p>
        </div>
        <button type="button" className="button button--filled button--small" onClick={onContinue}>
          Try this step again
        </button>
      </div>
    )
  }
  if (run.paused) {
    return (
      <div className="trouble" role="status">
        <div>
          <h2>This run is paused</h2>
          <p>{run.paused}</p>
        </div>
        <button type="button" className="button button--filled button--small" onClick={onContinue}>
          Continue the run
        </button>
      </div>
    )
  }
  if (run.wait) {
    const { reason, seconds, detail } = run.wait
    const title = {
      limit: 'Waiting for the rate limit to reset',
      queue: 'You are in the queue',
      waking: 'The server is waking up',
    }[reason]
    return (
      <div className="trouble">
        <div role="status">
          <h2>{title}</h2>
          <p>{detail}</p>
        </div>
        {seconds === null ? null : <Countdown key={reason} seconds={seconds} />}
      </div>
    )
  }
  return null
}

function Countdown({ seconds }: { seconds: number }) {
  const [left, setLeft] = useState(seconds)
  useEffect(() => {
    if (left <= 0) return
    const timer = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(timer)
  }, [left])
  return (
    <p className="trouble__count" role="timer">
      {left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Any moment now'}
    </p>
  )
}
