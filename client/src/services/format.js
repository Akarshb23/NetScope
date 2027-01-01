export function number(value, digits = 1) {
  if (!Number.isFinite(value)) return '—'
  return Number(value.toFixed(digits)).toLocaleString('en-US', { maximumFractionDigits: digits })
}
export function memory(mb) {
  return mb >= 1024 ? number(mb / 1024) + ' GB' : number(mb, 0) + ' MB'
}
export function clock(time, seconds = false) {
  return new Date(time).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    ...(seconds && { second: '2-digit' }),
  })
}
export function selectProcesses(rows, search, sort) {
  const key = sort.key
  const query = search.trim().toLowerCase()
  return rows
    .filter((row) => row.name.toLowerCase().includes(query) || String(row.pid).includes(query))
    .sort((a, b) => {
      if (a[key] == null || b[key] == null) return Number(a[key] == null) - Number(b[key] == null)
      const diff = key === 'name' ? a.name.localeCompare(b.name) : a[key] - b[key]
      return diff * sort.direction || a.pid - b.pid
    })
}
export function timeWindow(history, duration) {
  const end = history.at(-1).time
  return history.filter((point) => point.time >= end - duration * 1000)
}
