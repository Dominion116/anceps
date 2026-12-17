import { useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router'
import { Landing } from './landing/Landing'
import { Notice } from './pages/Notice'

/** Go to the #section in the address, or to the top of a new page. */
function ScrollToHash() {
  const { pathname, hash, key } = useLocation()

  useEffect(() => {
    const target = hash ? document.getElementById(hash.slice(1)) : null
    if (target) target.scrollIntoView()
    else window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, hash, key])

  return null
}

export function App() {
  return (
    <>
      <ScrollToHash />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route
          path="/new"
          element={
            <Notice title="Testing a spec is not ready yet">
              This screen is the next part of the build. Until then, the landing page explains how a test works.
            </Notice>
          }
        />
        <Route
          path="/replay"
          element={
            <Notice title="There is no real run to watch yet">
              A recording appears here after the first full run with real models. We will not show a made-up one.
            </Notice>
          }
        />
        <Route
          path="*"
          element={<Notice title="This page does not exist">Check the address, or go back to the start.</Notice>}
        />
      </Routes>
    </>
  )
}
