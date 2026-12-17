import type { ReactNode } from 'react'
import './Section.css'

interface SectionProps {
  id?: string
  tone?: 'light' | 'surface' | 'band'
  labelledBy?: string
  className?: string
  children: ReactNode
}

/** A page section inside the dashed frame lines that run down the page. */
export function Section({ id, tone = 'light', labelledBy, className = '', children }: SectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={`section section--${tone} ${tone === 'band' ? 'on-band' : ''}`}
    >
      <div className={`section__frame ${className}`}>{children}</div>
    </section>
  )
}

interface SectionHeadingProps {
  id: string
  label?: string
  /** The second part of the heading, shown more quietly. */
  quiet?: string
  align?: 'centre' | 'start'
  intro?: string
  children: ReactNode
}

export function SectionHeading({ id, label, quiet, align = 'centre', intro, children }: SectionHeadingProps) {
  return (
    <div className={`section-heading section-heading--${align}`}>
      {label ? <Label>{label}</Label> : null}
      <h2 id={id}>
        {children}
        {quiet ? <span className="section-heading__quiet"> {quiet}</span> : null}
      </h2>
      {intro ? <p className="section-heading__intro">{intro}</p> : null}
    </div>
  )
}

export function Label({ children }: { children: string }) {
  return (
    <p className="label">
      <span className="label__flag" aria-hidden="true" />
      {children}
    </p>
  )
}
