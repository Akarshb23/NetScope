import { useState, useEffect, useRef } from 'react'
import { Stethoscope, Globe, Cable, Route, LoaderCircle, Download, Monitor } from 'lucide-react'
import { request } from '../../services/telemetryService'
import { number } from '../../services/format'

export const actions = {
  check: {
    title: 'System check',
    icon: Stethoscope,
    hint: 'Check processor, memory, storage and network status.',
  },
  ports: {
    title: 'Local ports',
    icon: Cable,
    hint: 'List listening TCP ports and their owners on this device.',
  },
  trace: {
    title: 'Trace route',
    icon: Route,
    hint: 'Trace the network path to 1.1.1.1 with your system utility. This may take up to 25 seconds.',
  },
  dns: { title: 'DNS lookup', icon: Globe, hint: 'Resolve a hostname using your system DNS settings.' },
  device: { title: 'System information', icon: Monitor },
  export: { title: 'Export history', icon: Download },
}

export function exportHistory(history, mode) {
  const rows = history.map((p) =>
    [new Date(p.time).toISOString(), p.cpu, p.memory, p.disk, p.network, p.upload ?? ''].join(','),
  )
  const file = new Blob(
    [['Timestamp,CPU %,Memory %,Disk %,Download Mbps,Upload Mbps', ...rows].join('\r\n')],
    { type: 'text/csv' },
  )
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = 'NetScope-' + mode + '-' + Date.now() + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

export default function QuickAction({ action, mode, snapshot }) {
  const [domain, setDomain] = useState('')
  const [result, setResult] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const controller = useRef(null)
  useEffect(() => () => controller.current?.abort(), [])
  const demo = mode === 'demo'
  async function run(e) {
    e.preventDefault()
    setError('')
    if (demo) {
      const { cpu, memory, disk } = snapshot.current
      setResult(
        [
          'Demo snapshot',
          'CPU usage   ' + number(cpu) + '%',
          'Memory      ' + number(memory) + '%',
          'System disk ' + number(disk) + '%',
          'Network     ' + snapshot.link.name,
        ].join('\n'),
      )
      return
    }
    setBusy(true)
    setResult('')
    controller.current = new AbortController()
    const timer = setTimeout(() => controller.current.abort(), 30000)
    try {
      const response = await request(
        'actions',
        { action, domain: domain.trim() },
        controller.current.signal,
      )
      setResult(response.result)
    } catch (err) {
      setError(
        err.name === 'AbortError' ? 'Request timed out.' : err.message || 'Unable to run the check.',
      )
    } finally {
      clearTimeout(timer)
      setBusy(false)
    }
  }
  return (
    <form onSubmit={run} className="action-form">
      <p>{actions[action].hint}</p>
      {demo && (
        <p className="notice">
          {action === 'check'
            ? 'Uses simulated readings.'
            : 'Device diagnostics require the local Python service. Switch to Live in Settings.'}
        </p>
      )}
      {action === 'dns' && (
        <input
          aria-label="Domain name"
          placeholder="example.com"
          value={domain}
          onChange={(e) => setDomain(e.target.value)}
          required
          maxLength={253}
        />
      )}
      <button className="primary" type="submit" disabled={busy || (demo && action !== 'check')}>
        {busy && <LoaderCircle className="animate-spin" size={16} />}
        {busy ? 'Running…' : action === 'dns' ? 'Look up' : 'Run ' + actions[action].title.toLowerCase()}
      </button>
      {result && <pre role="status">{result}</pre>}
      {error && <p role="alert">{error}</p>}
    </form>
  )
}
