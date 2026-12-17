import { useEffect, useRef } from 'react'

export interface Pointer {
  x: number
  y: number
  active: boolean
  /** Where the panel is in the window: 0 as it enters at the bottom, 1 as it leaves at the top. */
  travel: number
}

export interface Painter {
  /** Draw one frame. Return true while something is still moving. */
  frame: (seconds: number, pointer: Pointer) => boolean
  tap?: (x: number, y: number) => void
}

export interface Stage {
  canvas: HTMLCanvasElement
  context: CanvasRenderingContext2D
  width: number
  height: number
  /** True the first time the artwork is drawn, false after a resize. */
  first: boolean
  token: (name: string) => string
}

/**
 * Runs a canvas that fills its parent and reacts to the pointer over that parent.
 * It only draws while something moves, so it costs nothing at rest.
 * With reduced motion it draws once, settled, and ignores the pointer.
 */
export function useCanvas(create: (stage: Stage) => Painter) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const host = canvas?.parentElement
    const context = canvas?.getContext('2d')
    if (!canvas || !host || !context) return

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const pointer: Pointer = { x: 0, y: 0, active: false, travel: 0.5 }
    let painter: Painter | null = null
    let request = 0
    let last = 0
    let first = true

    const tick = (now: number) => {
      request = 0
      if (!painter) return
      if (reduced.matches) {
        painter.frame(60, { x: 0, y: 0, active: false, travel: 0.5 })
        return
      }
      const seconds = last ? Math.min((now - last) / 1000, 0.05) : 0.016
      last = now
      if (painter.frame(seconds, pointer)) request = requestAnimationFrame(tick)
      else last = 0
    }

    const wake = () => {
      if (!request) request = requestAnimationFrame(tick)
    }

    const locate = (event: PointerEvent) => {
      const box = host.getBoundingClientRect()
      pointer.x = event.clientX - box.left
      pointer.y = event.clientY - box.top
    }

    const onScroll = () => {
      if (reduced.matches) return
      const box = host.getBoundingClientRect()
      if (box.bottom < 0 || box.top > window.innerHeight) return
      pointer.travel = (window.innerHeight - box.top) / (window.innerHeight + box.height)
      wake()
    }

    const onMove = (event: PointerEvent) => {
      if (reduced.matches) return
      locate(event)
      pointer.active = true
      wake()
    }

    const onLeave = () => {
      pointer.active = false
      wake()
    }

    const onDown = (event: PointerEvent) => {
      if (reduced.matches) return
      locate(event)
      painter?.tap?.(pointer.x, pointer.y)
      wake()
    }

    const observer = new ResizeObserver(() => {
      const width = host.clientWidth
      const height = host.clientHeight
      if (!width || !height) return
      const styles = getComputedStyle(host)
      painter = create({
        canvas,
        context,
        width,
        height,
        first,
        token: (name) => styles.getPropertyValue(name).trim(),
      })
      first = false
      onScroll()
      wake()
    })

    observer.observe(host)
    window.addEventListener('scroll', onScroll, { passive: true })
    host.addEventListener('pointermove', onMove)
    host.addEventListener('pointerleave', onLeave)
    host.addEventListener('pointercancel', onLeave)
    host.addEventListener('pointerdown', onDown)
    void document.fonts.ready.then(wake)

    return () => {
      painter = null
      cancelAnimationFrame(request)
      observer.disconnect()
      window.removeEventListener('scroll', onScroll)
      host.removeEventListener('pointermove', onMove)
      host.removeEventListener('pointerleave', onLeave)
      host.removeEventListener('pointercancel', onLeave)
      host.removeEventListener('pointerdown', onDown)
    }
  }, [create])

  return ref
}

/** Move a value towards a target at a speed that does not depend on frame rate. */
export function ease(value: number, target: number, speed: number, seconds: number) {
  return value + (target - value) * (1 - Math.exp(-speed * seconds))
}

/** A repeatable number from 0 to 1 for a grid position. */
export function noise(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return n - Math.floor(n)
}
