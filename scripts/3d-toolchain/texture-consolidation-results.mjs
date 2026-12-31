import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { output, readJson } from './texture-consolidate.mjs'

const sharp = createRequire(new URL('../../package.json', import.meta.url))('sharp')
const samples = []
const median = values => {
  const sorted = values.toSorted((a, b) => a - b)
  return sorted.length ? (sorted[Math.floor(sorted.length / 2)] + sorted[Math.floor((sorted.length - 1) / 2)]) / 2 : null
}
function summarizeTrial(browser, variant, label, trial, frames, cacheVerified) {
  const time = name => trial.timeline.find(e => e.name === name)?.timeMs
  const difference = (start, end) => Number.isFinite(time(start)) && Number.isFinite(time(end)) ? time(end) - time(start) : null
  const during = (start, end) => (frames ?? []).filter(mark => mark >= time(start) && mark <= time(end))
  const gaps = list => list.slice(1).map((mark, i) => mark - list[i])
  const max = list => list.length ? Math.max(...list) : null
  const preparation = trial.timeline.find(e => e.name === 'textures:end')
  samples.push({ browser, variant, label, instrument: trial.instrument, outcome: trial.outcome,
    cacheVerified, request: trial.requestId, bodyBytes: trial.timeline.find(e => e.name === 'fetch:body')?.details.bytes,
    lookup: trial.timeline.find(e => e.name === 'resource:lookup')?.details.outcome,
    calls: preparation?.details.calls, prepMs: difference('textures:start', 'textures:end'),
    postBodyMs: difference('fetch:body', 'public:ready'), readyMs: trial.totalMs,
    pendingCadenceMs: median(gaps(during('explore:accepted', 'public:ready'))),
    pendingGapMs: max(gaps(during('explore:accepted', 'public:ready'))),
    textureGapMs: max(gaps(during('textures:start', 'textures:end'))),
  })
}
for (const name of await readdir(output)) {
  const chromium = name.match(/^(baseline|candidate)-(\d|repeat)$/)
  const safari = name.match(/^safari-(bassoon|trombone|tuba|snare-drum|timpani)-(baseline|candidate)-(\d|repeat)\.json$/)
  if (chromium) for (const trial of (await readJson(join(output, name, 'trials.json'))).trials) {
    summarizeTrial('Chromium', chromium[1], chromium[2], trial, trial.responsiveness?.frames, trial.cache?.verified)
  }
  if (safari) {
    const { trial, frames, cacheVerified } = await readJson(join(output, name))
    summarizeTrial('Safari', safari[2], safari[3], trial, frames, cacheVerified)
  }
}
const grouped = Object.groupBy(samples.filter(row => row.outcome === 'ready' && row.cacheVerified),
  row => [row.browser, row.variant, row.instrument, row.label === 'repeat' ? 'repeat' : 'cold'].join('/'))
const summaries = Object.fromEntries(Object.entries(grouped).map(([name, rows]) => [name, {
  count: rows.length, ...Object.fromEntries(['calls', 'prepMs', 'postBodyMs', 'readyMs', 'pendingCadenceMs', 'pendingGapMs', 'textureGapMs'].map(key => {
    const values = rows.map(row => row[key]).filter(Number.isFinite).sort((a, b) => a - b)
    return [key, values.length ? [median(values), values[0], values.at(-1)] : null]
  })),
}]))
await writeFile(output + '/timing-summary.json', JSON.stringify({ samples, summaries }, null, 2) + '\n')

const comparisons = []
for (const browser of ['chromium', 'safari']) {
  const folder = join(output, browser)
  const files = await readdir(folder).catch(error => {
    if (error.code !== 'ENOENT') throw error
    return []
  })
  for (const filename of files.filter(name => /-baseline-.*\.png$/.test(name))) {
    const candidate = filename.replace('-baseline-', '-candidate-')
    if (!files.includes(candidate)) continue
    const a = await sharp(await readFile(join(folder, filename))).removeAlpha().raw().toBuffer({ resolveWithObject: true })
    const b = await sharp(await readFile(join(folder, candidate))).removeAlpha().raw().toBuffer({ resolveWithObject: true })
    if (a.info.width !== b.info.width || a.info.height !== b.info.height) continue
    const { width, height, channels } = a.info
    const diff = Buffer.alloc(a.data.length)
    let changed = 0, over8 = 0, sum = 0
    for (let i = 0; i < diff.length; i += channels) {
      let largest = 0
      for (let c = 0; c < channels; c++) {
        const d = Math.abs(a.data[i + c] - b.data[i + c])
        largest = Math.max(largest, d)
        sum += d
        diff[i + c] = Math.min(255, d * 8)
      }
      changed += Number(largest > 0)
      over8 += Number(largest > 8)
    }
    const compareFile = filename.replace('-baseline-', '-comparison-')
    const difference = await sharp(diff, { raw: { width, height, channels } }).png().toBuffer()
    await sharp({ create: { width: width * 3, height, channels: 3, background: '#000' } }).composite([
      { input: join(folder, filename), left: 0, top: 0 },
      { input: join(folder, candidate), left: width, top: 0 },
      { input: difference, left: width * 2, top: 0 },
    ]).png().toFile(join(folder, compareFile))
    comparisons.push({ browser, compareFile, pixels: width * height, changed, over8, meanAbsolute: sum / diff.length })
  }
}
await writeFile(output + '/visual-comparison.json', JSON.stringify(comparisons, null, 2) + '\n')
console.log(JSON.stringify({ summaries, pairs: comparisons.length }, null, 2))
