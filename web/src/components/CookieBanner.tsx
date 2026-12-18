import { useState } from 'react'
import { Link } from 'react-router'
import { noticeSeen, rememberNotice } from './storageNotice'
import './CookieBanner.css'

/**
 * Anceps sets no cookies, and keeps two small things in your browser. This says so,
 * once, and links to the privacy page. There is nothing to switch off, so one button.
 */
export function CookieBanner() {
  const [shown, setShown] = useState(() => !noticeSeen())
  if (!shown) return null

  const dismiss = () => {
    rememberNotice()
    setShown(false)
  }

  return (
    <section className="cookie" aria-labelledby="cookie-title">
      <h2 id="cookie-title" className="cookie__title">
        Cookies and storage
      </h2>
      <p>
        Anceps sets <strong>no cookies</strong> and has no ads, analytics or tracking. It keeps two small things in your
        browser so the site works: your sample run, until you close the tab, and that you have seen this notice.
      </p>
      <div className="cookie__actions">
        <button type="button" className="button button--filled button--small" onClick={dismiss}>
          Got it
        </button>
        <Link to="/privacy" className="cookie__link">
          Read the privacy page
        </Link>
      </div>
    </section>
  )
}
