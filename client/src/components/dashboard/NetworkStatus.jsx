import { ArrowDown, ArrowUp } from 'lucide-react'
import { number } from '../../services/format'

export default function NetworkStatus({ link }) {
  const { name, gateway, latency, loss, connected, download, upload } = link
  return (
    <section className="glass panel network">
      <div className="section-head">
        <h2>Network status</h2>
        <span className="status">
          <i className={'dot ' + (connected ? 'green' : '')} />
          {connected ? 'Connected' : 'Offline'}
        </span>
      </div>
      <div className="speeds">
        {[
          [ArrowDown, 'Download', download],
          [ArrowUp, 'Upload', upload],
        ].map(([Icon, label, rate]) => (
          <div key={label}>
            <Icon size={24} />
            <span>{label}</span>
            <strong>
              {number(rate)} <small>Mbps</small>
            </strong>
          </div>
        ))}
      </div>
      <dl className="info-rows">
        {[
          ['Interface', name],
          ['Gateway', gateway],
          ['Latency', latency == null ? null : number(latency) + ' ms'],
          ['Packet loss', loss == null ? null : number(loss) + '%'],
        ].map(([label, value]) => (
          <div
            key={label}
            title={
              value == null
                ? 'Unavailable from this device'
                : label === 'Interface'
                  ? link.address
                  : value
            }
          >
            <dt>{label}</dt>
            <dd>{value || '—'}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
