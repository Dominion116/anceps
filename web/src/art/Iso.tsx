import './Iso.css'

type Point = [number, number, number]

function project([x, y, z]: Point) {
  return `${((x - y) * 0.866).toFixed(2)},${((x + y) * 0.5 - z).toFixed(2)}`
}

interface BoxProps {
  at: Point
  size: Point
  solid?: boolean
  /** Which part of the drawing this is. The CSS moves each part on its own. */
  part?: string
}

function Box({ at: [x, y, z], size: [w, d, h], solid = false, part }: BoxProps) {
  const top: Point[] = [
    [x, y, z + h],
    [x + w, y, z + h],
    [x + w, y + d, z + h],
    [x, y + d, z + h],
  ]
  const left: Point[] = [
    [x, y + d, z],
    [x + w, y + d, z],
    [x + w, y + d, z + h],
    [x, y + d, z + h],
  ]
  const right: Point[] = [
    [x + w, y, z],
    [x + w, y + d, z],
    [x + w, y + d, z + h],
    [x + w, y, z + h],
  ]
  return (
    <g className={`iso__box ${solid ? 'iso__box--solid' : ''} ${part ? `iso__${part}` : ''}`}>
      <polygon className="iso__left" points={left.map(project).join(' ')} />
      <polygon className="iso__right" points={right.map(project).join(' ')} />
      <polygon className="iso__top" points={top.map(project).join(' ')} />
    </g>
  )
}

export type IsoName = 'guess' | 'layers' | 'steps'

/** Line drawings in three dimensions. They move when a parent has data-active="true". */
export function Iso({ name }: { name: IsoName }) {
  return (
    <svg className="iso" viewBox="-50 -62 100 100" aria-hidden="true" focusable="false">
      {name === 'guess' ? (
        <>
          <Box at={[-22, -22, 0]} size={[44, 44, 5]} />
          <Box at={[-17, -17, 5]} size={[14, 14, 14]} part="lift-2" />
          <Box at={[3, -17, 5]} size={[14, 14, 14]} part="lift-3" />
          <Box at={[-17, 3, 5]} size={[14, 14, 14]} part="lift-1" />
          <Box at={[3, 3, 5]} size={[14, 14, 14]} solid part="lift-4" />
        </>
      ) : null}
      {name === 'layers' ? (
        <>
          <Box at={[-22, -22, 0]} size={[44, 44, 4]} part="sink" />
          <Box at={[-22, -22, 6]} size={[44, 44, 4]} solid />
          <Box at={[-22, -22, 12]} size={[44, 44, 4]} part="rise" />
        </>
      ) : null}
      {name === 'steps' ? (
        <>
          <Box at={[-12, -24, 0]} size={[24, 12, 34]} solid part="rise" />
          <Box at={[-12, -12, 0]} size={[24, 12, 25]} />
          <Box at={[-12, 0, 0]} size={[24, 12, 16]} />
          <Box at={[-12, 12, 0]} size={[24, 12, 8]} />
        </>
      ) : null}
    </svg>
  )
}
