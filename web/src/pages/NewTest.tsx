import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { ApiError, startRun } from '../api/client'
import { useLiveStatus } from '../api/useLiveStatus'
import type { LiveStatus } from '../api/useLiveStatus'
import { ButtonLink } from '../components/ButtonLink'
import { SkeletonText } from '../components/Skeleton'
import { Page } from '../components/Page'
import { SampleNote } from '../run/parts'
import { SAMPLE_EXAMPLE, SAMPLE_FIELDS, SAMPLE_SPEC } from '../run/sample'
import { LATE_FEES_EXAMPLE, LATE_FEES_SPEC } from '../run/specs'
import { startSampleRun } from '../run/useSampleRun'
import type { Field } from '../types'
import { WORD_LIMIT, checkSpecForm, countWords } from './validate'
import type { Problem } from './validate'
import './NewTest.css'

const MOST_EXAMPLES = 3

type Stage = 'write' | 'framing' | 'confirm'

export function NewTest() {
  const navigate = useNavigate()
  const live = useLiveStatus()
  const [stage, setStage] = useState<Stage>('write')
  const [spec, setSpec] = useState('')
  const [examples, setExamples] = useState([''])
  const [fields, setFields] = useState(SAMPLE_FIELDS)

  useEffect(() => {
    if (stage !== 'framing') return
    const timer = setTimeout(() => setStage('confirm'), 1600)
    return () => clearTimeout(timer)
  }, [stage])

  /** Starts a real run. Returns what went wrong, in plain words, or null. */
  async function startLive(text: string, written: string[]): Promise<string | null> {
    try {
      const { id, token } = await startRun(
        text.trim(),
        written.map((example) => example.trim()).filter(Boolean),
      )
      void navigate(`/run/${id}#${token}`)
      return null
    } catch (error) {
      return error instanceof ApiError ? error.message : 'The run could not be started. Try again.'
    }
  }

  function build() {
    startSampleRun(fields)
    void navigate('/run/sample')
  }

  return (
    <Page>
      <div className="app-page app-page--narrow">
        {stage === 'write' ? (
          <WriteSpec
            spec={spec}
            examples={examples}
            onSpec={setSpec}
            onExamples={setExamples}
            live={live}
            onLive={startLive}
            onNext={() => setStage('framing')}
          />
        ) : null}
        {stage === 'framing' ? (
          <div className="framing" role="status">
            <h1>Finding the fields</h1>
            <p>Reading the spec to list what goes in and what comes out. It does not settle any unclear rule.</p>
          </div>
        ) : null}
        {stage === 'confirm' ? (
          <ConfirmFields fields={fields} onFields={setFields} onBack={() => setStage('write')} onBuild={build} />
        ) : null}
      </div>
    </Page>
  )
}

interface WriteSpecProps {
  spec: string
  examples: string[]
  onSpec: (spec: string) => void
  onExamples: (examples: string[]) => void
  live: LiveStatus
  onLive: (spec: string, examples: string[]) => Promise<string | null>
  onNext: () => void
}

