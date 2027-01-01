import { useId, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { clock, number, timeWindow } from '../../services/format'

const ranges = [
  [60, 'Last 60s'],
  [300, 'Last 5 min'],
  [900, 'Last 15 min'],
]

function axisLabel(seconds) {
  if (!seconds) return 'Now'
  if (seconds < 60) return seconds + 's'
  const extra = seconds % 60
  return Math.floor(seconds / 60) + 'm' + (extra ? ' ' + extra + 's' : '')
}

export function Trend({ points, metric, duration, mini = false }) {
  const isRate = metric.key === 'network' || metric.key === 'upload'
  const id = useId().replace(/:/g, '')
  const [focus, setFocus] = useState(null)
  const values = points.map((p) => p[metric.key])
  const last = points.at(-1).time
  const maximum = Math.max(...values)
  const minimum = Math.min(...values)
  const top = isRate ? Math.max(4, Math.ceil((maximum * 1.12) / 4) * 4) : 100
  const padding = Math.max((maximum - minimum) * 0.14, 0.12)
  const low = mini ? minimum - padding : 0
  const high = mini ? maximum + padding : top
  const x = (i) => 100 - (last - points[i].time) / (duration * 10)
  const y = (i) => (100 * (high - values[i])) / (high - low)
  const path = values
    .map((_, i) => (i ? 'L' : 'M') + (x(i) * 10).toFixed(2) + ',' + (y(i) * 2).toFixed(2))
    .join(' ')
  const end = points.length - 1
  const peak = values.indexOf(maximum)
  const unit = isRate ? ' Mbps' : '%'
  const value = (i) => number(values[i], isRate ? 1 : 0) + unit
  const highlighted = focus === null ? null : Math.max(0, Math.min(end, focus))
  const target = highlighted ?? peak
  function inspect(event) {
    const bounds = event.currentTarget.getBoundingClientRect()
    const position = ((event.clientX - bounds.left) * 100) / bounds.width
    setFocus(
      points.reduce(
        (best, _, i) => (Math.abs(position - x(i)) < Math.abs(position - x(best)) ? i : best),
        0,
      ),
    )
  }
  const plot = (
    <svg className="plot" aria-hidden="true" viewBox="0 0 1000 200" preserveAspectRatio="none">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={metric.color} stopOpacity={mini ? 0.32 : 0.46} />
          <stop offset="100%" stopColor={metric.color} stopOpacity=".015" />
        </linearGradient>
      </defs>
      <path d={path + ' L1000,200 L' + x(0) * 10 + ',200 Z'} fill={'url(#' + id + ')'} />
      <path
        d={path}
        fill="none"
        stroke={metric.color}
        strokeWidth={mini ? 1.8 : 2.2}
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  )
  if (mini) return <div className="spark">{plot}</div>
  return (
    <div className="chart-wrap">
      <div
        className="chart"
        role="slider"
        tabIndex={0}
        aria-label={metric.name + ' activity, use arrow keys to inspect readings'}
        aria-valuemin={0}
        aria-valuemax={end}
        aria-valuenow={highlighted ?? end}
        aria-valuetext={
          value(highlighted ?? end) + ' at ' + clock(points[highlighted ?? end].time, true)
        }
        onPointerMove={inspect}
        onPointerDown={inspect}
        onPointerLeave={() => setFocus(null)}
        onBlur={() => setFocus(null)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setFocus(null)
          if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
            event.preventDefault()
            const next = (highlighted ?? end) + (event.key === 'ArrowLeft' ? -1 : 1)
            setFocus(
              event.key === 'Home' ? 0 : event.key === 'End' ? end : Math.max(0, Math.min(end, next)),
            )
          }
        }}
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i}>
            <div className="gridline" style={{ top: i * 25 + '%' }}>
              <span>
                {number((top * (4 - i)) / 4, 1)}
                {!isRate && '%'}
              </span>
            </div>
            <span className="tick" style={{ left: i * 25 + '%' }}>
              {i === 0 && duration === 60 ? '60s' : axisLabel((duration * (4 - i)) / 4)}
            </span>
          </div>
        ))}
        {plot}
        {highlighted !== null && <span className="cursor-line" style={{ left: x(target) + '%' }} />}
        {(highlighted !== null || (x(peak) < 91 && x(peak) > 5 && maximum > minimum)) && (
          <span className="plot-marker" style={{ left: x(target) + '%', top: y(target) + '%' }}>
            <span
              className={
                'bubble ' +
                (y(target) < 17 ? 'below ' : '') +
                (x(target) > 85 ? 'align-end' : x(target) < 15 ? 'align-start' : '')
              }
            >
              {highlighted !== null && clock(points[target].time, true) + ' · '}
              {value(target)}
            </span>
          </span>
        )}
        <span className="plot-marker" style={{ left: '100%', top: y(end) + '%' }}>
          <b className="current-value">
            {number(values[end], isRate ? 1 : 0)}
            {!isRate && '%'}
          </b>
        </span>
      </div>
    </div>
  )
}

export default function ResourceAnalytics({ metric, history }) {
  const [duration, setDuration] = useState(60)
  const [upload, setUpload] = useState(false)
  const network = metric.key === 'network'
  const series = network && upload ? { ...metric, key: 'upload', name: 'Upload' } : metric
  const points = timeWindow(history, duration)
  return (
    <section className="glass panel graph" style={{ '--accent': metric.color }}>
      <div className="section-head">
        <h2>
          {metric.name} activity{' '}
          {network && (
            <button
              className="direction"
              title="Switch network direction"
              aria-label="Switch network direction"
              onClick={() => setUpload(!upload)}
            >
              {upload ? 'Mbps ↑' : 'Mbps ↓'}
            </button>
          )}
        </h2>
        <label className="select-box">
          <select
            aria-label="Chart time range"
            value={duration}
            onChange={(e) => setDuration(Number(e.target.value))}
          >
            {ranges.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <ChevronDown size={15} />
        </label>
      </div>
      <Trend key={series.key + duration} points={points} metric={series} duration={duration} />
    </section>
  )
}
