import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { ease } from './useCanvas'
import './Strands.css'

const START = 24
const END = 432
const MIDDLE = 110
const FIRST_SPLIT = 150

const STRANDS = [
  { name: 'A', reading: 'a', end: 34 },
  { name: 'B', reading: 'a', end: 84 },
  { name: 'C', reading: 'b', end: 136 },
  { name: 'D', reading: 'b', end: 186 },
] as const

/** Four lines that run together and then part. The pointer moves the place where they part. */
export function Strands() {
  const [split, setSplit] = useState(FIRST_SPLIT)
  const target = useRef(FIRST_SPLIT)
  const current = useRef(FIRST_SPLIT)
  const request = useRef(0)

  useEffect(() => () => cancelAnimationFrame(request.current), [])

  function step() {
    current.current = ease(current.current, target.current, 10, 0.016)
    const settled = Math.abs(current.current - target.current) < 0.3
    if (settled) current.current = target.current
    setSplit(current.current)
    request.current = settled ? 0 : requestAnimationFrame(step)
  }

  function moveTo(x: number) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    target.current = Math.min(Math.max(x, 60), 270)
    if (!request.current) request.current = requestAnimationFrame(step)
  }

  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    moveTo(((event.clientX - box.left) / box.width) * 480)
  }

  return (
    <svg
      className="strands"
      viewBox="0 0 480 220"
      aria-hidden="true"
      focusable="false"
      onPointerMove={onPointerMove}
      onPointerLeave={() => moveTo(FIRST_SPLIT)}
    >
      {STRANDS.map(({ name, reading, end }, index) => {
        const start = MIDDLE + (index - 1.5) * 5
        return (
          <g key={name} className={`strands__line strands__line--${reading}`}>
            <path d={`M${START} ${start}H${split}C${split + 70} ${start} ${split + 60} ${end} ${split + 130} ${end}H${END}`} />
            <circle cx={END + 14} cy={end} r="13" />
            <text x={END + 14} y={end + 4.5}>
              {name}
            </text>
          </g>
        )
      })}
      <text className="strands__mark" x={split} y={MIDDLE - 22}>
        ×
      </text>
    </svg>
  )
}
