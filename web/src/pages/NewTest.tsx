import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { ButtonLink } from '../components/ButtonLink'
import { Page } from '../components/Page'
import { SampleNote } from '../run/parts'
import { SAMPLE_EXAMPLE, SAMPLE_FIELDS, SAMPLE_SPEC } from '../run/sample'
import { startSampleRun } from '../run/useSampleRun'
import type { Field } from '../types'
import './NewTest.css'

const WORD_LIMIT = 400
const MOST_EXAMPLES = 3

type Stage = 'write' | 'framing' | 'confirm'

export function NewTest() {
  const navigate = useNavigate()
  const [stage, setStage] = useState<Stage>('write')
  const [spec, setSpec] = useState('')
  const [examples, setExamples] = useState([''])
  const [fields, setFields] = useState(SAMPLE_FIELDS)

  useEffect(() => {
    if (stage !== 'framing') return
    const timer = setTimeout(() => setStage('confirm'), 1600)
    return () => clearTimeout(timer)
  }, [stage])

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
  onNext: () => void
}

type Problem = { field: 'spec' | 'examples' | 'way'; text: string }

function WriteSpec({ spec, examples, onSpec, onExamples, onNext }: WriteSpecProps) {
  const [problem, setProblem] = useState<Problem | null>(null)
  const specBox = useRef<HTMLTextAreaElement>(null)
  const exampleBox = useRef<HTMLTextAreaElement>(null)
  const words = spec.trim() ? spec.trim().split(/\s+/).length : 0

  function loadDemo() {
    onSpec(SAMPLE_SPEC)
    onExamples([SAMPLE_EXAMPLE])
    setProblem(null)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (words === 0) {
      setProblem({ field: 'spec', text: 'Paste your spec, or load the demo spec.' })
      return specBox.current?.focus()
    }
    if (words > WORD_LIMIT) {
      setProblem({ field: 'spec', text: `Shorten the spec by ${words - WORD_LIMIT} words. The limit is ${WORD_LIMIT}.` })
      return specBox.current?.focus()
    }
    if (!examples.some((example) => example.trim())) {
      setProblem({ field: 'examples', text: 'Add one worked example. It is how we spot a broken program.' })
      return exampleBox.current?.focus()
    }
    if (spec.trim() !== SAMPLE_SPEC) {
      setProblem({
        field: 'way',
        text: 'The sample run only works with the demo spec as written. Your own spec needs a live run, and those are not open yet.',
      })
      return
    }
    onNext()
  }

  return (
    <form className="new-test" onSubmit={submit} noValidate>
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
          onChange={(event) => onSpec(event.target.value)}
        />
        {problem?.field === 'spec' ? <FieldProblem id="spec-problem" text={problem.text} /> : null}
        <div id="spec-hint" className="field__hint">
          <span>In a live run, specs are sent to Anthropic's Claude models. Do not paste anything confidential.</span>
          <span className="new-test__count">
            {words} of {WORD_LIMIT} words
          </span>
        </div>
        <button type="button" className="button button--outline button--small new-test__inline" onClick={loadDemo}>
          Load the demo spec
        </button>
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
              onChange={(event) =>
                onExamples(examples.map((text, position) => (position === index ? event.target.value : text)))
              }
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

      <fieldset className="field">
        <legend className="field__label">How to run it</legend>
        <div className="ways">
          <label className="way">
            <input type="radio" name="way" defaultChecked />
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
          <label className="way way--closed">
            <input type="radio" name="way" disabled />
            <span>
              <strong>Our shared run</strong>
              Not open yet. There will be one a day for everyone.
            </span>
          </label>
        </div>
        {problem?.field === 'way' ? <FieldProblem id="way-problem" text={problem.text} /> : null}
      </fieldset>

      <div className="new-test__actions">
        <button type="submit" className="button button--filled">
          Find the fields
        </button>
        <ButtonLink to="/replay">Watch the sample replay</ButtonLink>
      </div>
    </form>
  )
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
