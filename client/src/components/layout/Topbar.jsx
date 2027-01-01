import { useEffect, useRef, useState } from 'react'
import { Zap, ChevronDown, Pause, Play, Settings2 } from 'lucide-react'
import { actions } from '../dashboard/QuickActions'

export default function Topbar({ feed, open, seconds }) {
  const [expanded, setExpanded] = useState(false)
  const root = useRef(null)
  useEffect(() => {
    if (!expanded) return
    function outside(e) {
      if (!root.current?.contains(e.target)) setExpanded(false)
    }
    function escape(e) {
      if (e.key === 'Escape') {
        setExpanded(false)
        root.current?.querySelector('button')?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [expanded])
  const { snapshot, error, mode, paused, setPaused } = feed
  const label = error
    ? 'Disconnected'
    : paused
      ? mode === 'demo'
        ? 'Demo paused'
        : 'Paused'
      : mode === 'demo'
        ? 'Demo'
        : snapshot
          ? 'Live'
          : 'Starting'
  return (
    <div className="toolbar flex items-center justify-between">
      <div className="brand flex items-center">
        <img src="/netscope.svg" width="33" height="33" alt="" />
        NetScope<span>Overview</span>
      </div>
      <div className="tools flex items-center">
        <span className="status" role="status">
          <i className={'dot ' + (label === 'Live' ? 'green' : error ? 'red' : '')} />
          {label}
          {snapshot && !paused && !error && <span className="cadence">· {seconds}s</span>}
        </span>
        <button
          className="icon-btn"
          disabled={!snapshot || error}
          aria-label={paused ? 'Resume updates' : 'Pause updates'}
          title={paused ? 'Resume updates' : 'Pause updates'}
          onClick={() => setPaused(!paused)}
        >
          {paused ? <Play size={16} fill="currentColor" /> : <Pause size={16} fill="currentColor" />}
        </button>
        <div className="quick" ref={root}>
          <button
            className="quick-btn"
            aria-expanded={expanded}
            aria-label="Quick actions"
            disabled={!snapshot}
            onClick={() => setExpanded(!expanded)}
          >
            <Zap size={16} fill="currentColor" />
            <span>Quick actions</span>
            <ChevronDown size={14} />
          </button>
          {expanded && (
            <div className="dropdown">
              {Object.entries(actions).map(([action, { title, icon: Icon }]) => (
                <button
                  key={action}
                  onClick={() => {
                    setExpanded(false)
                    open(action)
                  }}
                >
                  <Icon size={16} />
                  {title}
                </button>
              ))}
            </div>
          )}
        </div>
        <button
          className="icon-btn"
          aria-label="Settings"
          title="Settings"
          onClick={() => open('settings')}
        >
          <Settings2 size={19} />
        </button>
      </div>
    </div>
  )
}
