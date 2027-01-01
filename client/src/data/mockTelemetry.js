// Self-contained preview. Never merge these readings with a live session.
const apps = [
  ['Google Chrome', 4280, 8.4, 1240, 5.4],
  ['VS Code', 8512, 5.1, 684, 0.3],
  ['Spotify', 3016, 2.7, 320, 1.2],
  ['Discord', 6240, 1.9, 245, 0.6],
  ['Explorer', 1872, 0.8, 112, 0],
  ['Windows Terminal', 9188, 0.6, 84, 0],
  ['OneDrive', 4332, 0.5, 130, 1.7],
  ['Settings', 4430, 0.2, 90, 0],
  ['NetScope', 1892, 0.4, 119, 0],
  ['System', 4, 0.2, 35, 0],
  ['Desktop Window Manager', 3840, 0.7, 152, 0],
  ['Task Manager', 3902, 0.1, 92, 0],
]
const events = [
  ['wifi', 'Wi-Fi connected', 16],
  ['warning', 'CPU usage spike', 112],
  ['check', 'System check passed', 250],
  ['start', 'Monitoring started', 900],
]
const start = Date.now()
const round = (v) => Math.round(v * 10) / 10
const noise = (t) => {
  const a = Math.sin(t * 782.21) * 8791.34
  return a - Math.floor(a)
}
const bump = (x, w) => Math.exp(-((x / w) ** 2))
function reading(i) {
  const phase = i - Math.round((i + 20) / 51) * 51
  const cpu =
    23 +
    5 * Math.sin(i / 3.8) +
    2.9 * Math.sin(i / 1.34) +
    8 * noise(i) +
    43 * bump(phase + 20, 2.55) +
    12 * bump(phase + 47, 3)
  return {
    time: start + 1000 * i,
    cpu: i === 0 ? 24 : round(cpu),
    memory: round(53.75 + 1.2 * Math.sin(i / 14) + 0.24 * noise(i)),
    upload: round(4.2 + 1.2 * Math.sin(i / 3)),
    disk: round(42 + 0.25 * Math.sin(i / 10) + 0.09 * noise(i)),
    network: round(18.4 + 5 * Math.sin(i / 4) + 4.3 * Math.sin(i / 2.1) + 4.8 * noise(i)),
  }
}

export function demoSnapshot() {
  const step = Math.floor((Date.now() - start) / 1000)
  const history = Array.from({ length: 901 }, (_, i) => reading(step + i - 900))
  const current = history.at(-1)
  return {
    current,
    history,
    device: {
      name: 'ACER-ASPIRE',
      os: 'Windows 11',
      cpu: 'AMD Ryzen 5 5625U',
      arch: 'x64',
      ram: 16,
      disk: 476.9,
      cores: 12,
    },
    link: {
      name: 'Wi-Fi 6',
      address: '192.168.1.42',
      gateway: '192.168.1.1',
      connected: true,
      latency: 18 + Math.round(Math.sin(step / 5) * 2),
      loss: 0,
      download: current.network,
      upload: current.upload,
    },
    processes: apps.map(([name, pid, cpu, memory, network], i) => ({
      name,
      pid,
      cpu: round(cpu * (1 + 0.085 * Math.sin(step + i))),
      memory,
      network,
    })),
    events: events.map(([kind, message, age]) => ({ kind, message, time: start - age * 1000 })),
    processMetric: 'Mbps',
  }
}
