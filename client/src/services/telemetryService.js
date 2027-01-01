export const standalone = location.protocol === 'file:' || window.NETSCOPE_PREVIEW === true
export async function request(path, data, signal) {
  const response = await fetch('/api/' + path, {
    method: data ? 'POST' : 'GET',
    headers: { 'X-NetScope': '1', ...(data && { 'Content-Type': 'application/json' }) },
    body: data ? JSON.stringify(data) : undefined,
    cache: 'no-store',
    signal,
  })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'Request failed')
  return result
}
