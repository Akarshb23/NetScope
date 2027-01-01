import { Cpu, MemoryStick, HardDrive, Wifi } from 'lucide-react'
import { number, timeWindow } from '../../services/format'
import { Trend } from './ResourceAnalytics'

export const metrics = [
  { key: 'cpu', name: 'CPU', icon: Cpu, color: '#69bcff' },
  { key: 'memory', name: 'Memory', icon: MemoryStick, color: '#57deb1' },
  { key: 'disk', name: 'Disk', icon: HardDrive, color: '#ffbd58' },
  { key: 'network', name: 'Network', icon: Wifi, color: '#c49aff' },
]

export default function SystemMetrics({ snapshot, selected, onSelect }) {
  const { history, current, device } = snapshot
  const points = timeWindow(history, 60)
  return (
    <div
      role="group"
      aria-label="Choose resource for chart"
      className="metrics grid grid-cols-2 md:grid-cols-4"
    >
      {metrics.map((metric) => {
        const { key, name, color, icon: Icon } = metric
        return (
          <button
            type="button"
            className="glass metric"
            key={key}
            style={{ '--accent': color }}
            aria-pressed={selected === key}
            onClick={() => onSelect(key)}
            title={
              key === 'network'
                ? 'Show download history'
                : key === 'memory'
                  ? 'Show memory usage percentage'
                  : 'Show ' + name + ' history'
            }
          >
            <div className="metric-label">
              <Icon />
              {name}
            </div>
            <div className="metric-value">
              {key === 'memory' ? (
                <>
                  {number((current.memory * device.ram) / 100)}{' '}
                  <small>/ {number(device.ram, 0)} GB</small>
                </>
              ) : key === 'network' ? (
                <>
                  {number(current.network)} <small>Mbps</small>
                </>
              ) : (
                number(current[key], 0) + '%'
              )}
            </div>
            <Trend mini points={points} metric={metric} duration={60} />
          </button>
        )
      })}
    </div>
  )
}
