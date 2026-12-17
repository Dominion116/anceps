import type { Split } from '../types'
import type { Builder, RunState } from './state'

/** The four builders of this round. Builders that gave the same answer sit together. */
export function BuilderList({ run, split }: { run: RunState; split: Split | null }) {
  const builders = run.builders.filter(({ round }) => round === run.round)
  if (builders.length === 0) return <p className="workbench__empty">The builders have not started yet.</p>

  const groups = split?.round === run.round ? split.groups : []
  const grouped = new Set(groups.flatMap((group) => group.builders))
  const others = builders.filter(({ name }) => !grouped.has(name))

  return (
    <>
      {groups.map((group) => (
        <div key={group.letter} className={`builder-group builder-group--${group.letter.toLowerCase()}`}>
          <h3>
            Reading {group.letter}: {group.answer}
          </h3>
          {builders
            .filter(({ name }) => group.builders.includes(name))
            .map((builder) => (
              <BuilderCard key={builder.name} builder={builder} />
            ))}
        </div>
      ))}
      {others.map((builder) => (
        <BuilderCard key={builder.name} builder={builder} />
      ))}
    </>
  )
}

const STATUS = { building: 'Writing…', ready: 'Ready', set_aside: 'Set aside' }

function BuilderCard({ builder }: { builder: Builder }) {
  return (
    <article className="builder" data-status={builder.status}>
      <div className="builder__head">
        <h4>Builder {builder.name}</h4>
        <code>{builder.model}</code>
        <span>{STATUS[builder.status]}</span>
      </div>
      {builder.reason ? <p className="builder__reason">{builder.reason}</p> : null}
      {builder.code ? (
        <details>
          <summary>What it assumed, and its program</summary>
          <ul>
            {builder.assumptions.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
          <pre tabIndex={0} aria-label={`Program from builder ${builder.name}`}>
            <code>{builder.code}</code>
          </pre>
        </details>
      ) : null}
    </article>
  )
}
