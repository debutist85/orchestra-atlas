import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const directory = 'reports/3d/meshopt/experiment-5.1-meshopt'
function percentile(values, fraction) {
  const sorted = values.toSorted((a, b) => a - b)
  const i = (sorted.length - 1) * fraction
  return sorted[Math.floor(i)] + (sorted[Math.ceil(i)] - sorted[Math.floor(i)]) * (i % 1)
}
const rows = readdirSync(directory, { withFileTypes: true })
  .filter(entry => entry.isDirectory())
  .flatMap(entry => {
    try {
      return JSON.parse(readFileSync(join(directory, entry.name, 'trials.json'))).trials.map(trial => ({ entry: entry.name, trial }))
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
      return []
    }
  }).map(({ entry, trial }) => {
    const trace = trial.timeline ?? []
    const time = name => trace.find(event => event.name === name)?.timeMs
    const elapsed = (a, b) => time(b) - time(a)
    const startup = trial.startup?.events ?? []
    const startupTime = name => startup.find(event => event.name === 'startup:' + name)?.timeMs
    const decodeEnd = trace.findLast(event => event.name === 'meshopt:decode-end')?.timeMs
    const frames = trial.responsiveness?.frames ?? []
    const gaps = frames.slice(1).map((end, i) => ({ start: frames[i], end, size: end - frames[i] }))
    const peak = (start, end) => {
      const values = gaps.filter(gap => gap.end > start && gap.start < end).map(gap => gap.size)
      return values.length ? Math.max(...values) : undefined
    }
    const delivered = trial.cache?.during?.[0]
    const encoded = delivered?.finish?.encodedDataLength
    const match = /^(exact-cold|exact|original|quantized)-([a-z-]+?)(?:-\d+)?$/.exec(entry)
    return {
      entry, policy: match?.[1], phase: match?.[2], repetition: trial.repetition, attempt: trial.attempt,
      requestId: trial.requestId, outcome: trial.outcome, failure: trial.failure,
      verified: trial.assetIdentity?.verified, cache: trial.cache?.cacheLookup,
      bodyBytes: trace.find(e => e.name === 'fetch:body')?.details.bytes, cdpEncodedBytes: encoded,
      mapInteractive: trial.startup?.interactive, navigationReady: time('public:ready'),
      exploreToStage: elapsed('explore:accepted', 'stage:start'), exploreToFetch: elapsed('explore:accepted', 'fetch:start'),
      transfer: elapsed('fetch:start', 'fetch:body'),
      initialize: (startupTime('meshopt:initialize-end') ?? time('meshopt:initialize-end')) -
        (startupTime('meshopt:initialize-start') ?? time('meshopt:initialize-start')),
      wasmWait: (startupTime('meshopt:initialize-end') ?? time('meshopt:initialize-end')) -
        (startupTime('meshopt:wasm-wait-start') ?? time('meshopt:wasm-wait-start')),
      preparedDecoder: startupTime('meshopt:initialize-end') <= time('explore:accepted'),
      meshoptDecodeWindow: decodeEnd - time('meshopt:decode-start'), meshoptDecodes: trace.filter(e => e.name === 'meshopt:decode-end').length,
      parse: elapsed('parse:start', 'parse:end'),
      attach: elapsed('attach:start', 'attach:end'), configure: elapsed('configure:start', 'configure:end'),
      textures: elapsed('textures:start', 'textures:end'), shader: elapsed('shader:start', 'shader:end'),
      firstPreparedRender: elapsed('render:start', 'render:return'),
      postDownload: elapsed('fetch:body', 'public:ready'), exploreReady: elapsed('explore:accepted', 'public:ready'),
      reveal: elapsed('explore:accepted', 'reveal-animation:start'), settled: elapsed('explore:accepted', 'reveal:settled'),
      rafMedian: gaps.length ? percentile(gaps.map(gap => gap.size), .5) : undefined,
      rafP95: gaps.length ? percentile(gaps.map(gap => gap.size), .95) : undefined,
      gap: peak(0, Infinity), decodeGap: peak(time('meshopt:decode-start'), decodeEnd), parseGap: peak(time('parse:start'), time('parse:end')),
      pendingGap: peak(time('map-preparation:end'), time('reveal-animation:start')),
      revealGap: peak(time('reveal-animation:start'), time('reveal:settled')),
      gaps33: gaps.length ? gaps.filter(gap => gap.size > 33).length : undefined,
      gaps50: gaps.length ? gaps.filter(gap => gap.size > 50).length : undefined,
      gaps100: gaps.length ? gaps.filter(gap => gap.size > 100).length : undefined,
      longTasks: trial.responsiveness?.longTasks?.length,
    }
  })
const valid = rows.filter(row => row.outcome === 'ready' && !row.failure)
const columns = Object.keys(rows[0] ?? {})
const csv = records => [columns.join(','), ...records.map(row => columns.map(key => JSON.stringify(
  Number.isNaN(row[key]) ? '' : row[key] ?? '',
)).join(','))].join('\n') + '\n'
writeFileSync(join(directory, 'samples.csv'), csv(valid))
writeFileSync(join(directory, 'invalid-attempts.csv'), csv(rows.filter(row => !valid.includes(row))))
const groups = Object.groupBy(valid, row => row.policy + '/' + row.phase)
const result = Object.fromEntries(Object.entries(groups).map(([name, group]) => [name, { count: group.length,
  ...Object.fromEntries(columns.flatMap(column => {
    if (['repetition','attempt'].includes(column)) return []
    const v = group.map(row => row[column]).filter(Number.isFinite)
    if (!v.length) return []
    const min = Math.min(...v), max = Math.max(...v)
    return [[column, { median: percentile(v, .5), min, max, range: max - min }]]
  })),
}]))
writeFileSync(join(directory, 'summary.json'), JSON.stringify(result, null, 2) + '\n')
console.table(Object.groupBy(valid, row => row.policy + '/' + row.phase), ['length'])
