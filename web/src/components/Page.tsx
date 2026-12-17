import type { ReactNode } from 'react'
import { Footer } from './Footer'
import { Header } from './Header'

interface PageProps {
  /** A thin strip above the header. It scrolls away; the header stays. */
  banner?: ReactNode
  children: ReactNode
}

export function Page({ banner, children }: PageProps) {
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to the content
      </a>
      {banner}
      <Header />
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <Footer />
    </>
  )
}
