import { useState } from 'react'
import { Iso } from '../art/Iso'
import type { IsoName } from '../art/Iso'
import { Section, SectionHeading } from '../components/Section'
import './Problem.css'

const PROBLEMS: { art: IsoName; title: string; text: string }[] = [
  {
    art: 'guess',
    title: 'Agents guess quietly',
    text: 'A coding agent picks one reading and builds it. It may never tell you there was another.',
  },
  {
    art: 'layers',
    title: 'Writers read past gaps',
    text: 'You know what you meant, so the sentence looks clear to you. The gap hides between the lines.',
  },
  {
    art: 'steps',
    title: 'Late answers cost more',
    text: 'A question is easy to settle in a spec. It is much harder to settle after customers have paid.',
  },
]

export function Problem() {
  const [active, setActive] = useState(2)

  return (
    <Section tone="band" labelledBy="problem-title">
      <SectionHeading id="problem-title" label="The problem" quiet="Nobody notices until customers do.">
        Two good developers can read the same spec and build different things.
      </SectionHeading>

      <ul className="problems">
        {PROBLEMS.map(({ art, title, text }, index) => (
          <li
            key={title}
            className="problem"
            data-active={index === active}
            onPointerEnter={() => setActive(index)}
            onPointerDown={() => setActive(index)}
          >
            <Iso name={art} />
            <div className="problem__copy">
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  )
}
