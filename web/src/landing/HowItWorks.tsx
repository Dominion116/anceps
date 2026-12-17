import { useState } from 'react'
import type { ReactNode } from 'react'
import { ArtCard, ArtPanel } from '../art/ArtPanel'
import { Strands } from '../art/Strands'
import { Label, Section, SectionHeading } from '../components/Section'
import '../components/Button.css'
import './HowItWorks.css'

export function HowItWorks() {
  return (
    <Section id="how" labelledBy="how-title">
      <SectionHeading id="how-title" label="How it works">
        Build it four times, compare the answers, and fix the sentence that split them.
      </SectionHeading>

      <div className="steps">
        <Step
          label="1. Build"
          title="Four agents, one spec, no talking"
          text="Each agent starts in its own new session and writes a small program. None of them can see the others, the test inputs or anything found earlier."
        >
          <ArtCard title="Builders" tag="Sample screen">
            <Builders />
          </ArtCard>
        </Step>
        <Step
          label="2. Compare"
          title="The programs show the gap"
          text="Ordinary code runs every program on the same inputs. When the answers part, that is a fact you can repeat, not a model’s opinion."
        >
          <ArtCard title="Same input, four programs" tag="Drawing, not a result">
            <Strands />
          </ArtCard>
        </Step>
        <Step
          label="3. Choose"
          title="You say what you meant"
          text="Pick a reading and an agent suggests clearer wording. Nothing in your spec changes until you approve it. Try it here."
        >
          <ArtCard title="Does day 30 count?" tag="Sample screen">
            <Choice />
          </ArtCard>
        </Step>
        <Step
          label="4. Recheck"
          title="New agents test the fix"
          text="Four new builders start from the corrected spec. They are not told what changed. The report says whether your answer held, even when it did not."
        >
          <ArtCard title="Round 2" tag="Sample screen">
            <Recheck />
          </ArtCard>
        </Step>
      </div>
    </Section>
  )
}

interface StepProps {
  label: string
  title: string
  text: string
  children: ReactNode
}

function Step({ label, title, text, children }: StepProps) {
  return (
    <div className="step">
      <div className="step__copy">
        <Label>{label}</Label>
        <h3>{title}</h3>
        <p className="step__text">{text}</p>
      </div>
      <ArtPanel art="glyphs" className="step__art">
        {children}
      </ArtPanel>
    </div>
  )
}

const BUILDERS = [
  { name: 'A', model: 'gpt-oss-120b' },
  { name: 'B', model: 'gpt-oss-20b' },
  { name: 'C', model: 'qwen3.8-27b' },
  { name: 'D', model: 'gpt-oss-20b' },
]

function Builders() {
  return (
    <ul className="rows">
      {BUILDERS.map(({ name, model }) => (
        <li key={name}>
          <span>Builder {name}</span>
          <code>{model}</code>
          <span className="rows__end">Own session</span>
        </li>
      ))}
    </ul>
  )
}

const RECHECK = [
  { name: 'Builders', value: 'Four new sessions' },
  { name: 'Told what changed', value: 'No' },
  { name: 'Inputs', value: 'The old ones, plus new ones' },
  { name: 'Your answer held', value: 'Not run yet' },
]

function Recheck() {
  return (
    <dl className="rows">
      {RECHECK.map(({ name, value }) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd className="rows__end">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

const ORIGINAL = 'within 30 days'

const ANSWERS = [
  { letter: 'A', text: 'Yes, day 30 counts', wording: 'up to and including day 30' },
  { letter: 'B', text: 'No, day 29 is the last day', wording: 'before day 30' },
]

type Decision = 'open' | 'approved' | 'rejected'

function Choice() {
  const [letter, setLetter] = useState<string | null>(null)
  const [decision, setDecision] = useState<Decision>('open')
  const answer = ANSWERS.find((item) => item.letter === letter)

  function pick(next: string) {
    setLetter(next)
    setDecision('open')
  }

  return (
    <div className="choice">
      <fieldset>
        <legend className="visually-hidden">Does day 30 count?</legend>
        {ANSWERS.map((item) => (
          <label key={item.letter} className={`choice__option choice__option--${item.letter.toLowerCase()}`}>
            <input
              type="radio"
              name="day-30"
              checked={item.letter === letter}
              onChange={() => pick(item.letter)}
            />
            <span className="choice__letter">{item.letter}</span>
            {item.text}
          </label>
        ))}
      </fieldset>

      <div className="choice__result" aria-live="polite">
        {answer ? (
          <>
            <p className="choice__wording">
              A customer who returns an item <Wording decision={decision} suggested={answer.wording} /> gets back what
              they paid for it.
            </p>
            <Decide decision={decision} onDecide={setDecision} />
          </>
        ) : (
          <p className="choice__status">Pick an answer to see suggested wording.</p>
        )}
      </div>
    </div>
  )
}

function Wording({ decision, suggested }: { decision: Decision; suggested: string }) {
  if (decision === 'approved') return <>{suggested}</>
  if (decision === 'rejected') return <>{ORIGINAL}</>
  return (
    <>
      <del>{ORIGINAL}</del> <ins>{suggested}</ins>
    </>
  )
}

function Decide({ decision, onDecide }: { decision: Decision; onDecide: (next: Decision) => void }) {
  if (decision === 'open') {
    return (
      <div className="choice__actions">
        <button type="button" className="button button--outline button--small" onClick={() => onDecide('rejected')}>
          Reject wording
        </button>
        <button type="button" className="button button--filled button--small" onClick={() => onDecide('approved')}>
          Approve wording
        </button>
      </div>
    )
  }
  return (
    <>
      <p className="choice__status">
        {decision === 'approved'
          ? 'Approved. New builders would start from this wording.'
          : 'Rejected. Your spec stays as it was.'}
      </p>
      <div className="choice__actions">
        <button type="button" className="button button--outline button--small" onClick={() => onDecide('open')} autoFocus>
          Change decision
        </button>
      </div>
    </>
  )
}
