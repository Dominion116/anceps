import { useLayoutEffect } from 'react'

const GLIDE = 'cubic-bezier(0.16, 1, 0.3, 1)'
const SWEEP = 'cubic-bezier(0.77, 0, 0.175, 1)'

interface Part {
  /** Elements inside the scene. Leave out to move the scene itself. */
  select?: string
  frames: Keyframe[]
  duration: number
  delay?: number
  /** Wait between one matching element and the next. */
  stagger?: number
  easing?: string
}

interface Scene {
  /** The parts of a scene start when this element scrolls into view. */
  trigger: string
  parts: Part[]
}

/* One keyframe means "from here to wherever the element normally sits". */
const rise = (distance: number): Keyframe[] => [{ opacity: 0, transform: `translateY(${distance}px)` }]
const slide = (distance: number): Keyframe[] => [{ opacity: 0, transform: `translateX(${distance}px)` }]
const tip: Keyframe[] = [
  { opacity: 0, transform: 'perspective(1200px) translateY(90px) rotateX(-32deg) scale(0.9)' },
]
const turn: Keyframe[] = [{ opacity: 0, transform: 'perspective(1000px) translateY(48px) rotateY(-28deg)' }]
const unveil: Keyframe[] = [
  { opacity: 0, clipPath: 'inset(0% 0% 100% 0%)', transform: 'translateY(48px) skewY(2.5deg)' },
  { opacity: 1, clipPath: 'inset(-20% -5% -20% -5%)', transform: 'none' },
]
const wipe = (from: string): Keyframe[] => [{ clipPath: from }, { clipPath: 'inset(0% 0% 0% 0%)' }]

const SCENES: Scene[] = [
  {
    trigger: '.header__bar',
    parts: [
      {
        select: '.header__logo, .header__links > li, .header__actions > *, .header__menu-button',
        frames: rise(-28),
        duration: 700,
        stagger: 50,
      },
    ],
  },
  {
    trigger: '.hero__copy',
    parts: [
      { select: 'h1', frames: unveil, duration: 1100, delay: 100 },
      {
        select: '.hero__lead',
        frames: [{ opacity: 0, filter: 'blur(8px)', transform: 'translateY(28px)' }],
        duration: 900,
        delay: 350,
      },
      { select: '.hero__actions > *', frames: rise(32), duration: 800, delay: 500, stagger: 90 },
    ],
  },
  {
    trigger: '.hero__art',
    parts: [
      { select: '.art-panel__canvas', frames: wipe('inset(48% 0% 48% 0%)'), duration: 1200, delay: 250, easing: SWEEP },
      { select: '.art-card', frames: tip, duration: 1300, delay: 750 },
      { select: '.hero__spec > *', frames: rise(24), duration: 800, delay: 1050, stagger: 140 },
    ],
  },
  {
    trigger: '.parts',
    parts: [
      { select: '.parts__title', frames: slide(-32), duration: 700 },
      { select: '.parts__list li', frames: rise(36), duration: 800, stagger: 70 },
    ],
  },
  {
    trigger: '.section-heading',
    parts: [
      { select: '.label', frames: [{ opacity: 0, transform: 'translateX(-24px) skewX(-14deg)' }], duration: 700 },
      { select: 'h2', frames: unveil, duration: 1000, delay: 80 },
      { select: '.section-heading__quiet', frames: [{ opacity: 0 }], duration: 900, delay: 550 },
      { select: '.section-heading__intro', frames: rise(24), duration: 800, delay: 300 },
    ],
  },
  {
    trigger: '.problem',
    parts: [
      { select: '.iso__box', frames: rise(-46), duration: 900, delay: 150, stagger: 90 },
      {
        select: '.iso polygon',
        frames: [{ strokeDasharray: '0 160' }, { strokeDasharray: '160 0' }],
        duration: 1300,
        delay: 150,
        stagger: 40,
        easing: SWEEP,
      },
      { select: '.problem__copy > *', frames: rise(36), duration: 800, delay: 300, stagger: 90 },
    ],
  },
  {
    trigger: '.split__spec',
    parts: [{ select: 'li', frames: slide(-56), duration: 900, stagger: 90 }],
  },
  {
    trigger: '.split__readings',
    parts: [{ select: ':scope > *', frames: turn, duration: 1000, delay: 250, stagger: 140 }],
  },
  {
    trigger: '.step__copy',
    parts: [{ select: ':scope > *', frames: rise(44), duration: 900, stagger: 100 }],
  },
  {
    trigger: '.step:nth-child(odd) .step__art',
    parts: [{ select: '.art-panel__canvas', frames: wipe('inset(0% 0% 0% 100%)'), duration: 1100, easing: SWEEP }],
  },
  {
    trigger: '.step:nth-child(even) .step__art',
    parts: [{ select: '.art-panel__canvas', frames: wipe('inset(0% 100% 0% 0%)'), duration: 1100, easing: SWEEP }],
  },
  {
    trigger: '.step__art',
    parts: [
      { select: '.art-card', frames: tip, duration: 1200, delay: 300 },
      { select: '.rows > *, .choice__option', frames: slide(40), duration: 800, delay: 650, stagger: 90 },
      { select: '.strands', frames: wipe('inset(0% 100% 0% 0%)'), duration: 1500, delay: 650, easing: SWEEP },
    ],
  },
  {
    trigger: '.proof > div',
    parts: [{ select: ':scope > *', frames: turn, duration: 900, stagger: 120 }],
  },
  {
    trigger: '.trust__list li',
    parts: [{ select: ':scope > *', frames: slide(64), duration: 900, stagger: 90 }],
  },
  {
    trigger: '.limits > div',
    parts: [{ select: 'h3, li', frames: rise(40), duration: 850, stagger: 80 }],
  },
  {
    trigger: '.built li',
    parts: [{ select: ':scope > *', frames: rise(44), duration: 900, stagger: 110 }],
  },
  {
    trigger: '.closing',
    parts: [
      { select: '.art-panel__canvas', frames: wipe('inset(0% 50% 0% 50%)'), duration: 1200, easing: SWEEP },
      { select: '.closing__card', frames: tip, duration: 1200, delay: 400 },
      { select: '.closing__card > *', frames: rise(32), duration: 800, delay: 750, stagger: 120 },
    ],
  },
  {
    trigger: '.footer__inner > *',
    parts: [{ frames: rise(36), duration: 900 }],
  },
]

