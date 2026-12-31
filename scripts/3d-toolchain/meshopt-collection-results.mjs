import { readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'

const root = 'reports/3d/meshopt/experiment-5.3-meshopt'
const read = async file => JSON.parse(await readFile(join(root, file)))
const { assets, totals, variants, recommended } = await read('collection.json')
const csv = async (file, rows) => {
  const keys = Object.keys(rows[0] ?? {})
  await writeFile(join(root, file), [keys.join(','), ...rows.map(row =>
    keys.map(key => JSON.stringify(row[key] ?? '')).join(','))].join('\n') + '\n')
}
await writeFile(join(root, 'verified-sources.json'), JSON.stringify(assets.map(({ derivative, savings, percent, recommended, failure, ...source }) => source), null, 2) + '\n')
await writeFile(join(root, 'candidate-catalogue.json'), JSON.stringify({
  schemaVersion: 1, status: 'Local only. Publication and mobile review pending.',
  entries: Object.fromEntries(assets.flatMap(a => a.identities.map(id => [id, {
    original: a.path, staged: recommended[a.path] ?? a.path,
    representation: a.recommended, sha256: recommended[a.path] ? a.derivative.sha256 : a.sourceSha256,
    sharedIdentities: a.identities,
  }]))),
}, null, 2) + '\n')
const rights = assets.flatMap(a => a.attribution.map(record => ({
  identity: record.instrumentId, asset: a.path, creator: record.creator, source: record.sourceUrl,
  license: record.license, licenseUrl: record.licenseUrl, existingNotice: record.modifications,
  derivativeNotice: a.derivative ? 'Exact Meshopt encoding. Decoded geometry and embedded images are unchanged.' : '',
  status: record.verificationStatus,
  blocker: record.license.includes('Royalty Free')
    ? 'Confirm purchase-specific terms, permitted direct GLB hosting and attribution with rights owner.'
    : record.license.includes('NC-SA')
      ? 'Confirm noncommercial and share-alike obligations for the intended distribution.'
      : 'Confirm source license, credit requirements and public derivative hosting in human review.',
  provenanceNotes: record.notes,
})))
await csv('rights.csv', rights)
const compression = assets.map(a => ({
  asset: a.id, identities: a.identities.join('/'), originalBytes: a.sourceBytes, compressedBytes: a.derivative?.bytes,
  originalGeometryBytes: a.geometryBytes, compressedGeometryBytes: a.derivative?.encodedGeometryBytes,
  imageBytes: a.imageBytes, saved: a.savings, reductionPercent: a.percent,
  triangles: a.triangles, sceneTriangles: a.sceneTriangles, decodedGeometryBytes: a.geometryBytes,
  validated: Boolean(a.derivative), recommended: a.recommended,
}))
await csv('compression.csv', compression)
const rows = []
for (const name of await readdir(root)) {
  if (!/^(original|all|mixed)-(visual|portrait|throttled-\d+|mixed-switch|mixed-reuse)$/.test(name)) continue
  let trials
  try { trials = (await read(name + '/trials.json')).trials } catch (error) {
    if (error.code !== 'ENOENT') throw error
    continue
  }
  for (const trial of trials) {
    const dates = trial.timeline ?? []
    const time = key => dates.find(e => e.name === key)?.timeMs
    const elapsed = (a, b) => time(b) - time(a)
    const frames = trial.responsiveness?.frames ?? []
    const peak = (start, end) => {
      const overlaps = frames.slice(1).flatMap((t, i) => t > start && frames[i] < end ? [t - frames[i]] : [])
      return overlaps.length ? Math.max(...overlaps) : null
    }
    const lastDecode = dates.findLast(e => e.name === 'meshopt:decode-end')?.timeMs
    rows.push({ block: name, target: trial.target, scenario: trial.scenario, round: trial.repetition, attempt: trial.attempt,
      requestId: trial.requestId, outcome: trial.outcome, failure: trial.failure,
      identity: trial.assetIdentity?.verified, stageDisposed: trial.disposeVerified, environment: trial.environmentVerified,
      visual: trial.visual?.status, bodyBytes: dates.find(e => e.name === 'fetch:body')?.details.bytes,
      transferBytes: trial.cache?.during?.[0]?.finish?.encodedDataLength,
      textureCalls: dates.find(e => e.name === 'textures:end')?.details.calls,
      decodeCount: dates.filter(e => e.name === 'meshopt:decode-end').length,
      transferMs: elapsed('fetch:start','fetch:body'), parseMs: elapsed('parse:start','parse:end'),
      decodeMs: lastDecode - time('meshopt:decode-start'), postDownloadMs: elapsed('fetch:body','public:ready'),
      readyMs: elapsed('explore:accepted','public:ready'),
      pendingGap: peak(time('map-preparation:end'),time('reveal-animation:start')),
      revealGap: peak(time('reveal-animation:start'),time('reveal:settled')),
      parseGap: peak(time('parse:start'),time('parse:end')),
      longTasks: trial.responsiveness?.longTasks?.length,
    })
  }
}
const valid = rows.filter(row => row.outcome === 'ready' && !row.failure)
await csv('samples.csv', valid)
await csv('invalid-attempts.csv', rows.filter(row => !valid.includes(row)))
const metrics = Object.fromEntries(Object.entries(Object.groupBy(valid.filter(row => row.block.includes('-throttled-')),
  row => row.block.split('-')[0] + '/' + row.target)).map(([key, group]) => [key, { count: group.length,
    ...Object.fromEntries(Object.keys(group[0]).flatMap(column => {
      if (['round','attempt'].includes(column)) return []
      const values = group.map(row => row[column]).filter(Number.isFinite).toSorted((a, b) => a - b)
      return values.length ? [[column, { median: values[Math.floor(values.length / 2)], min: values[0], max: values.at(-1) }]] : []
    })),
  }]))
await writeFile(join(root, 'performance-summary.json'), JSON.stringify(metrics, null, 2) + '\n')

const visual = []
async function pixels(relative) {
  try {
    return await sharp(join(root, relative)).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  } catch (error) {
    if (error.message.includes('Input file is missing')) return null
    throw error
  }
}
async function compare(label, left, right) {
  const [a, b] = await Promise.all([pixels(left), pixels(right)])
  if (!a || !b) return
  if (a.info.width !== b.info.width || a.info.height !== b.info.height) throw Error('Mismatched image dimensions: ' + label)
  let changed = 0, aboveEight = 0, max = 0, sum = 0
  for (let i = 0; i < a.data.length; i += 3) {
    const delta = Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2]))
    if (delta) changed++
    if (delta > 8) aboveEight++
    max = Math.max(max, delta)
    sum += delta
  }
  visual.push({ label, left, right, changed, aboveEight, max, mean: sum / (a.data.length / 3), pixels: a.data.length / 3 })
}
for (const asset of assets.filter(a => a.derivative)) for (const kind of ['visual','portrait']) {
  const file = 'A-' + asset.target.replace('/', '-') + '-1-visible.png'
  await compare(asset.id + '/' + kind, 'original-' + kind + '/' + file, 'all-' + kind + '/' + file)
}
for (const view of ['landscape','rotated','zoomed','keys','hotspot']) {
  await compare('horn/' + view, 'original-' + view + '.png', 'all-' + view + '.png')
}
await writeFile(join(root, 'visual-comparison.json'), JSON.stringify(visual, null, 2) + '\n')
console.log(totals, Object.keys(variants).length, Object.keys(recommended).length, valid.length)
console.table(visual.map(({label,changed,aboveEight,max,mean})=>({label,changed,aboveEight,max,mean})))
