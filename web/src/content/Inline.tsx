import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router'

/**
 * Inline writing in a block: `code`, **bold** and [a link](/page or https://address).
 * Nothing else, so a page cannot carry markup we did not plan for.
 */
const PIECES = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g

export function Inline({ text }: { text: string }) {
  const nodes: ReactNode[] = []
  text.split(PIECES).forEach((piece, index) => {
    if (piece.startsWith('`') && piece.endsWith('`') && piece.length > 2) {
      nodes.push(<code key={index}>{piece.slice(1, -1)}</code>)
      return
    }
    if (piece.startsWith('**') && piece.endsWith('**') && piece.length > 4) {
      nodes.push(<strong key={index}>{piece.slice(2, -2)}</strong>)
      return
    }
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(piece)
    if (link) {
      const [, label, target] = link
      nodes.push(
        target!.startsWith('/') ? (
          <Link key={index} to={target!}>
            {label}
          </Link>
        ) : (
          <a key={index} href={target} rel="noreferrer">
            {label}
          </a>
        ),
      )
      return
    }
    nodes.push(<Fragment key={index}>{piece}</Fragment>)
  })
  return <>{nodes}</>
}
