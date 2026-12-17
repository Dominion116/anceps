import type { ReactNode } from 'react'
import { ArtPanel } from '../art/ArtPanel'
import { ButtonLink } from '../components/ButtonLink'
import { Page } from '../components/Page'
import './Notice.css'

/** A plain page for something that is missing or not built yet. */
export function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Page>
      <ArtPanel art="pixels" className="notice">
        <div className="notice__card">
          <h1>{title}</h1>
          <p>{children}</p>
          <ButtonLink to="/" kind="filled">
            Go to the landing page
          </ButtonLink>
        </div>
      </ArtPanel>
    </Page>
  )
}
