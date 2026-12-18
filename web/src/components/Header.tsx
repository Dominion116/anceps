import { Link } from 'react-router'
import { CLARIFYGPT_URL, OPENMINION_URL, PLAN_URL, REPLAY_LABEL, SOURCE_URL } from '../links'
import { ButtonLink } from './ButtonLink'
import { useDisclosure } from './useDisclosure'
import './Header.css'

const SECTIONS = [
  { label: 'The split', to: '/#split' },
  { label: 'How it works', to: '/#how' },
  { label: 'Why trust it', to: '/#trust' },
  { label: 'Limits', to: '/#limits' },
  { label: 'Docs', to: '/docs' },
]

const PROJECT = [
  { label: 'Source code', note: 'The public repository', href: SOURCE_URL },
  { label: 'Full plan', note: 'What we are building, and why', href: PLAN_URL },
  { label: 'OpenMinion', note: 'The agent runtime we use', href: OPENMINION_URL },
  { label: 'ClarifyGPT paper', note: 'Earlier work with a similar idea', href: CLARIFYGPT_URL },
]

export function Header() {
  const project = useDisclosure<HTMLDivElement>()
  const menu = useDisclosure<HTMLElement>()

  return (
    <header className="header" ref={menu.box}>
      <div className="header__bar">
        <Link to="/" className="header__logo" aria-label="Anceps, home" onClick={menu.close}>
          Anceps
        </Link>

        <nav className="header__nav" aria-label="Main">
          <ul className="header__links">
            {SECTIONS.map(({ label, to }) => (
              <li key={to}>
                <Link to={to} className="header__link">
                  {label}
                </Link>
              </li>
            ))}
            <li>
              <div className="header__project" ref={project.box}>
                <button
                  ref={project.button}
                  type="button"
                  className="header__link"
                  aria-expanded={project.open}
                  aria-controls="project-menu"
                  onClick={project.toggle}
                >
                  Project
                  <Chevron />
                </button>
                <ul id="project-menu" className="header__dropdown" hidden={!project.open}>
                  {PROJECT.map(({ label, note, href }) => (
                    <li key={href}>
                      <a href={href} onClick={project.close}>
                        <span>{label}</span>
                        <small>{note}</small>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          </ul>
        </nav>

        <div className="header__actions">
          <ButtonLink to="/replay" size="small">
            {REPLAY_LABEL}
          </ButtonLink>
          <ButtonLink to="/new" size="small" kind="filled">
            Test a spec
          </ButtonLink>
        </div>

        <button
          ref={menu.button}
          type="button"
          className="header__menu-button"
          aria-expanded={menu.open}
          aria-controls="mobile-menu"
          onClick={menu.toggle}
        >
          {menu.open ? 'Close' : 'Menu'}
          <span className="header__bars" aria-hidden="true" />
        </button>
      </div>

      <nav id="mobile-menu" className="mobile-menu" aria-label="Main" hidden={!menu.open}>
        <ul>
          {SECTIONS.map(({ label, to }) => (
            <li key={to}>
              <Link to={to} onClick={menu.close}>
                {label}
              </Link>
            </li>
          ))}
        </ul>
        <p className="mobile-menu__group">Project</p>
        <ul>
          {PROJECT.map(({ label, href }) => (
            <li key={href}>
              <a href={href} onClick={menu.close}>
                {label}
              </a>
            </li>
          ))}
        </ul>
        <div className="mobile-menu__actions">
          <ButtonLink to="/replay" onClick={menu.close}>
            {REPLAY_LABEL}
          </ButtonLink>
          <ButtonLink to="/new" kind="filled" onClick={menu.close}>
            Test a spec
          </ButtonLink>
        </div>
      </nav>
    </header>
  )
}

function Chevron() {
  return (
    <svg className="header__chevron" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
      <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  )
}
