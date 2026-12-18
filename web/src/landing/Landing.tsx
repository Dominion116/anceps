import { CookieBanner } from '../components/CookieBanner'
import { Page } from '../components/Page'
import { StickyCta } from '../components/StickyCta'
import { Announcement } from './Announcement'
import { BuiltWith } from './BuiltWith'
import { Closing } from './Closing'
import { Hero } from './Hero'
import { HowItWorks } from './HowItWorks'
import { Limits } from './Limits'
import { Problem } from './Problem'
import { Proof } from './Proof'
import { Split } from './Split'
import { Trust } from './Trust'
import { useMotion } from './useMotion'

export function Landing() {
  useMotion()

  return (
    <>
      <Page banner={<Announcement />}>
        <Hero />
        <Problem />
        <Split />
        <HowItWorks />
        <Proof />
        <Trust />
        <Limits />
        <BuiltWith />
        <Closing />
      </Page>
      <StickyCta watch="hero-actions" />
      <CookieBanner />
    </>
  )
}
