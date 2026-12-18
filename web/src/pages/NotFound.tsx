import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ArtPanel } from '../art/ArtPanel'
import { ButtonLink } from '../components/ButtonLink'
import { Page } from '../components/Page'
import './Notice.css'

const WHERE = [
  { to: '/new', label: 'Test a spec', note: 'Paste a spec and see where builders disagree' },
  { to: '/replay', label: 'Watch a sample run', note: 'Step through a whole run, written by hand' },
  { to: '/docs', label: 'Read the docs', note: 'How it works, and how to read a report' },
]

/** The page for an address that is not a page. The server answers it with a real 404 status. */
export function NotFound({
  title = 'This page does not exist',
  children = 'Check the address, or pick one of these.',
}: {
  title?: string
  children?: ReactNode
}) {
  return (
    <Page>
      <ArtPanel art="pixels" className="notice">
        <div className="notice__card">
          <p className="notice__code">Error 404</p>
          <h1>{title}</h1>
          <p>{children}</p>
          <ul className="notice__links">
            {WHERE.map(({ to, label, note }) => (
              <li key={to}>
                <Link to={to}>
                  <span>{label}</span>
                  <small>{note}</small>
                </Link>
              </li>
            ))}
          </ul>
          <ButtonLink to="/" kind="filled">
            Go to the landing page
          </ButtonLink>
        </div>
      </ArtPanel>
    </Page>
  )
}
