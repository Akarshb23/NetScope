import { useEffect, useState } from 'react'
import { demoSnapshot } from '../data/mockTelemetry'
import { request, standalone } from '../services/telemetryService'

export default function useTelemetry(seconds) {
  const [mode, setMode] = useState(
    standalone || new URLSearchParams(location.search).has('demo') ? 'demo' : 'live',
  )
  const [paused, setPaused] = useState(false)
  const [snapshot, setSnapshot] = useState(null)
  const [error, setError] = useState(false)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    if (paused) return
    let active = true,
      timer,
      controller
    async function poll() {
      if (document.hidden || !active) return
      const abort = new AbortController()
      controller = abort
      const timeout = setTimeout(() => abort.abort(), 6000)
      try {
        const sample = mode === 'demo' ? demoSnapshot() : await request('telemetry', null, abort.signal)
        if (!sample?.current || !sample.history?.length) throw new Error('Missing snapshot')
        if (active && controller === abort) {
          setSnapshot(sample)
          setError(false)
        }
      } catch {
        if (active && controller === abort) setError(true)
      } finally {
        clearTimeout(timeout)
        if (active && controller === abort) timer = setTimeout(poll, seconds * 1000)
      }
    }
    function cancel() {
      clearTimeout(timer)
      controller?.abort()
      controller = null
    }
    function visibility() {
      cancel()
      if (!document.hidden) poll()
    }
    poll()
    document.addEventListener('visibilitychange', visibility)
    return () => {
      active = false
      cancel()
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [seconds, mode, paused, retry])
  function changeSource(value) {
    if (mode !== value) setSnapshot(null)
    setMode(value)
    setError(false)
    setPaused(false)
    setRetry((n) => n + 1)
  }
  return { mode, paused, setPaused, changeSource, snapshot, error }
}
