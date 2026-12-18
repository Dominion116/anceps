import { useEffect, useState } from 'react'
import { ButtonLink } from './ButtonLink'
import './StickyCta.css'

/**
 * On a phone, a bar at the bottom of the screen with the main action, once the buttons at the top
 * of the page have scrolled away. Nothing shows on a wide screen, where the header holds it.
 */
export function StickyCta({ watch }: { watch: string }) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const target = document.getElementById(watch)
    if (!target || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry) setVisible(!entry.isIntersecting && entry.boundingClientRect.top < 0)
    })
    observer.observe(target)
    return () => observer.disconnect()
  }, [watch])

  /* Lets the cookie notice and the footer make room for the bar. */
  useEffect(() => {
    document.documentElement.dataset.stickyCta = visible ? 'on' : 'off'
    return () => {
      delete document.documentElement.dataset.stickyCta
    }
  }, [visible])

  return (
    <div className={visible ? 'sticky-cta sticky-cta--on' : 'sticky-cta'} inert={!visible}>
      <p>Find where your spec splits.</p>
      <ButtonLink to="/new" kind="filled" arrow>
        Test a spec
      </ButtonLink>
    </div>
  )
}
