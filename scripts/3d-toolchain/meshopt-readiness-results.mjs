import assert from 'node:assert/strict'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

const output = 'reports/3d/meshopt/experiment-5.2-meshopt'
const policies = ['original', 'exact', 'exact-worker']
const expected = { original: 14864312, exact: 7683364, 'exact-worker': 7683364 }
const read = file => JSON.parse(readFileSync(output + '/' + file))
function percentile(values, fraction) {
  const valuesBySize = values.toSorted((a, b) => a - b)
  const index = (valuesBySize.length - 1) * fraction
  return valuesBySize[Math.floor(index)] + (valuesBySize[Math.ceil(index)] - valuesBySize[Math.floor(index)]) * (index % 1)
}
const source = readdirSync(output).filter(file => /^safari-.*-\d+\.json$/.test(file)).map(file => {
  const sample = read(file)
  assert.equal(sample.visible, 'visible')
  assert.equal(sample.modelVisible, true)
  assert.equal(sample.reducedMotion, false)
  return { ...sample, file, browser: 'safari', phase: 'ordinary' }
})
assert.equal(source.length, 15)
assert(source.every(sample => JSON.stringify(sample.viewport) === JSON.stringify(source[0].viewport)))
for (const policy of policies) for (const phase of ['ordinary', 'cpu']) {
  const file = policy + '-readiness' + (phase === 'cpu' ? '-cpu' : '') + '/trials.json'
  const { trials } = read(file)
  assert.equal(trials.filter(trial => !trial.failure && trial.outcome === 'ready').length, phase === 'cpu' ? 1 : 2)
  for (const trial of trials) {
    source.push({ file, policy, browser: 'chromium', phase, round: trial.repetition, trial,
      frames: trial.responsiveness?.frames, longTasks: trial.responsiveness?.longTasks,
      startup: trial.startup?.events, startupRequests: trial.startup?.resources })
  }
}
const rows = source.map(({ browser, phase, policy, round, trial, frames, longTasks, startup, startupRequests, file }) => {
  if (trial.failure) return { browser, phase, policy, round, file, failure: trial.failure }
  const time = name => trial.timeline.find(event => event.name === name)?.timeMs
  const startupTime = name => startup.find(event => event.name === 'startup:' + name)?.timeMs
  const events = name => trial.timeline.filter(event => event.name === name)
  const elapsed = (a, b) => time(b) - time(a)
  assert.equal(events('resource:lookup')[0].details.outcome, 'miss')
  assert.equal(events('fetch:body')[0].details.bytes, expected[policy])
  assert.equal(events('environment:acquire')[0].details.source, 'decoded')
  assert.equal(events('environment:assigned')[0].details.source, 'offline')
  assert(Number.isFinite(time('public:ready')) && Number.isFinite(time('reveal:settled')))
  if (browser === 'chromium') assert(trial.cache.verified && trial.assetIdentity.verified)
  assert(!startupRequests.some(resource => /\.glb$/.test(resource.name) && resource.startTime < time('explore:accepted')))
  if (policy !== 'original') {
    assert(startupTime('meshopt:initialize-end') <= time('explore:accepted'))
    assert.equal(events('meshopt:decode-end').length, 3)
  }
  if (policy === 'exact-worker') assert(startupTime('meshopt:worker-ready') <= time('explore:accepted'))
  const gaps = frames.slice(1).map((end, i) => ({ start: frames[i], end, size: end - frames[i] }))
  const max = (start, end) => {
    const overlaps = gaps.filter(gap => gap.end > start && gap.start < end)
    return overlaps.length ? Math.max(...overlaps.map(gap => gap.size)) : null
  }
  const countAbove = threshold => gaps.filter(gap => gap.size > threshold).length
  const parseGaps = gaps.filter(gap => gap.end > time('parse:start') && gap.start < time('parse:end'))
  return {
    browser, phase, policy, round, file, requestId: trial.requestId,
    init: startupTime('meshopt:initialize-end') - startupTime('meshopt:initialize-start'),
    mainWasmWait: (startupTime('meshopt:worker-start') ?? startupTime('meshopt:initialize-end')) - startupTime('meshopt:wasm-wait-start'),
    workerCreate: startupTime('meshopt:worker-created') - startupTime('meshopt:worker-start'),
    workerProbe: startupTime('meshopt:worker-ready') - startupTime('meshopt:worker-created'),
    submit: events('meshopt:decode-submitted').reduce((sum, event) => sum + event.details.wallMs, 0),
    parse: elapsed('parse:start', 'parse:end'),
    decode: events('meshopt:decode-end').at(-1)?.timeMs - time('meshopt:decode-start'),
    postDownload: elapsed('fetch:body', 'public:ready'), exploreReady: elapsed('explore:accepted', 'public:ready'),
    rafMedian: percentile(gaps.map(gap => gap.size), .5), rafP95: percentile(gaps.map(gap => gap.size), .95),
    maxGap: max(0, Infinity), parseGap: max(time('parse:start'), time('parse:end')),
    decodeGap: max(time('meshopt:decode-start'), events('meshopt:decode-end').at(-1)?.timeMs),
    pendingGap: max(time('map-preparation:end'), time('reveal-animation:start')),
    revealGap: max(time('reveal-animation:start'), time('reveal:settled')),
    over33: countAbove(33), over50: countAbove(50), over100: countAbove(100),
    parseOver50: parseGaps.filter(gap => gap.size > 50).length,
    longTasks: longTasks?.length ?? null,
  }
})
const valid = rows.filter(row => !row.failure)
const groups = Object.groupBy(valid, row => [row.browser, row.phase, row.policy].join('/'))
for (const policy of policies) assert.equal(groups['safari/ordinary/' + policy].length, 5)
const columns = Object.keys(valid[0])
const summaries = Object.fromEntries(Object.entries(groups).map(([name, group]) => [name, { count: group.length,
  ...Object.fromEntries(columns.flatMap(column => {
    if (column === 'round') return []
    const values = group.map(row => row[column]).filter(Number.isFinite)
    return values.length ? [[column, { median: percentile(values, .5), min: Math.min(...values),
      max: Math.max(...values), total: values.reduce((sum, value) => sum + value, 0) }]] : []
  })),
}]))
writeFileSync(output + '/summary.json', JSON.stringify(summaries, null, 2) + '\n')
writeFileSync(output + '/samples.csv', [columns.join(','), ...valid.map(row => columns.map(column =>
  JSON.stringify(Number.isNaN(row[column]) ? '' : row[column] ?? '')).join(','))].join('\n') + '\n')
writeFileSync(output + '/invalid-attempts.json', JSON.stringify(rows.filter(row => row.failure), null, 2) + '\n')
for (const [name, metrics] of Object.entries(summaries)) {
  console.log(name, metrics.count, ...['init','workerCreate','workerProbe','submit','parse','decode','postDownload','exploreReady','rafMedian','rafP95','maxGap','parseGap','pendingGap','revealGap','over33','over50','over100','longTasks'].map(
    key => metrics[key] ? [metrics[key].median, metrics[key].max, metrics[key].total].map(n => n.toFixed(1)).join('/') : '—'))
}
