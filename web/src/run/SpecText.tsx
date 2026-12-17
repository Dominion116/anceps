import { splitWords } from './state'
import type { RunState } from './state'

interface SpecTextProps {
  run: RunState
  selected?: string | null
  onSelect?: (id: string) => void
}

interface Mark {
  id: string
  number: number
  start: number
  end: number
}

/** The spec as plain text, with each unclear sentence marked by a × and its number. */
export function SpecText({ run, selected = null, onSelect }: SpecTextProps) {
  const marks: Mark[] = []
  const unmarked: { id: string; number: number }[] = []

  run.splits.forEach((split, index) => {
    const words = splitWords(run, split)
    const start = words ? run.spec.indexOf(words) : -1
    const end = start + (words?.length ?? 0)
    const overlaps = marks.some((mark) => start < mark.end && end > mark.start)
    if (start === -1 || overlaps) unmarked.push({ id: split.id, number: index + 1 })
    else marks.push({ id: split.id, number: index + 1, start, end })
  })
  marks.sort((a, b) => a.start - b.start)

  const pieces = []
  let position = 0
  for (const { id, number, start, end } of marks) {
    const words = run.spec.slice(start, end)
    pieces.push(run.spec.slice(position, start))
    pieces.push(
      onSelect ? (
        <a
          key={id}
          href="#split-panel-title"
          className="spec-mark"
          aria-current={id === selected ? 'true' : undefined}
          onClick={(event) => {
            event.preventDefault()
            onSelect(id)
          }}
        >
          {words}
          <sup>
            <span aria-hidden="true">×</span>
            <span className="visually-hidden"> Split </span>
            {number}
          </sup>
        </a>
      ) : (
        <mark key={id} className="spec-mark">
          {words}
        </mark>
      ),
    )
    position = end
  }
  pieces.push(run.spec.slice(position))

  return (
    <>
      <p className="spec-text">{pieces}</p>
      {onSelect && unmarked.length > 0 ? (
        <ul className="spec-missing">
          {unmarked.map(({ id, number }) => (
            <li key={id}>
              <button type="button" onClick={() => onSelect(id)}>
                × Split {number}: no sentence covers this
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  )
}