/**
 * Plays each scene once, as it scrolls into view.
 * The starting positions exist only inside these animations, so without them
 * (reduced motion, or an old browser) the page is simply in its finished state.
 */
export function useMotion() {
  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (!('IntersectionObserver' in window) || !Element.prototype.animate) return

    const waiting = new Map<Element, Animation[]>()

    for (const { trigger, parts } of SCENES) {
      for (const scene of document.querySelectorAll(trigger)) {
        /* Neighbours in a row follow each other. Stacked on a phone, they do not wait. */
        const column = (scene.getBoundingClientRect().left / window.innerWidth) * 260
        const animations = waiting.get(scene) ?? []
        for (const { select, frames, duration, delay = 0, stagger = 0, easing = GLIDE } of parts) {
          const targets = select ? scene.querySelectorAll(select) : [scene]
          targets.forEach((target, index) => {
            const animation = target.animate(frames, {
              duration,
              delay: column + delay + index * stagger,
              easing,
              fill: 'backwards',
            })
            animation.pause()
            animations.push(animation)
          })
        }
        waiting.set(scene, animations)
      }
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting, boundingClientRect } of entries) {
          /* Also play what a jump down the page has already passed. */
          if (!isIntersecting && boundingClientRect.top > 0) continue
          waiting.get(target)?.forEach((animation) => animation.play())
          observer.unobserve(target)
        }
      },
      { rootMargin: '0px 0px -10% 0px' },
    )
    for (const scene of waiting.keys()) observer.observe(scene)

    return () => {
      observer.disconnect()
      for (const animations of waiting.values()) for (const animation of animations) animation.cancel()
    }
  }, [])
}
