import { useEffect, useState } from 'react'
import { configured, getHealth } from './client'

/** Is there a server, and is it taking live runs? */
export type LiveStatus = 'off' | 'checking' | 'open' | 'closed' | 'unreachable'

export function useLiveStatus(): LiveStatus {
  const [status, setStatus] = useState<LiveStatus>(configured() ? 'checking' : 'off')

  useEffect(() => {
    if (!configured()) return
    const stop = new AbortController()
    const timer = setTimeout(() => stop.abort(), 8000)
    getHealth({ signal: stop.signal })
      .then((health) => setStatus(health.liveRuns))
      .catch(() => setStatus('unreachable'))
      .finally(() => clearTimeout(timer))
    return () => {
      clearTimeout(timer)
      stop.abort()
    }
  }, [])

  return status
}
