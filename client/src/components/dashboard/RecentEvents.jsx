import { CheckCircle2, Wifi, WifiOff, Activity, Play, Info, CircleAlert } from 'lucide-react'
import { clock } from '../../services/format'

const icons = {
  check: CheckCircle2,
  wifi: Wifi,
  offline: WifiOff,
  warning: Activity,
  start: Play,
  error: CircleAlert,
}
export default function RecentEvents({ events }) {
  return (
    <section className="glass panel events">
      <div className="section-head">
        <h2>Recent events</h2>
      </div>
      <ol className="scroll-area" tabIndex={0} aria-label="Event history">
        {events.map(({ kind, message, time }, i) => {
          const Icon = icons[kind] || Info
          return (
            <li key={time + '-' + i} title={new Date(time).toLocaleString() + ' · ' + message}>
              <Icon className={kind} size={19} aria-hidden="true" />
              <span>{message}</span>
              <time dateTime={new Date(time).toISOString()}>{clock(time)}</time>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
