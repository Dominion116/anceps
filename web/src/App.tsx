import { useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router'
import { Docs } from './docs/Docs'
import { Landing } from './landing/Landing'
import { Privacy, Terms } from './legal/Legal'
import { NewTest } from './pages/NewTest'
import { Notice } from './pages/Notice'
import { Replay } from './pages/Replay'
import { Report } from './pages/Report'
import { Run } from './pages/Run'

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
        <Route path="/new" element={<NewTest />} />
        <Route path="/run/:id" element={<Run />} />
        <Route path="/run/:id/report" element={<Report />} />
        <Route path="/replay" element={<Replay />} />
        <Route path="/docs" element={<Docs />} />
        <Route path="/docs/:slug" element={<Docs />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route
          path="*"
          element={<Notice title="This page does not exist">Check the address, or go back to the start.</Notice>}
        />
      </Routes>
    </>
  )
}
