import { ChevronRight } from 'lucide-react'
import { number } from '../../services/format'
export function SystemInformation({ device, open }) {
  return (
    <header className="system-title">
      <h1>System monitor</h1>
      <button className="device-info" onClick={open} title="View system information">
        {[device.name, device.os, device.cpu, number(device.ram, 0) + ' GB RAM'].map((v, i) => (
          <span key={i}>{v}</span>
        ))}
        <ChevronRight size={15} />
      </button>
    </header>
  )
}
export function SystemDetails({ device, link }) {
  return (
    <dl className="details">
      {Object.entries({
        Device: device.name,
        'Operating system': device.os,
        Processor: device.cpu,
        'Logical processors': device.cores,
        Architecture: device.arch,
        Memory: number(device.ram) + ' GB',
        'System disk': number(device.disk) + ' GB',
        'Local IPv4': link.address,
      }).map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value || '—'}</dd>
        </div>
      ))}
    </dl>
  )
}
