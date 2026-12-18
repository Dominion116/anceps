import { ArtCard, ArtPanel } from '../art/ArtPanel'
import { ButtonLink } from '../components/ButtonLink'
import { Section } from '../components/Section'
import { REPLAY_LABEL } from '../links'
import { DEMO_SPEC } from './spec'
import './Hero.css'

const PARTS = ['OpenMinion', 'Claude', 'QuickJS', 'FastAPI', 'SQLite', 'React']

export function Hero() {
  return (
    <>
      <Section labelledBy="hero-title" className="hero">
        <div className="hero__copy">
          <h1 id="hero-title">Your spec says one thing. Four agents heard different things.</h1>
          <p className="hero__lead">
            Anceps has four AI agents build the same spec without seeing each other. Where their programs disagree, it
            finds the sentence responsible and helps you fix it.
          </p>
          <div id="hero-actions" className="hero__actions">
            <ButtonLink to="/replay">{REPLAY_LABEL}</ButtonLink>
            <ButtonLink to="/new" kind="filled" arrow>
              Test a spec
            </ButtonLink>
          </div>
        </div>

        <ArtPanel art="pixels" className="hero__art">
          <ArtCard title="Checkout and refunds" tag="Demo spec">
            <div className="hero__spec">
              <p>{DEMO_SPEC.map(({ text }) => text).join(' ')}</p>
              <p className="hero__spec-foot">4 builders, 3 models, 1 spec</p>
            </div>
          </ArtCard>
        </ArtPanel>
      </Section>

      <Section className="parts" labelledBy="parts-title">
        <h2 id="parts-title" className="parts__title">
          Being built with
        </h2>
        <ul className="parts__list">
          {PARTS.map((part) => (
            <li key={part}>{part}</li>
          ))}
        </ul>
      </Section>
    </>
  )
}