function WriteSpec({ spec, examples, onSpec, onExamples, live, onLive, onNext }: WriteSpecProps) {
  const [problem, setProblem] = useState<Problem | null>(null)
  const [way, setWay] = useState<'sample' | 'live'>('sample')
  const [busy, setBusy] = useState(false)
  const specBox = useRef<HTMLTextAreaElement>(null)
  const exampleBox = useRef<HTMLTextAreaElement>(null)
  const words = countWords(spec)

  function loadDemo() {
    onSpec(SAMPLE_SPEC)
    onExamples([SAMPLE_EXAMPLE])
    setProblem(null)
  }

  function loadLateFees() {
    onSpec(LATE_FEES_SPEC)
    onExamples([LATE_FEES_EXAMPLE])
    setProblem(null)
    if (live === 'open') setWay('live')
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const found = checkSpecForm(spec, examples)
    if (found) {
      setProblem(found)
      return (found.field === 'spec' ? specBox : exampleBox).current?.focus()
    }
    if (way === 'live') {
      setProblem(null)
      setBusy(true)
      const text = await onLive(spec, examples)
      setBusy(false)
      if (text) setProblem({ field: 'way', text })
      return
    }
    if (spec.trim() !== SAMPLE_SPEC) {
      setProblem({
        field: 'way',
        text:
          live === 'open'
            ? 'The sample run only works with the demo spec as written. Choose “Our shared run” to test your own spec.'
            : 'The sample run only works with the demo spec as written. Your own spec needs a live run, and those are not open yet.',
      })
      return
    }
    onNext()
  }

  return (
    <form className="new-test" onSubmit={(event) => void submit(event)} noValidate>
      <div>
        <h1>Test a spec</h1>
        <p>Use rules that turn one input into one output, such as prices, limits or eligibility.</p>
      </div>

      <div className="field">
        <label htmlFor="spec">Your spec</label>
        <textarea
          ref={specBox}
          id="spec"
          className="new-test__spec"
          rows={9}
          value={spec}
          aria-invalid={problem?.field === 'spec'}
          aria-describedby={problem?.field === 'spec' ? 'spec-problem spec-hint' : 'spec-hint'}
          onChange={(event) => {
            onSpec(event.target.value)
            if (problem?.field === 'spec') setProblem(null)
          }}
        />
        {problem?.field === 'spec' ? <FieldProblem id="spec-problem" text={problem.text} /> : null}
        <div id="spec-hint" className="field__hint">
          <span>
            In a live run, specs are sent to Anthropic's Claude models. Do not paste anything confidential.{' '}
            <Link to="/privacy">Privacy</Link>
          </span>
          <span
            className={words > WORD_LIMIT ? 'new-test__count new-test__count--over' : 'new-test__count'}
            aria-live={words > WORD_LIMIT ? 'polite' : 'off'}
          >
            {words} of {WORD_LIMIT} words{words > WORD_LIMIT ? `, ${words - WORD_LIMIT} too many` : ''}
          </span>
        </div>
        <div className="new-test__loaders">
          <button type="button" className="button button--outline button--small" onClick={loadDemo}>
            Load the demo spec
          </button>
          <button type="button" className="button button--outline button--small" onClick={loadLateFees}>
            Load a spec that shows splits
          </button>
        </div>
        <p className="field__hint">
          The demo spec is for the sample run. The library late-fees spec is for a live run: in our real test runs it
          showed one to three splits. A live run can still find fewer.
        </p>
      </div>

      <fieldset className="field">
        <legend className="field__label">Worked examples</legend>
        <p className="field__hint">Describe a case and its right answer in plain words. A program that gets one wrong is set aside.</p>
        {examples.map((example, index) => (
          <div key={index} className="new-test__example">
            <textarea
              ref={index === 0 ? exampleBox : undefined}
              rows={2}
              value={example}
              aria-label={`Worked example ${index + 1}`}
              aria-invalid={index === 0 && problem?.field === 'examples'}
              aria-describedby={index === 0 && problem?.field === 'examples' ? 'examples-problem' : undefined}
              onChange={(event) => {
                onExamples(examples.map((text, position) => (position === index ? event.target.value : text)))
                if (problem?.field === 'examples') setProblem(null)
              }}
            />
            {examples.length > 1 ? (
              <button
                type="button"
                className="button button--outline button--small"
                aria-label={`Remove worked example ${index + 1}`}
                onClick={() => onExamples(examples.filter((_, position) => position !== index))}
              >
                Remove
              </button>
            ) : null}
          </div>
        ))}
        {problem?.field === 'examples' ? <FieldProblem id="examples-problem" text={problem.text} /> : null}
        {examples.length < MOST_EXAMPLES ? (
          <button
            type="button"
            className="button button--outline button--small new-test__inline"
            onClick={() => onExamples([...examples, ''])}
          >
            Add another example
          </button>
        ) : null}
      </fieldset>

      <fieldset className="field" aria-describedby={problem?.field === 'way' ? 'way-problem' : undefined}>
        <legend className="field__label">How to run it</legend>
        <div className="ways">
          <label className="way">
            <input type="radio" name="way" checked={way === 'sample'} onChange={() => {
                setWay('sample')
                setProblem((now) => (now?.field === 'way' ? null : now))
              }} />
            <span>
              <strong>Sample run</strong>
              Try every screen with the demo spec. The answers are written by hand. No key needed.
            </span>
          </label>
          <label className="way way--closed">
            <input type="radio" name="way" disabled />
            <span>
              <strong>Your own Anthropic key</strong>
              Not open yet. It will use your own Anthropic account.
            </span>
          </label>
          <label className={live === 'open' ? 'way' : 'way way--closed'}>
            <input
              type="radio"
              name="way"
              disabled={live !== 'open'}
              checked={way === 'live'}
              onChange={() => {
                setWay('live')
                setProblem((now) => (now?.field === 'way' ? null : now))
              }}
            />
            <span>
              <strong>Our shared run</strong>
              {live === 'checking' ? (
                <>
                  <span className="visually-hidden">Checking whether it is open.</span>
                  <SkeletonText lines={2} />
                </>
              ) : (
                liveText(live)
              )}
            </span>
          </label>
        </div>
        {problem?.field === 'way' ? <FieldProblem id="way-problem" text={problem.text} /> : null}
      </fieldset>

      <div className="new-test__actions">
        <button type="submit" className="button button--filled" disabled={busy}>
          {busy ? 'Starting the run' : way === 'live' ? 'Start the live run' : 'Find the fields'}
        </button>
        <ButtonLink to="/replay">Watch the sample replay</ButtonLink>
      </div>
    </form>
  )
}

