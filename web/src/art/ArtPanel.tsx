import type { PointerEvent, ReactNode } from 'react'
import { ease, noise, useCanvas } from './useCanvas'
import type { Painter, Stage } from './useCanvas'
import './ArtPanel.css'

type Colour = [number, number, number]

const CELL = 24
const RAMP = ['--art-1', '--art-2', '--art-3', '--art-4', '--art-5', '--art-6']

/** The canvas turns any solid CSS colour into #rrggbb, so a shortened value still works. */
function readColour(context: CanvasRenderingContext2D, colour: string): Colour {
  context.fillStyle = colour
  const value = Number.parseInt(String(context.fillStyle).slice(1), 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

function mix(ramp: Colour[], position: number): Colour {
  const scaled = Math.min(Math.max(position, 0), 1) * (ramp.length - 1)
  const index = Math.min(Math.floor(scaled), ramp.length - 2)
  const from = ramp[index]!
  const to = ramp[index + 1]!
  const part = scaled - index
  return [
    from[0] + (to[0] - from[0]) * part,
    from[1] + (to[1] - from[1]) * part,
    from[2] + (to[2] - from[2]) * part,
  ]
}

/** Blue squares that flow as the page scrolls, brighten under the pointer and send out a ring when pressed. */
function createPixels({ canvas, context, width, height, first, token }: Stage): Painter {
  const columns = Math.max(Math.round(width / CELL), 8)
  const rows = Math.max(Math.round(height / CELL), 6)
  canvas.width = columns
  canvas.height = rows

  const ramp = RAMP.map((name) => readColour(context, token(name)))
  const image = context.createImageData(columns, rows)
  const heat = new Float32Array(columns * rows)
  const base = new Float32Array(columns * rows)
  const rings: { x: number; y: number; age: number }[] = []
  let intro = first ? 0 : 1
  let flow: number | null = null

  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      const block = (noise(Math.floor(x / 5), Math.floor(y / 4)) - 0.5) * 0.34
      const cell = (noise(x + 31, y + 17) - 0.5) * 0.08
      base[y * columns + x] = 0.4 + block + cell
    }
  }

  return {
    tap(x, y) {
      rings.push({ x: (x / width) * columns, y: (y / height) * rows, age: 0 })
      if (rings.length > 3) rings.shift()
    },
    frame(seconds, pointer) {
      let moving = false
      const px = (pointer.x / width) * columns
      const py = (pointer.y / height) * rows

      if (intro < 1) {
        intro = Math.min(intro + seconds / 0.9, 1)
        moving = intro < 1
      }
      const goal = (pointer.travel - 0.5) * 5
      flow = flow === null ? goal : ease(flow, goal, 5, seconds)
      if (Math.abs(flow - goal) > 0.004) moving = true

      for (const ring of rings) ring.age += seconds
      while (rings[0] && rings[0].age > 1.1) rings.shift()
      if (rings.length) moving = true

      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < columns; x += 1) {
          const index = y * columns + x
          let target = 0
          if (pointer.active) {
            const distance = (x + 0.5 - px) ** 2 + (y + 0.5 - py) ** 2
            target = Math.exp(-distance / 11) * 0.5
          }
          for (const ring of rings) {
            const gap = Math.hypot(x + 0.5 - ring.x, y + 0.5 - ring.y) - ring.age * 26
            target += Math.exp(-(gap * gap) / 3) * 0.45 * (1 - ring.age / 1.1)
          }
          const before = heat[index]!
          const after = ease(before, target, target > before ? 16 : 2.6, seconds)
          heat[index] = after
          if (Math.abs(after - target) > 0.006) moving = true

          /* On load the squares settle into place from left to right. */
          const local = Math.min(Math.max(intro * 2 - x / columns, 0), 1)
          const u = x / columns
          const v = y / rows
          const waves =
            0.24 * Math.sin(u * 6.4 + v * 2.2 + 0.6 + flow) + 0.2 * Math.cos(v * 4.4 - u * 5.2 + flow * 1.4)
          const settled = 0.25 + (base[index]! + waves - 0.25) * local
          const colour = mix(ramp, settled + after)
          const offset = index * 4
          image.data[offset] = colour[0]
          image.data[offset + 1] = colour[1]
          image.data[offset + 2] = colour[2]
          image.data[offset + 3] = 255
        }
      }
      context.putImageData(image, 0, 0)
      return moving
    },
  }
}

