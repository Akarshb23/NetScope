import { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Search,
  Folder,
  Terminal,
  AppWindow,
  CodeXml,
  Music2,
  MessageCircle,
  Boxes,
} from 'lucide-react'
import { memory, number, selectProcesses } from '../../services/format'

function ProcessIcon({ name }) {
  if (/chrome/i.test(name)) return <span className="app-icon chrome" aria-hidden="true" />
  const [Icon, color] = /code/i.test(name)
    ? [CodeXml, '#56b6ff']
    : /spotify/i.test(name)
      ? [Music2, '#43df88']
      : /discord/i.test(name)
        ? [MessageCircle, '#98a1ff']
        : /explorer|finder/i.test(name)
          ? [Folder, '#ffca4f']
          : /python|cmd|bash|term/i.test(name)
            ? [Terminal, '#78dfcb']
            : /system/i.test(name)
              ? [Boxes, '#aaaaba']
              : [AppWindow, '#c0c9d1']
  return <Icon className="app-icon" size={18} style={{ color }} aria-hidden="true" />
}

export default function ProcessSummary({ snapshot, searchRef }) {
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState({ key: 'cpu', direction: -1 })
  const rows = selectProcesses(snapshot.processes, search, sort)
  const rates = snapshot.processMetric === 'Mbps'
  const columns = {
    name: 'Process',
    pid: 'PID',
    cpu: 'CPU',
    memory: 'Memory',
    network: rates ? 'Network' : 'TCP links',
  }
  return (
    <section className="glass panel processes">
      <div className="section-head">
        <h2>
          Active processes <small>{snapshot.processes.length}</small>
        </h2>
        <label className="search">
          <Search size={15} />
          <input
            ref={searchRef}
            aria-label="Search processes by name or PID"
            type="search"
            placeholder="Search processes"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>
      <div className="scroll-area" tabIndex={0} aria-label="Running process list">
        <table>
          <thead>
            <tr>
              {Object.entries(columns).map(([key, title]) => {
                const Arrow = sort.direction === 1 ? ArrowUp : ArrowDown
                return (
                  <th
                    key={key}
                    aria-sort={
                      sort.key === key ? (sort.direction === 1 ? 'ascending' : 'descending') : 'none'
                    }
                  >
                    <button
                      onClick={() =>
                        setSort({
                          key,
                          direction:
                            sort.key === key
                              ? -sort.direction
                              : key === 'name' || key === 'pid'
                                ? 1
                                : -1,
                        })
                      }
                      title={
                        key === 'network' && !rates
                          ? 'Established TCP connections by process'
                          : 'Sort by ' + title
                      }
                    >
                      {title}
                      {sort.key === key && <Arrow size={14} />}
                    </button>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.pid}>
                <td>
                  <div className="flex items-center gap-2.5">
                    <ProcessIcon name={row.name} />
                    <span className="truncate" title={row.name}>
                      {row.name}
                    </span>
                  </div>
                </td>
                <td>{row.pid}</td>
                <td>{number(row.cpu)}%</td>
                <td>{memory(row.memory)}</td>
                <td>{row.network == null ? '—' : number(row.network) + (rates ? ' Mbps' : '')}</td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={5} className="empty">
                  {search ? 'No matching processes' : 'Process list unavailable'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}
