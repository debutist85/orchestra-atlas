import { readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const folder = 'reports/3d/publication/experiment-5.5-protected-delivery'
const rows = []
for (const name of (await readdir(folder)).sort()) {
  const match = name.match(/^([abc])-(ordinary|throttled|reuse|warm)(?:-(\d))?$/)
  if (!match) continue
  const report = await readFile(join(folder, name, 'trials.json'), 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error
  })
  if (!report) continue
  const [, variant, profile, round] = match
  for (const trial of JSON.parse(report).trials) {
    const timeline = trial.timeline ?? []
    const time = name => timeline.find(event => event.name === name)?.timeMs
    const elapsed = (start, end) => Number.isFinite(time(start)) && Number.isFinite(time(end)) ? time(end) - time(start) : null
    const asset = trial.cache?.during?.find(record => record.response?.status === 200)
    const before = Math.max(0, ...(trial.cache?.before ?? []).map(record => record.sequence))
    const acquisitionNetwork = trial.network?.filter(record => record.sequence > before)
    const session = acquisitionNetwork?.filter(record => record.url.endsWith('/session') && record.response?.status === 200)
    const maxGap = (start, end) => {
      const frames = trial.responsiveness?.frames.filter(ms => ms >= time(start) && ms <= time(end)) ?? []
      return frames.length > 1 ? Math.max(...frames.slice(1).map((ms, index) => ms - frames[index])) : null
    }
    rows.push({
      variant, profile, round, outcome: trial.outcome, failure: trial.failure,
      valid: trial.outcome === 'ready' && trial.cache?.verified && trial.environmentVerified && trial.disposeVerified,
      startupAssetFree: trial.startup?.noModel,
      sessionMs: elapsed('delivery:session-start', 'delivery:session-end'),
      sessionTransferBytes: session?.reduce((sum, record) => sum + (record.finish?.encodedDataLength ?? 0), 0),
      sessionRequests: session?.length,
      preflights: acquisitionNetwork?.filter(record => (record.method === 'OPTIONS' || record.type === 'Preflight') && record.url.includes('/__asset-experiment/')).length,
      assetResponseMs: elapsed('fetch:start', 'fetch:response'),
      bodyTransferMs: elapsed('fetch:response', 'fetch:body'),
      fullAssetMs: elapsed('fetch:start', 'fetch:body'),
      assetTransferBytes: asset?.finish?.encodedDataLength,
      assetBodyBytes: timeline.find(event => event.name === 'fetch:body')?.details?.bytes,
      decryptMs: elapsed('delivery:decrypt-start', 'delivery:decrypt-end'),
      parseMs: elapsed('parse:start', 'parse:end'),
      readyMs: trial.totalMs,
      pendingFrameGapMs: maxGap('explore:accepted', 'public:ready'),
      longTasks: trial.responsiveness?.longTasks?.length,
      httpCache: trial.cache?.source,
      decodedCache: trial.cache?.cacheLookup,
    })
  }
}
const metricKeys = ['sessionMs', 'sessionTransferBytes', 'assetResponseMs', 'bodyTransferMs', 'fullAssetMs',
  'assetTransferBytes', 'assetBodyBytes', 'decryptMs', 'parseMs', 'readyMs', 'pendingFrameGapMs', 'longTasks']
const summaries = []
for (const profile of ['ordinary', 'throttled', 'reuse', 'warm']) for (const variant of ['a', 'b', 'c']) {
  const sample = rows.filter(row => row.variant === variant && row.profile === profile && row.valid)
  const metrics = Object.fromEntries(metricKeys.map(key => {
    const values = sample.map(row => row[key]).filter(Number.isFinite).sort((a, b) => a - b)
    const middle = Math.floor(values.length / 2)
    return [key, values.length ? {
      median: values.length % 2 ? values[middle] : (values[middle - 1] + values[middle]) / 2,
      min: values[0], max: values.at(-1),
    } : null]
  }))
  summaries.push({ profile, variant, count: sample.length, metrics })
}
await writeFile(join(folder, 'results.json'), JSON.stringify({ rows, summaries }, null, 2) + '\n')
for (const { profile, variant, count, metrics } of summaries) {
  console.log(profile, variant, count, ...metricKeys.map(key => metrics[key]?.median.toFixed(1) ?? '—'))
}
