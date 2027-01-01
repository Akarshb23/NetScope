import { useEffect, useRef, useState } from 'react'
import TreeBackground from './components/background/TreeBackground'
import Topbar from './components/layout/Topbar'
import Dialog from './components/layout/Dialog'
import QuickAction, { actions, exportHistory } from './components/dashboard/QuickActions'
import { SystemDetails } from './components/dashboard/SystemInformation'
import Overview from './pages/Overview'
import useTelemetry from './hooks/useTelemetry'
import { standalone } from './services/telemetryService'

function preferences() {
  const defaults = { seconds: 2, brightness: 88, animate: true }
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem('netscope.preferences')) }
  } catch {
    return defaults
  }
}

export default function App() {
  const [settings, setSettings] = useState(preferences)
  const [dialog, setDialog] = useState('')
  const feed = useTelemetry(settings.seconds)
  const { snapshot, mode, error, changeSource } = feed
  const search = useRef(null)
  function update(changes) {
    const next = { ...settings, ...changes }
    setSettings(next)
    try {
      localStorage.setItem('netscope.preferences', JSON.stringify(next))
    } catch {
      /* Storage may be disabled. */
    }
  }
  function open(key) {
    if (key === 'export') exportHistory(snapshot.history, mode)
    else setDialog(key)
  }
  useEffect(() => {
    function shortcut(event) {
      if (dialog || !search.current || event.target.closest('input,select,textarea')) return
      if (event.key === '/' || ((event.ctrlKey || event.metaKey) && event.key === 'f')) {
        event.preventDefault()
        search.current.focus()
      }
    }
    document.addEventListener('keydown', shortcut)
    return () => document.removeEventListener('keydown', shortcut)
  }, [dialog])
  const unavailable = error && !snapshot
  return (
    <>
      <div className="backdrop" style={{ opacity: settings.brightness / 100 }}>
        {settings.brightness > 0 && <TreeBackground animate={settings.animate} zIndex={0} />}
      </div>
      <main>
        <Topbar feed={feed} seconds={settings.seconds} open={open} />
        {error && (
          <div className={'connection ' + (unavailable ? 'full' : '')} role="alert">
            <div>
              <h2>
                {unavailable ? 'Local monitor unavailable' : 'Disconnected · Showing last readings'}
              </h2>
              {unavailable && (
                <p>Start NetScope on this computer to see live readings, or explore with sample data.</p>
              )}
            </div>
            <button onClick={() => changeSource('live')}>Retry</button>
            <button className="primary" onClick={() => changeSource('demo')}>
              Open demo
            </button>
          </div>
        )}
        {snapshot ? (
          <Overview key={mode} snapshot={snapshot} open={open} searchRef={search} />
        ) : (
          !error && (
            <p role="status" className="loading">
              Connecting to local monitor…
            </p>
          )
        )}
      </main>
      {dialog && (
        <Dialog
          title={dialog === 'settings' ? 'Settings' : actions[dialog].title}
          onClose={() => setDialog('')}
        >
          {dialog === 'settings' ? (
            <div className="preferences">
              <label>
                Data source
                <select
                  value={mode}
                  disabled={standalone}
                  onChange={(e) => changeSource(e.target.value)}
                >
                  <option value="live">Live device</option>
                  <option value="demo">Demo</option>
                </select>
              </label>
              {mode === 'demo' && (
                <p>Demo data is simulated.{standalone ? ' Run the local app for live readings.' : ''}</p>
              )}
              <label>
                Refresh interval
                <select value={settings.seconds} onChange={(e) => update({ seconds: +e.target.value })}>
                  {[1, 2, 5, 10].map((s) => (
                    <option value={s} key={s}>
                      {s} second{s === 1 ? '' : 's'}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Tree brightness
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={settings.brightness}
                  onChange={(e) => update({ brightness: +e.target.value })}
                />
              </label>
              <label>
                Animate tree
                <input
                  type="checkbox"
                  checked={settings.animate}
                  onChange={(e) => update({ animate: e.target.checked })}
                />
              </label>
              <p>System reduced motion takes priority. Press / to search processes.</p>
            </div>
          ) : dialog === 'device' ? (
            <SystemDetails device={snapshot.device} link={snapshot.link} />
          ) : (
            <QuickAction action={dialog} mode={mode} snapshot={snapshot} />
          )}
        </Dialog>
      )}
    </>
  )
}
