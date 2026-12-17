import { useState } from 'react'
import { Section, SectionHeading } from '../components/Section'
import { DEMO_SPEC } from './spec'
import './Split.css'

export function Split() {
  const [chosen, setChosen] = useState(0)
  const sentence = DEMO_SPEC[chosen]!

  return (
    <Section id="split" labelledBy="split-title" tone="surface">
      <SectionHeading
        id="split-title"
        label="The split"
        quiet="Read it again."
        intro="Pick a sentence from the demo spec to open it into two fair readings. We wrote this spec knowing it has gaps."
      >
        Every sentence here sounds finished.
      </SectionHeading>

      <div className="split">
        <ol className="split__spec" aria-label="Sentences in the demo spec">
          {DEMO_SPEC.map(({ text }, index) => (
            <li key={text}>
              <button
                type="button"
                className="split__sentence"
                aria-pressed={index === chosen}
                aria-controls="split-readings"
                onClick={() => setChosen(index)}
              >
                <span className="split__mark" aria-hidden="true">
                  ×
                </span>
                {text}
              </button>
            </li>
          ))}
        </ol>

        <div className="split__readings">
          <div id="split-readings" aria-live="polite">
            {/* The key restarts the opening movement for each sentence. */}
            <div key={chosen}>
              <p className="split__question">{sentence.question}</p>
              <Reading letter="A">{sentence.readings[0]}</Reading>
              <Reading letter="B">{sentence.readings[1]}</Reading>
            </div>
          </div>
          <p className="split__note">
            We wrote these questions by hand. They are not results. After the first real run, this section will show the
            splits the agents found, with the amount each reading charges.
          </p>
        </div>
      </div>
    </Section>
  )
}

function Reading({ letter, children }: { letter: 'A' | 'B'; children: string }) {
  return (
    <p className={`reading reading--${letter.toLowerCase()}`}>
      <span className="reading__letter">
        <span className="visually-hidden">Reading </span>
        {letter}
      </span>
      {children}
    </p>
  )
}
