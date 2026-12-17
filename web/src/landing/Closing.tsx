import { ArtPanel } from '../art/ArtPanel'
import { ButtonLink } from '../components/ButtonLink'
import { Section } from '../components/Section'
import './Closing.css'

export function Closing() {
  return (
    <Section labelledBy="closing-title">
      <ArtPanel art="pixels" className="closing">
        <div className="closing__card">
          <h2 id="closing-title">How many ways can your spec be read?</h2>
          <ButtonLink to="/new" kind="filled" arrow>
            Test a spec
          </ButtonLink>
        </div>
      </ArtPanel>
    </Section>
  )
}
