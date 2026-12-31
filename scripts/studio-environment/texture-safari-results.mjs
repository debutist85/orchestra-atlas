import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'

const directory = 'reports/3d/textures/experiment-4.1-textures'
const blocks = JSON.parse(readFileSync(directory + '/safari-trials.json'))
const calls = { 'brass/trombone': 58, 'woodwinds/bassoon': 37, 'strings/violin': 3 }
const pins = JSON.parse(readFileSync('reports/3d/benchmarks/stage-b1-model-benchmark/asset-identity.json')).targets
const quantile = (values, fraction) => {
  const sorted = values.toSorted((a, b) => a - b)
  const i = (sorted.length - 1) * fraction
  return sorted[Math.floor(i)] + (sorted[Math.ceil(i)] - sorted[Math.floor(i)]) * (i % 1)
}
const rows = []
for (const block of blocks) {
  assert.equal(block.trials.length, block.count)
  assert.deepEqual(block.viewport, blocks[0].viewport)
  assert.equal(block.visible, 'visible')
  assert.equal(block.motion, false)
  assert.equal(block.activePlayback, false)
  if (block.prime) {
    assert.equal(block.prime.timeline.find(([n]) => n === 'fetch:body')?.[2].bytes, pins[block.target].bytes)
  }
  for (const trial of block.trials) {
    const event = name => trial.timeline.find(entry => entry[0] === name)
    const time = name => event(name)?.[1]
    const metrics = event('textures:end')[2]
    assert.equal(new URL(trial.modelUrl).pathname, new URL(pins[block.target].url).pathname)
    assert.equal(event('resource:lookup')[2].outcome, 'decoded')
    assert.equal(event('environment:acquire')[2].source, 'decoded')
    assert.equal(event('environment:assigned')[2].source, 'offline')
    assert.equal(trial.atlasTransfers, 1)
    assert(!event('fetch:body') && !event('parse:start'))
    assert(time('renderer:end') < time('textures:start'))
    assert(time('shader:end') <= time('frame:ready') && time('frame:ready') <= time('public:ready'))
    assert(time('reveal:settled') <= time('stage:dispose'))
    assert.equal(metrics.calls, calls[block.target])
    const starts = trial.timeline.filter(([name]) => name === 'textures:batch-start')
    const batches = trial.timeline.filter(([name]) => name === 'textures:batch-end').map(([, end, details], i) =>
      ({ start: starts[i][1], end, ...details }))
    assert.equal(batches.length, metrics.batches)
    assert.equal(batches.reduce((sum, batch) => sum + batch.calls, 0), metrics.calls)
    const initializations = trial.timeline.filter(([name]) => name === 'textures:init')
    assert.equal(initializations.length, metrics.calls)
    for (const batch of batches) {
      assert(batch.calls <= (block.policy === 'control' ? 1 : 2))
      if (batch.calls === 2) assert(batch.estimatedBytes > 0 && batch.estimatedBytes <= 6 * 1024 * 1024)
    }
    const gaps = trial.frames.slice(1).map((end, i) => ({ start: trial.frames[i], end, ms: end - trial.frames[i] }))
    const between = (start, end) => gaps.filter(gap => gap.end > time(start) && gap.start < time(end))
    const texture = between('textures:start', 'textures:end')
    const max = values => values.length ? Math.max(...values.map(gap => gap.ms)) : null
    const above = (values, threshold) => values.filter(gap => gap.ms > threshold).length
    rows.push({ policy: block.policy, target: block.target, requestId: trial.requestId,
      textureMs: time('textures:end') - time('textures:start'),
      preparationToReadyMs: time('public:ready') - time('textures:start'),
      ...metrics, peakBatchMs: Math.max(...batches.map(batch => batch.wallMs)),
      rafMedian: quantile(gaps.map(gap => gap.ms), .5), rafP95: quantile(gaps.map(gap => gap.ms), .95),
      textureGap: max(texture),
      pendingGap: max(between('map-preparation:end', 'reveal-animation:start')),
      revealGap: max(between('reveal-animation:start', 'reveal:settled')),
      above33: above(gaps, 33), above50: above(gaps, 50), above100: above(gaps, 100),
      textureAbove33: above(texture, 33), textureAbove50: above(texture, 50), textureAbove100: above(texture, 100),
      batchesRaw: batches, initializations, gaps,
    })
  }
}
assert.equal(new Set(rows.map(row => row.requestId)).size, 30)
const groups = Object.groupBy(rows, row => row.policy + '/' + row.target)
assert.equal(Object.keys(groups).length, 6)
const summary = Object.fromEntries(Object.entries(groups).map(([key, group]) => {
  assert.equal(group.length, 5)
  return [key, Object.fromEntries(Object.keys(group[0]).flatMap(column => {
    const values = group.map(row => row[column]).filter(Number.isFinite)
    return values.length ? [[column, { median: quantile(values, .5), min: Math.min(...values), max: Math.max(...values),
      total: values.reduce((sum, value) => sum + value, 0) }]] : []
  }))]
}))
const columns = Object.keys(rows[0]).filter(key => !Array.isArray(rows[0][key]))
writeFileSync(directory + '/safari-samples.csv', [columns.join(','), ...rows.map(row =>
  columns.map(column => JSON.stringify(row[column] ?? '')).join(','))].join('\n') + '\n')
writeFileSync(directory + '/safari-summary.json', JSON.stringify(summary, null, 2) + '\n')
writeFileSync(directory + '/safari-gaps-and-batches.json', JSON.stringify(rows, null, 2) + '\n')
for (const [key, s] of Object.entries(summary)) {
  console.log(key, ...['textureMs','batches','yieldMs','initMs','peakBatchMs','rafMedian','rafP95','textureGap','pendingGap','revealGap']
    .map(metric => JSON.stringify(s[metric])))
}