const GLYPHS = 'abefjkmnxyzMOXYZIJ0183&?!+-~:;|{}()^'
const GLYPH_CELL = 28

/**
 * A field of characters. The ones near the pointer turn into the × that marks a split.
 * Scrolling sweeps a band of × across the panel.
 */
function createGlyphs({ canvas, context, width, height, token }: Stage): Painter {
  const scale = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)

  const columns = Math.ceil(width / GLYPH_CELL)
  const rows = Math.ceil(height / GLYPH_CELL)
  const heat = new Float32Array(columns * rows)
  const quiet = token('--art-glyph')
  const bright = token('--color-on-band')
  const font = token('--font-mono')

  return {
    frame(seconds, pointer) {
      let moving = false
      context.setTransform(scale, 0, 0, scale, 0, 0)
      context.clearRect(0, 0, width, height)
      context.font = `500 14px ${font}`
      context.textAlign = 'center'
      context.textBaseline = 'middle'

      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < columns; x += 1) {
          const index = y * columns + x
          const cx = x * GLYPH_CELL + GLYPH_CELL / 2
          const cy = y * GLYPH_CELL + GLYPH_CELL / 2
          const distance = pointer.active ? Math.hypot(cx - pointer.x, cy - pointer.y) : Infinity
          const near = distance < 92 ? 1 - distance / 130 : 0
          const along = (x / columns + y / rows) / 2
          const band = Math.exp(-((along - (pointer.travel * 1.6 - 0.3)) ** 2) / 0.006) * 0.75
          const target = Math.max(near, band)
          const before = heat[index]!
          const after = ease(before, target, target > before ? 14 : 2.4, seconds)
          heat[index] = after
          if (Math.abs(after - target) > 0.01) moving = true

          const split = after > 0.22
          const glyph = GLYPHS[Math.floor(noise(x, y) * GLYPHS.length)] ?? '+'
          context.globalAlpha = split ? 0.45 + after * 0.55 : 0.35 + noise(y, x) * 0.65
          context.fillStyle = split ? bright : quiet
          context.fillText(split ? '×' : glyph, cx, cy)
        }
      }
      context.globalAlpha = 1
      return moving
    },
  }
}

interface ArtPanelProps {
  art: 'pixels' | 'glyphs'
  className?: string
  children: ReactNode
}

/** A blue panel with moving artwork behind its content. The artwork is decoration only. */
export function ArtPanel({ art, className = '', children }: ArtPanelProps) {
  const ref = useCanvas(art === 'pixels' ? createPixels : createGlyphs)

  /* The card leans towards a mouse. The CSS does the moving. */
  function lean(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse') return
    const panel = event.currentTarget
    const box = panel.getBoundingClientRect()
    panel.style.setProperty('--lean-x', ((event.clientX - box.left) / box.width - 0.5).toFixed(3))
    panel.style.setProperty('--lean-y', ((event.clientY - box.top) / box.height - 0.5).toFixed(3))
  }

  function settle(event: PointerEvent<HTMLDivElement>) {
    event.currentTarget.style.removeProperty('--lean-x')
    event.currentTarget.style.removeProperty('--lean-y')
  }

  return (
    <div className={`art-panel art-panel--${art} ${className}`} onPointerMove={lean} onPointerLeave={settle}>
      <canvas ref={ref} className="art-panel__canvas" aria-hidden="true" />
      <div className="art-panel__content">{children}</div>
    </div>
  )
}

interface ArtCardProps {
  title: string
  tag?: string
  children: ReactNode
}

/** A white card inside a see-through frame, as it sits on an art panel. */
export function ArtCard({ title, tag, children }: ArtCardProps) {
  return (
    <div className="art-card">
      <div className="art-card__inner">
        <div className="art-card__head">
          <p className="art-card__title">{title}</p>
          {tag ? <span className="art-card__tag">{tag}</span> : null}
        </div>
        {children}
      </div>
    </div>
  )
}
