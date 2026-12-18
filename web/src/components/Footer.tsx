import { Link } from 'react-router'
import { CLARIFYGPT_URL, ANTHROPIC_URL, OPENMINION_URL, PLAN_URL, SOURCE_URL } from '../links'
import './Footer.css'

export function Footer() {
  return (
    <footer className="footer on-band">
      <div className="footer__inner">
        <div className="footer__brand">
          <p className="footer__logo">Anceps</p>
          <p>Latin for “two-headed, could go either way”. Say it AN-seps.</p>
        </div>
        <nav className="footer__group" aria-labelledby="footer-page">
          <h2 id="footer-page">On this page</h2>
          <ul>
            <li><Link to="/#split">The split</Link></li>
            <li><Link to="/#how">How it works</Link></li>
            <li><Link to="/#trust">Why trust it</Link></li>
            <li><Link to="/#limits">Limits</Link></li>
          </ul>
        </nav>
        <nav className="footer__group" aria-labelledby="footer-learn">
          <h2 id="footer-learn">Learn</h2>
          <ul>
            <li><Link to="/docs">Docs</Link></li>
            <li><Link to="/docs/how-it-works">How a run works</Link></li>
            <li><Link to="/docs/command-line">Command line</Link></li>
            <li><Link to="/docs/faq">Questions</Link></li>
          </ul>
        </nav>
        <nav className="footer__group" aria-labelledby="footer-project">
          <h2 id="footer-project">Project</h2>
          <ul>
            <li><a href={SOURCE_URL}>Source code</a></li>
            <li><a href={PLAN_URL}>Full plan</a></li>
            <li><Link to="/privacy">Privacy</Link></li>
            <li><Link to="/terms">Terms of service</Link></li>
          </ul>
        </nav>
        <nav className="footer__group" aria-labelledby="footer-credits">
          <h2 id="footer-credits">Credits</h2>
          <ul>
            <li><a href={OPENMINION_URL}>OpenMinion</a></li>
            <li><a href={ANTHROPIC_URL}>Claude</a></li>
            <li><a href={CLARIFYGPT_URL}>ClarifyGPT paper</a></li>
          </ul>
        </nav>
      </div>
      <p className="footer__end">Made for Cortensor Hackathon #5. MIT licence.</p>
    </footer>
  )
}
