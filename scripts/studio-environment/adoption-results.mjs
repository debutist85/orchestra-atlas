import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const output = process.argv[2] ?? 'reports/3d/startup/stage-2.3-adoption'
const datasets = readdirSync(output, { withFileTypes: true })
  .filter(entry => entry.isDirectory())
  .flatMap(entry => {
    try {
      const file = join(output, entry.name, 'trials.json')
      return JSON.parse(readFileSync(file, 'utf8')).trials.map(trial => ({ dataset: entry.name, trial }))
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
      return []
    }
  })

function percentile(values, fraction) {
  const sorted = values.toSorted((a, b) => a - b)
  const index = (sorted.length - 1) * fraction
  const lower = Math.floor(index)
  return sorted[lower] + (sorted[Math.ceil(index)] - sorted[lower]) * (index - lower)
}

function gaps(frames, from = 0, to = Infinity) {
  return frames.slice(1).flatMap((time, index) =>
    frames[index] >= from && time <= to ? [time - frames[index]] : [])
}

const rows = datasets.map(({ dataset, trial }) => {
  const timeline = trial.timeline ?? []
  const mark = name => timeline.find(event => event.name === name)
  const time = name => mark(name)?.timeMs
  const elapsed = (start, end) => time(end) - time(start)
  const startup = trial.startupFinal ?? trial.startup
  const startupTime = name => startup?.events.find(event => event.name === 'startup:' + name)?.timeMs
  const gate = startup?.interactive
  const audioReady = startupTime('audio-ready')
  const mapReady = startupTime('map-first-frame')
  const resources = startup?.resources ?? []
  const bed = resources.find(resource => resource.name.endsWith('/full_orchestra/000.m4a'))
  const atlas = resources.find(resource => resource.name.endsWith('/studio.rgba16f.gzip.bin'))
  const featureStarted = startupTime('feature-start')
  const overlap = bed && Number.isFinite(featureStarted) ? Math.max(0, bed.responseEnd - featureStarted) : undefined
  const frames = trial.responsiveness?.frames ?? []
  const entire = gaps(frames)
  const reveal = time('reveal-animation:start')
  const gap = intervals => intervals.length ? Math.max(...intervals) : undefined
  const textures = mark('textures:end')?.details
  const outgoingEnd = time('map-preparation:end')
  const textureOverlap = (from, to) => Math.max(0,
    Math.min(to, time('textures:end')) - Math.max(from, time('textures:start')))
  return {
    dataset, target: trial.target, scenario: trial.scenario, repetition: trial.repetition, attempt: trial.attempt,
    outcome: trial.outcome, failure: trial.failure, requestId: trial.requestId,
    audioReady, mapReady, mapInteractive: gate, featureStarted, featureReady: startupTime('feature-ready'),
    atlasReady: startupTime('environment-ready'), optionalWait: gate - Math.max(audioReady, mapReady),
    completedTransfer: (startup?.navigation?.transferSize ?? 0) +
      resources.filter(resource => resource.responseEnd <= gate).reduce((sum, resource) => sum + resource.transferSize, 0),
    featureBedOverlap: overlap, atlasEncoded: atlas?.encodedBodySize,
    atlasReuse: mark('environment:acquire')?.details?.source,
    exploreToStage: elapsed('explore:accepted', 'stage:start'),
    stageDuration: elapsed('stage:start', 'stage:end'),
    exploreToFetch: elapsed('explore:accepted', 'fetch:start'),
    glbTransfer: elapsed('fetch:start', 'fetch:body'),
    parse: elapsed('parse:start', 'parse:end'),
    textureCount: textures?.calls,
    texturePreparation: elapsed('textures:start', 'textures:end'),
    textureInit: textures?.initMs,
    textureYield: textures?.yieldMs,
    textureOutgoingOverlap: textureOverlap(time('explore:accepted'), outgoingEnd),
    texturePendingOverlap: textureOverlap(outgoingEnd, reveal),
    textureRevealOverlap: textureOverlap(reveal, time('reveal:settled')),
    shader: elapsed('shader:start', 'shader:end'),
    postDownload: elapsed('fetch:body', 'public:ready'),
    publicReady: elapsed('explore:accepted', 'public:ready'),
    reveal: reveal - time('explore:accepted'),
    settled: elapsed('explore:accepted', 'reveal:settled'),
    rAFMedian: entire.length ? percentile(entire, 0.5) : undefined,
    rAFP95: entire.length ? percentile(entire, 0.95) : undefined,
    maxGap: gap(entire),
    outgoingGap: gap(gaps(frames, time('explore:accepted'), time('map-preparation:end'))),
    pendingGap: gap(gaps(frames, time('map-preparation:end'), reveal)),
    revealGap: gap(gaps(frames, reveal, time('reveal:settled'))),
    textureGap: gap(gaps(frames, time('textures:start'), time('textures:end'))),
    longTasks: trial.responsiveness?.longTasks?.length,
    gapsOver50: frames.length ? entire.filter(value => value > 50).length : undefined,
    gapsOver100: frames.length ? entire.filter(value => value > 100).length : undefined,
  }
})

const columns = Object.keys(rows[0] ?? {})
const csv = data => [columns.join(','), ...data.map(row => columns.map(key => JSON.stringify(
  Number.isNaN(row[key]) ? '' : row[key] ?? '',
)).join(','))].join('\n') + '\n'
const valid = rows.filter(row => row.outcome === 'ready' && !row.failure)
const invalid = rows.filter(row => row.outcome !== 'ready' || row.failure)
writeFileSync(join(output, 'samples.csv'), csv(valid))
writeFileSync(join(output, 'invalid-attempts.csv'), csv(invalid))
const groups = Object.groupBy(valid, row => row.dataset + '/' + row.target)
const summary = Object.fromEntries(Object.entries(groups).map(([key, group]) => {
  const metrics = columns.flatMap(column => {
    if (column === 'repetition' || column === 'attempt') return []
    const values = group.map(row => row[column]).filter(Number.isFinite)
    if (!values.length) return []
    const min = Math.min(...values)
    const max = Math.max(...values)
    return [[column, { median: percentile(values, 0.5), min, max, range: max - min, count: values.length }]]
  })
  return [key, { count: group.length, ...Object.fromEntries(metrics) }]
}))
writeFileSync(join(output, 'summary.json'), JSON.stringify(summary, null, 2) + '\n')
console.table(Object.groupBy(rows, row => row.dataset), ['length'])
