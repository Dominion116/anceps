import { Link } from 'react-router'
import './Button.css'

interface ButtonLinkProps {
  to: string
  kind?: 'filled' | 'outline' | 'light'
  size?: 'small' | 'large'
  arrow?: boolean
  onClick?: () => void
  children: string
}

export function ButtonLink({ to, kind = 'outline', size = 'large', arrow = false, onClick, children }: ButtonLinkProps) {
  return (
    <Link to={to} onClick={onClick} className={`button button--${kind} button--${size}`}>
      {arrow ? <DottedArrow /> : null}
      {children}
    </Link>
  )
}

export function DottedArrow() {
  return (
    <svg className="dotted-arrow" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <g fill="currentColor">
        <rect x="1" y="7" width="2" height="2" />
        <rect x="4" y="7" width="2" height="2" />
        <rect x="7" y="7" width="2" height="2" />
        <rect x="8" y="1" width="2" height="2" />
        <rect x="11" y="4" width="2" height="2" />
        <rect x="13" y="7" width="2" height="2" />
        <rect x="11" y="10" width="2" height="2" />
        <rect x="8" y="13" width="2" height="2" />
      </g>
    </svg>
  )
}
