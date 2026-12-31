import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const output = process.argv[2] ?? 'reports/3d/textures/experiment-4-textures'
function percentile(values, fraction) {
  const valuesBySize = values.toSorted((a, b) => a - b)
  const index = (valuesBySize.length - 1) * fraction
  const lower = Math.floor(index)
  return valuesBySize[lower] + (valuesBySize[Math.ceil(index)] - valuesBySize[lower]) * (index - lower)
}

const rows = []
for (const entry of readdirSync(output, { withFileTypes: true }).filter(entry => entry.isDirectory())) {
  let trials
  try {
    trials = JSON.parse(readFileSync(join(output, entry.name, 'trials.json'), 'utf8')).trials
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    continue
  }
  for (const trial of trials) {
    const timeline = trial.timeline ?? []
    const time = name => timeline.find(event => event.name === name)?.timeMs
    const elapsed = (a, b) => time(b) - time(a)
    const details = timeline.find(event => event.name === 'textures:end')?.details
    const batchStarts = timeline.filter(event => event.name === 'textures:batch-start')
    const batches = timeline.filter(event => event.name === 'textures:batch-end').map((event, index) => ({
      start: batchStarts[index]?.timeMs, end: event.timeMs, ...event.details,
    }))
    const frames = trial.responsiveness?.frames ?? []
    const intervals = frames.slice(1).map((end, index) => ({ start: frames[index], end, ms: end - frames[index] }))
    const overlapping = (start, end) => intervals.filter(gap => gap.end > start && gap.start < end)
    const largest = gaps => gaps.length ? Math.max(...gaps.map(gap => gap.ms)) : undefined
    const [policy, phase] = entry.name.split('-')
    rows.push({
      policy, phase, target: trial.target, repetition: trial.repetition, attempt: trial.attempt,
      requestId: trial.requestId, outcome: trial.outcome, failure: trial.failure, cache: trial.cache?.source,
      textureCalls: details?.calls, batches: details?.batches, yieldMs: details?.yieldMs, initMs: details?.initMs,
      textureMs: elapsed('textures:start', 'textures:end'),
      batchCallsMedian: batches.length ? percentile(batches.map(batch => batch.calls), 0.5) : undefined,
      batchCallsMax: batches.length ? Math.max(...batches.map(batch => batch.calls)) : undefined,
      batchWallMedian: batches.length ? percentile(batches.map(batch => batch.wallMs), 0.5) : undefined,
      batchWallMax: batches.length ? Math.max(...batches.map(batch => batch.wallMs)) : undefined,
      batchBytesMax: batches.length ? Math.max(...batches.map(batch => batch.estimatedBytes)) : undefined,
      glbMs: elapsed('fetch:start', 'fetch:body'), parseMs: elapsed('parse:start', 'parse:end'),
      postDownloadMs: elapsed('fetch:body', 'public:ready'), exploreToReadyMs: elapsed('explore:accepted', 'public:ready'),
      shaderMs: elapsed('shader:start', 'shader:end'),
      rafMedian: intervals.length ? percentile(intervals.map(interval => interval.ms), 0.5) : undefined,
      rafP95: intervals.length ? percentile(intervals.map(interval => interval.ms), 0.95) : undefined,
      maxGap: largest(intervals),
      outgoingGap: largest(overlapping(time('explore:accepted'), time('map-preparation:end'))),
      pendingGap: largest(overlapping(time('map-preparation:end'), time('reveal-animation:start'))),
      revealGap: largest(overlapping(time('reveal-animation:start'), time('reveal:settled'))),
      textureGap: largest(overlapping(time('textures:start'), time('textures:end'))),
      batchGap: largest(intervals.filter(gap => batches.some(batch => gap.start < batch.end && gap.end > batch.start))),
      above50: frames.length ? intervals.filter(interval => interval.ms > 50).length : undefined,
      above100: frames.length ? intervals.filter(interval => interval.ms > 100).length : undefined,
      longTasks: trial.responsiveness?.longTasks?.length,
      batchesRaw: batches,
    })
  }
}
const valid = rows.filter(row => row.outcome === 'ready' && !row.failure)
const invalid = rows.filter(row => row.outcome !== 'ready' || row.failure)
const columns = Object.keys(rows[0] ?? {}).filter(key => key !== 'batchesRaw')
const csv = records => [columns.join(','), ...records.map(row => columns.map(key => JSON.stringify(
  Number.isNaN(row[key]) ? '' : row[key] ?? '',
)).join(','))].join('\n') + '\n'
writeFileSync(join(output, 'samples.csv'), csv(valid))
writeFileSync(join(output, 'invalid-attempts.csv'), csv(invalid))
const groups = Object.groupBy(valid, row => [row.phase, row.policy, row.target].join('/'))
const summaries = Object.fromEntries(Object.entries(groups).map(([key, group]) => [key, {
  count: group.length,
  ...Object.fromEntries(columns.flatMap(column => {
    if (['repetition', 'attempt'].includes(column)) return []
    const values = group.map(row => row[column]).filter(Number.isFinite)
    if (!values.length) return []
    return [[column, { median: percentile(values, 0.5), min: Math.min(...values), max: Math.max(...values) }]]
  })),
}]))
writeFileSync(join(output, 'summary.json'), JSON.stringify(summaries, null, 2) + '\n')
writeFileSync(join(output, 'batch-samples.json'), JSON.stringify(valid.map(({ phase, policy, target, requestId, batchesRaw }) =>
  ({ phase, policy, target, requestId, batches: batchesRaw })), null, 2) + '\n')
console.table(Object.groupBy(valid, row => [row.phase, row.policy].join('/')), ['length'])
console.log('Invalid attempts:', invalid.length)
