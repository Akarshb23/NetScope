import test from 'node:test'
import assert from 'node:assert/strict'
import { selectProcesses, timeWindow, memory, number } from '../src/services/format.js'
import { demoSnapshot } from '../src/data/mockTelemetry.js'

test('history covers all time windows and tracks the current readings', () => {
  const { history, current, link } = demoSnapshot()
  for (const seconds of [60, 300, 900]) {
    const samples = timeWindow(history, seconds)
    assert.equal(samples.length, seconds + 1)
    assert.equal(samples.at(-1), current)
  }
  assert.equal(current.network, link.download)
  assert.equal(current.upload, link.upload)
  for (const tick of history) {
    for (const metric of ['cpu', 'memory', 'disk']) assert.ok(tick[metric] >= 0 && tick[metric] <= 100)
  }
})
test('process search matches a PID or part of a name, ignoring case', () => {
  const { processes } = demoSnapshot()
  const sort = { key: 'cpu', direction: -1 }
  assert.equal(selectProcesses(processes, '8512', sort)[0].name, 'VS Code')
  assert.equal(selectProcesses(processes, '  spoT  ', sort)[0].name, 'Spotify')
  assert.equal(selectProcesses(processes, 'no-matches', sort).length, 0)
})
test('numeric sorting leaves input data intact and puts unavailable readings last', () => {
  const rows = [
    { pid: 4, name: 'x', network: null },
    { pid: 3, name: 'y', network: 2 },
    { pid: 10, name: 'z', network: 12 },
  ]
  assert.deepEqual(
    selectProcesses(rows, '', { key: 'network', direction: -1 }).map((p) => p.pid),
    [10, 3, 4],
  )
  assert.deepEqual(
    selectProcesses(rows, '', { key: 'pid', direction: 1 }).map((p) => p.pid),
    [3, 4, 10],
  )
  assert.equal(rows[0].pid, 4)
})
test('units, zeroes and unavailable measurements remain distinct', () => {
  assert.equal(memory(1024), '1 GB')
  assert.equal(memory(12), '12 MB')
  assert.equal(number(null), '—')
  assert.equal(number(0), '0')
})
