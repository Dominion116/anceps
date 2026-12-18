import { Section, SectionHeading } from '../components/Section'
import { CLARIFYGPT_URL, ANTHROPIC_URL, OPENMINION_URL, SOURCE_URL } from '../links'
import './BuiltWith.css'

const ITEMS = [
  {
    name: 'OpenMinion 0.1',
    text: 'Runs every agent, keeps their sessions apart, and pauses for your approval.',
    link: 'Open the OpenMinion repository',
    href: OPENMINION_URL,
  },
  {
    name: 'Claude',
    text: 'Three Anthropic models do the work: Claude Sonnet 5.5, Claude Haiku 5.5 and Claude Haiku 4.5.',
    link: 'Read about Claude',
    href: ANTHROPIC_URL,
  },
  {
    name: 'ClarifyGPT',
    text: 'Earlier research that also compared several solutions and asked a question when they differed. It used the answer to write better code. We use it to write a better spec.',
    link: 'Read the ClarifyGPT paper',
    href: CLARIFYGPT_URL,
  },
  {
    name: 'Source and findings',
    text: 'The code is public under the MIT licence. Our notes on OpenMinion will go there too, once we have tested it.',
    link: 'Open the Anceps repository',
    href: SOURCE_URL,
  },
]

export function BuiltWith() {
  return (
    <Section id="built-with" labelledBy="built-title" tone="surface">
      <SectionHeading id="built-title" label="Built with" quiet="Here is whose.">
        We are building on other people’s work.
      </SectionHeading>
      <ul className="built">
        {ITEMS.map(({ name, text, link, href }) => (
          <li key={name}>
            <h3>{name}</h3>
            <p>{text}</p>
            <a href={href}>{link}</a>
          </li>
        ))}
      </ul>
    </Section>
  )
}
