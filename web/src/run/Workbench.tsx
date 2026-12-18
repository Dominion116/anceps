import { useState } from 'react'
import type { ReactNode } from 'react'
import type { Split } from '../types'
import { BuilderList } from './BuilderList'
import { Progress, StatusBadge, Trouble, describeStep } from './parts'
import type { Action } from './sample'
import { SpecText } from './SpecText'
import { SplitPanel } from './SplitPanel'
import { openEdit, splitStatus } from './state'
import type { RunState } from './state'
import './Workbench.css'

type Area = 'spec' | 'split' | 'builders'

const AREAS: { area: Area; label: string }[] = [
  { area: 'spec', label: 'Spec' },
  { area: 'split', label: 'Splits' },
  { area: 'builders', label: 'Builders' },
]

interface WorkbenchProps {
  run: RunState
  title: string
  /** Leave out to show the run without letting anyone change it. */
  onAction?: (action: Action) => void
  onContinue?: () => void
  actions?: ReactNode
}

export function Workbench({ run, title, onAction, onContinue = () => {}, actions }: WorkbenchProps) {
  const [area, setArea] = useState<Area>('split')
  const [picked, setPicked] = useState<string | null>(null)

  const edit = openEdit(run)
  const selected =
    run.splits.find(({ id }) => id === picked) ??
    run.splits.find(({ id }) => id === edit?.splitId) ??
    run.splits.find((split) => splitStatus(run, split) === 'open') ??
    run.splits.at(-1)

  const spec = run.splits.filter(({ kind }) => kind !== 'mistake')
  const settled = spec.filter((split) => splitStatus(run, split) === 'held').length

  function select(id: string) {
    setPicked(id)
    setArea('split')
  }

  function act(action: Action) {
    /* Let go of the selection so the next thing that needs an answer comes up. */
    setPicked(null)
    onAction?.(action)
  }

  return (
    <div className="workbench">
      <div className="workbench__top">
        <div>
          <h1>{title}</h1>
          <p role="status">
            Round {run.round}. {describeStep(run)}.
          </p>
        </div>
        <dl className="workbench__counts">
          <div>
            <dt>Splits open</dt>
            <dd>{spec.length - settled}</dd>
          </div>
          <div>
            <dt>Settled</dt>
            <dd>{settled}</dd>
          </div>
          <div>
            <dt>Model usage</dt>
            <dd>{describeUsage(run)}</dd>
          </div>
        </dl>
        {actions}
      </div>

      <Progress run={run} />
      <Trouble run={run} onContinue={onContinue} />

      <div className="workbench__tabs" role="group" aria-label="Show">
        {AREAS.map(({ area: name, label }) => (
          <button key={name} type="button" aria-pressed={area === name} onClick={() => setArea(name)}>
            {label}
          </button>
        ))}
      </div>

      <div className="workbench__areas" data-area={area}>
        <section className="workbench__spec" aria-labelledby="spec-title">
          <h2 id="spec-title">{run.spec === run.originalSpec ? 'The spec' : 'The spec, as changed'}</h2>
          <SpecText run={run} selected={selected?.id ?? null} onSelect={select} />
          <h3>Worked example</h3>
          {run.examples.map((example) => (
            <p key={example}>{example}</p>
          ))}
        </section>

        <section className="workbench__split" aria-labelledby="split-panel-title">
          <h2 id="split-panel-title">Splits</h2>
          {run.splits.length > 0 ? (
            <SplitList run={run} selected={selected?.id ?? null} onSelect={select} />
          ) : null}
          {selected ? (
            <SplitPanel key={`${selected.id}-${edit?.id ?? ''}`} run={run} split={selected} onAction={onAction ? act : undefined} />
          ) : (
            <NoSplits run={run} />
          )}
        </section>

        <section className="workbench__builders" aria-labelledby="builders-title">
          <h2 id="builders-title">Builders, round {run.round}</h2>
          <BuilderList run={run} split={selected ?? null} />
        </section>
      </div>
    </div>
  )
}

function SplitList({ run, selected, onSelect }: { run: RunState; selected: string | null; onSelect: (id: string) => void }) {
  return (
    <ul className="split-list">
      {run.splits.map((split: Split, index) => (
        <li key={split.id}>
          <button type="button" aria-pressed={split.id === selected} onClick={() => onSelect(split.id)}>
            <span>
              Split {index + 1}
              {split.round === 2 ? ', new in round 2' : ''}
            </span>
            <StatusBadge status={splitStatus(run, split)} />
          </button>
        </li>
      ))}
    </ul>
  )
}

function NoSplits({ run }: { run: RunState }) {
  const result = run.results[run.round]
  if (run.step === 'done' && result) {
    return (
      <p className="workbench__empty">
        No splits found on {result.inputs} inputs with {result.programs} programs. That does not prove the spec is
        clear.
      </p>
    )
  }
  return (
    <p className="workbench__empty">
      No splits yet. They appear here when the programs give different answers to the same input.
    </p>
  )
}

function describeUsage(run: RunState) {
  if (run.usage.length === 0) return 'None yet'
  const requests = run.usage.reduce<number | null>(
    (sum, item) => (sum === null || item.requests === null ? null : sum + item.requests),
    0,
  )
  return requests === null ? 'Not reported' : `${requests} requests`
}
