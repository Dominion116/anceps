import { Section, SectionHeading } from '../components/Section'
import './Proof.css'

const MEASURES = ['Splits in round 1', 'Splits in round 2', 'Programs run', 'Inputs tried']

export function Proof() {
  return (
    <Section id="proof" labelledBy="proof-title" tone="surface">
      <SectionHeading
        id="proof-title"
        label="Proof"
        quiet="So there are no numbers yet."
        intro="These boxes fill in from the first full run with real models, whatever it finds."
      >
        No real run has finished.
      </SectionHeading>
      <dl className="proof">
        {MEASURES.map((name) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>
              <span aria-hidden="true">–</span>
              <span className="visually-hidden">No result yet</span>
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  )
}
