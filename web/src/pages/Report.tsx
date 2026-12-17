import { useMemo, useState } from 'react'
import { useParams } from 'react-router'
import { ButtonLink } from '../components/ButtonLink'
import { Page } from '../components/Page'
import { Answer, SampleNote, StatusBadge } from '../run/parts'
import { SpecText } from '../run/SpecText'
import { readRun, splitStatus } from '../run/state'
import type { RunState } from '../run/state'
import { readSampleRun } from '../run/useSampleRun'
import type { Split } from '../types'
import { Notice } from './Notice'
import './Report.css'

export function Report() {
  const { id } = useParams()
  const run = useMemo(() => readRun(readSampleRun()), [])

  if (id !== 'sample') {
    return (
      <Notice title="We cannot find that report">
        Runs on real models are not open yet, so there is nothing at this address.
      </Notice>
    )
  }

  return (
    <Page>
      <div className="app-page app-page--narrow report">
        <SampleNote>We wrote this run by hand. These are not results from agents.</SampleNote>
        {run.step === 'done' ? (
          <FinishedReport run={run} />
        ) : (
          <>
            <h1>This run is not finished</h1>
            <p>The report is ready once every split has an answer and the fixes have been checked.</p>
            <div>
              <ButtonLink to="/run/sample" kind="filled">
                Go to the run
              </ButtonLink>
            </div>
          </>
        )}
      </div>
    </Page>
  )
}

function FinishedReport({ run }: { run: RunState }) {
  const isSettled = (split: Split) => splitStatus(run, split) === 'held'
  const settled = run.splits.filter(isSettled)
  const open = run.splits.filter((split) => !isSettled(split) && split.kind !== 'mistake')
  const mistakes = run.splits.filter(({ kind }) => kind === 'mistake')
  const aside = run.builders.filter(({ status }) => status === 'set_aside')
  const models = [...new Set(run.builders.map(({ model }) => model))]

  return (
    <>
      <div>
        <h1>{summarise(settled.length, open.length)}</h1>
        <p>“Settled” means the new programs agreed on your answer for the input that showed the split. It does not prove the whole spec is clear.</p>
      </div>

      <section aria-labelledby="report-spec">
        <h2 id="report-spec">{run.spec === run.originalSpec ? 'Your spec, unchanged' : 'The corrected spec'}</h2>
        <div className="report__spec">
          <SpecText run={run} />
        </div>
        <SpecActions text={run.spec} />
      </section>

      <section aria-labelledby="report-rounds">
        <h2 id="report-rounds">What was run</h2>
        <table>
          <thead>
            <tr>
              <th scope="col">Round</th>
              <th scope="col">Splits</th>
              <th scope="col">Programs</th>
              <th scope="col">Inputs</th>
            </tr>
          </thead>
          <tbody>
            {([1, 2] as const).map((round) => {
              const result = run.results[round]
              return (
                <tr key={round}>
                  <th scope="row">{round}</th>
                  {result ? (
                    <>
                      <td>{result.splits}</td>
                      <td>{result.programs}</td>
                      <td>{result.inputs}</td>
                    </>
                  ) : (
                    <td colSpan={3}>Not run, because the spec did not change</td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </section>

      <SplitGroupSection title="Still open" splits={open} run={run} empty="Nothing is still open from these inputs." />
      <SplitGroupSection title="Settled" splits={settled} run={run} empty="No split was settled in this run." />
      {mistakes.length > 0 ? <SplitGroupSection title="Mistakes by programs" splits={mistakes} run={run} empty="" /> : null}

      <section aria-labelledby="report-aside">
        <h2 id="report-aside">Programs set aside</h2>
        {aside.length === 0 ? (
          <p>None. Every program passed your worked example.</p>
        ) : (
          <ul className="report__list">
            {aside.map(({ round, name, reason }) => (
              <li key={`${round}-${name}`}>
                Builder {name}, round {round}. {reason}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="report-usage">
        <h2 id="report-usage">Models and usage</h2>
        <dl className="report__facts">
          <div>
            <dt>Planned models</dt>
            <dd>{models.join(', ')}</dd>
          </div>
          <div>
            <dt>Requests and tokens</dt>
            <dd>None. No model was called for this sample.</dd>
          </div>
        </dl>
      </section>

      <div className="new-test__actions">
        <ButtonLink to="/run/sample">Go back to the run</ButtonLink>
        <ButtonLink to="/new" kind="filled">
          Test a spec
        </ButtonLink>
      </div>
    </>
  )
}

function summarise(settled: number, open: number) {
  if (settled + open === 0) return 'No splits found on these inputs'
  return `${settled} ${settled === 1 ? 'split' : 'splits'} settled, ${open} still open`
}

function SplitGroupSection({ title, splits, run, empty }: { title: string; splits: Split[]; run: RunState; empty: string }) {
  const id = `report-${title.toLowerCase().replaceAll(' ', '-')}`
  return (
    <section aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {splits.length === 0 ? <p>{empty}</p> : null}
      {splits.map((split) => (
        <SplitReport key={split.id} split={split} run={run} />
      ))}
    </section>
  )
}

function SplitReport({ split, run }: { split: Split; run: RunState }) {
  const choice = run.choices[split.id]
  return (
    <article className="report__split">
      <div className="report__split-head">
        <h3>{split.question}</h3>
        <StatusBadge status={splitStatus(run, split)} />
      </div>
      <p>{split.quote ? `“${split.quote}”` : 'No sentence in the spec covers this.'}</p>
      <p>
        <strong>Input:</strong> {split.input}
      </p>
      <div className="report__answers">
        {split.groups.map((group) => (
          <Answer key={group.letter} group={group} />
        ))}
      </div>
      <p>
        <strong>Your choice:</strong>{' '}
        {choice?.reading ? `Reading ${choice.reading}` : choice?.words ? `Your own sentence: “${choice.words}”` : 'None yet'}
      </p>
    </article>
  )
}

function SpecActions({ text }: { text: string }) {
  const [message, setMessage] = useState('')

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setMessage('Copied.')
    } catch {
      setMessage('Your browser blocked copying. Download the spec instead.')
    }
  }

  function download() {
    const address = URL.createObjectURL(new Blob([`${text}\n`], { type: 'text/plain' }))
    const link = document.createElement('a')
    link.href = address
    link.download = 'spec.txt'
    link.click()
    setTimeout(() => URL.revokeObjectURL(address), 1000)
    setMessage('Saved as spec.txt.')
  }

  return (
    <div className="new-test__actions report__actions">
      <button type="button" className="button button--outline button--small" onClick={copy}>
        Copy the spec
      </button>
      <button type="button" className="button button--outline button--small" onClick={download}>
        Download the spec
      </button>
      <p role="status">{message}</p>
    </div>
  )
}