function liveText(live: LiveStatus): string {
  switch (live) {
    case 'open':
      return 'Real Claude models, paid for by us. There is one a day for everyone, so it may already be taken. It takes a few minutes, and you answer the questions as they come.'
    case 'checking':
      return 'Checking whether it is open.'
    case 'unreachable':
      return 'The server did not answer. It may be waking up. Reload this page in a minute.'
    default:
      return 'Not open yet. There will be one a day for everyone.'
  }
}

function FieldProblem({ id, text }: { id: string; text: string }) {
  return (
    <p id={id} className="field__problem" role="alert">
      {text}
    </p>
  )
}

interface ConfirmFieldsProps {
  fields: Field[]
  onFields: (fields: Field[]) => void
  onBack: () => void
  onBuild: () => void
}

function ConfirmFields({ fields, onFields, onBack, onBuild }: ConfirmFieldsProps) {
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => title.current?.focus(), [])

  function rename(name: string, meaning: string) {
    onFields(fields.map((field) => (field.name === name ? { ...field, meaning } : field)))
  }

  return (
    <>
      <SampleNote>These fields were written by hand for the demo spec.</SampleNote>
      <div>
        <h1 ref={title} tabIndex={-1}>
          Check the fields
        </h1>
        <p>Every program uses the same inputs and outputs, so their answers can be compared. Change a description if it is wrong.</p>
      </div>
      {(['input', 'output'] as const).map((side) => (
        <section key={side} className="fields" aria-labelledby={`fields-${side}`}>
          <h2 id={`fields-${side}`}>{side === 'input' ? 'What goes in' : 'What comes out'}</h2>
          {fields
            .filter((field) => field.side === side)
            .map((field) => (
              <div key={field.name} className="field fields__row">
                <label htmlFor={`field-${field.name}`}>
                  <code>{field.name}</code>
                  <span>{field.type}</span>
                </label>
                <input
                  id={`field-${field.name}`}
                  type="text"
                  maxLength={120}
                  autoComplete="off"
                  value={field.meaning}
                  onChange={(event) => rename(field.name, event.target.value)}
                />
              </div>
            ))}
        </section>
      ))}
      <div className="new-test__actions">
        <button type="button" className="button button--filled" onClick={onBuild}>
          Start the sample run
        </button>
        <button type="button" className="button button--outline" onClick={onBack}>
          Go back to the spec
        </button>
      </div>
    </>
  )
}
