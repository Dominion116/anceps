import { Section, SectionHeading } from '../components/Section'
import './Trust.css'

const CHECKS = [
  {
    title: 'Programs are run',
    text: 'Every split comes with an input and the different answers it produced. You can run the same programs and see the same thing.',
  },
  {
    title: 'Quotes are checked',
    text: 'When an agent blames a sentence, code checks that the sentence is in your spec, word for word. A false quote is thrown out.',
  },
  {
    title: 'Fixes are tested again',
    text: 'New programs have to give the answer you chose, on the same input that caused the split. If they do not, the report says so.',
  },
  {
    title: 'Programs stay in a sandbox',
    text: 'They run in QuickJS inside your own browser, with no network, storage or page access. They never run directly on our server.',
  },
]

export function Trust() {
  return (
    <Section id="trust" tone="band" labelledBy="trust-title" className="trust">
      <SectionHeading id="trust-title" label="Why trust it" quiet="Code checks the work." align="start">
        You do not have to take a model’s word for it.
      </SectionHeading>
      <ul className="trust__list">
        {CHECKS.map(({ title, text }) => (
          <li key={title}>
            <h3>{title}</h3>
            <p>{text}</p>
          </li>
        ))}
      </ul>
    </Section>
  )
}
