import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { ApiError, startRun } from '../api/client'
import { useLiveStatus } from '../api/useLiveStatus'
import type { LiveStatus } from '../api/useLiveStatus'
import { ButtonLink } from '../components/ButtonLink'
import { SkeletonText } from '../components/Skeleton'
import { Page } from '../components/Page'
import { LATE_FEES_EXAMPLE, LATE_FEES_SPEC } from '../run/specs'
import { WORD_LIMIT, checkSpecForm, countWords } from './validate'
import type { Problem } from './validate'
import './NewTest.css'

const MOST_EXAMPLES = 3

export function NewTest() {
  const navigate = useNavigate()
  const live = useLiveStatus()
  const [spec, setSpec] = useState('')
  const [examples, setExamples] = useState([''])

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

  return (
    <Page>
      <div className="app-page app-page--narrow">
        <WriteSpec
          spec={spec}
          examples={examples}
          onSpec={setSpec}
          onExamples={setExamples}
          live={live}
          onLive={startLive}
        />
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
}

function WriteSpec({ spec, examples, onSpec, onExamples, live, onLive }: WriteSpecProps) {
  const [problem, setProblem] = useState<Problem | null>(null)
  const [busy, setBusy] = useState(false)
  const specBox = useRef<HTMLTextAreaElement>(null)
  const exampleBox = useRef<HTMLTextAreaElement>(null)
  const words = countWords(spec)

  function loadSample() {
    onSpec(LATE_FEES_SPEC)
    onExamples([LATE_FEES_EXAMPLE])
    setProblem(null)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const found = checkSpecForm(spec, examples)
    if (found) {
      setProblem(found)
      return (found.field === 'spec' ? specBox : exampleBox).current?.focus()
    }
    setProblem(null)
    setBusy(true)
    const text = await onLive(spec, examples)
    setBusy(false)
    if (text) setProblem({ field: 'way', text })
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
          <button type="button" className="button button--outline button--small" onClick={loadSample}>
            Load the sample spec
          </button>
        </div>
        <p className="field__hint">
          The sample spec is a library late-fees rule. In our real test runs it showed one to three splits. A live run
          can still find fewer.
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
              checked={live === 'open'}
              readOnly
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
          {busy ? 'Starting the run' : 'Start the live run'}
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
