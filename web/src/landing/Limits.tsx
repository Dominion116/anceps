import { Section, SectionHeading } from '../components/Section'
import './Limits.css'

const MEANS = [
  'The programs gave the same answer on every input we tried.',
  'The report tells you how many programs and inputs that was.',
]

const DOES_NOT_MEAN = [
  'Your spec is clear. Models share habits and can all make the same wrong guess.',
  'Every case was tried. An input we missed could still split the programs.',
  'The programs are ready to use. They are evidence, and we throw them away.',
]

export function Limits() {
  return (
    <Section id="limits" labelledBy="limits-title">
      <SectionHeading
        id="limits-title"
        label="Limits"
        intro="Anceps works on rules that turn one input into one output. It does not handle specs that need a network, files, a clock, randomness or a user interface."
      >
        What “no splits found” really tells you
      </SectionHeading>
      <div className="limits">
        <div>
          <h3>It means</h3>
          <ul>
            {MEANS.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3>It does not mean</h3>
          <ul>
            {DOES_NOT_MEAN.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  )
}
