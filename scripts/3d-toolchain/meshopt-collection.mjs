import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)
const root = 'reports/3d/meshopt/experiment-5.3-meshopt'
const baseline = join(root, 'sources')
const derivatives = join(root, 'derivatives')
const origin = 'http://127.0.0.1:4176'
const inventory = JSON.parse(await readFile('reports/3d/inventory/stage-a-model-inventory/instrument-models.json')).models
const sourceManifest = JSON.parse(await readFile('reports/3d/inventory/stage-a-model-inventory/runtime-asset-manifest.json'))
const targets = JSON.parse(await readFile('reports/3d/benchmarks/stage-b1-model-benchmark/asset-identity.json')).targets
const fileHash = data => createHash('sha256').update(data).digest('hex')
const data = async file => JSON.parse(await readFile(file))
await mkdir(baseline, { recursive: true })
await mkdir(derivatives, { recursive: true })
assert.equal(sourceManifest.assets.length, 16)

const assets = []
for (const pin of sourceManifest.assets) {
  const match = Object.entries(targets).find(([, target]) => target.assetPath === pin.assetPath)
  assert(match)
  const [target, benchmark] = match
  assert.equal(benchmark.sha256, pin.sha256)
  assert.equal(benchmark.bytes, pin.bytes)
  assert.equal(benchmark.upstream, pin.sourceUrl)
  const model = inventory.find(entry => entry.localPath === pin.assetPath)
  assert.equal(model.sha256, pin.sha256)
  const licenceStem = basename(pin.assetPath, '.glb')
  const licenceFile = 'public/licenses/optimized/' + licenceStem + '.json'
  const attribution = await Promise.all(pin.instrumentIds.map(id => data(id === 'viola'
    ? 'public/licenses/optimized/viola.json' : licenceFile)))
  assert(attribution.every(record => record.assetSha256 === pin.sha256))
  const id = benchmark.instrument
  const local = ['flute', 'violin'].includes(id) ? `reports/3d/toolchain/3d-optimization/baseline/${id}.glb` : join(baseline, licenceStem + '.glb')
  assets.push({ id, target, identities: pin.instrumentIds, path: pin.assetPath, url: pin.sourceUrl, local,
    attribution, licenceFile, sourceBytes: pin.bytes, sourceSha256: pin.sha256,
    geometryBytes: model.payload.geometryBytes, imageBytes: model.payload.imageBytes,
    triangles: model.geometry.uniqueTriangles, sceneTriangles: model.geometry.defaultSceneTriangles,
    extensions: model.compression.extensionsUsed })
}

async function verify(file, bytes, sha256) {
  const buffer = await readFile(file)
  assert.equal(buffer.length, bytes)
  assert.equal(fileHash(buffer), sha256)
}

async function acquire(asset) {
  if (existsSync(asset.local)) return verify(asset.local, asset.sourceBytes, asset.sourceSha256)
  const temporary = asset.local + '.download'
  await run('curl', ['--fail', '--silent', '--show-error', '--max-time', '90', '--retry', '2', asset.url, '-o', temporary])
  await verify(temporary, asset.sourceBytes, asset.sourceSha256)
  const { link, chmod, unlink } = await import('node:fs/promises')
  await chmod(temporary, 0o444)
  await link(temporary, asset.local)
  await unlink(temporary)
}

if (process.argv[2] === 'fetch') {
  let failed = false
  for (let i = 0; i < assets.length; i += 4) {
    const group = await Promise.allSettled(assets.slice(i, i + 4).map(acquire))
    for (const [j, result] of group.entries()) {
      failed ||= result.status === 'rejected'
      console.log(assets[i + j].id, result.status, result.status === 'rejected' ? String(result.reason) : '')
    }
  }
  process.exit(failed ? 1 : 0)
}

async function compress(asset) {
  await verify(asset.local, asset.sourceBytes, asset.sourceSha256)
  asset.sourceVerified = true
  const directory = asset.id === 'flute'
    ? 'reports/3d/toolchain/3d-optimization/derivatives/meshopt-exact-flute-5.2'
    : join(derivatives, asset.id)
  const command = ['scripts/3d-toolchain/meshopt-exact.mjs', '--input', asset.local, '--output', directory, '--asset', asset.id,
    '--sha256', asset.sourceSha256, '--attribution', asset.licenceFile]
  if (!existsSync(join(directory, 'manifest.json'))) await run(process.execPath, command)
  const result = await data(join(directory, 'manifest.json'))
  assert.equal(result.input.sha256, asset.sourceSha256)
  assert.equal(result.asset, asset.id)
  assert(result.threeVerified)
  const report = await data(join(directory, 'validator.json'))
  assert.equal(report.issues.numErrors, 0)
  const file = join(directory, result.output.file)
  await verify(file, result.output.bytes, result.output.sha256)
  assert.equal(result.decodedBytes, asset.geometryBytes)
  return { file, bytes: result.output.bytes, sha256: result.output.sha256,
    encodedGeometryBytes: result.encodedBytes, validated: true, directory,
    command: asset.id === 'flute' ? 'Verified and reused Experiment 5.2 derivative' : [process.execPath, ...command] }
}
for (const asset of assets) {
  try {
    asset.derivative = await compress(asset)
    asset.savings = asset.sourceBytes - asset.derivative.bytes
    asset.percent = 100 * asset.savings / asset.sourceBytes
    asset.recommended = asset.percent >= 10 && asset.savings >= 100000 ? 'compressed' : 'original'
    console.log(asset.id, asset.derivative.bytes, asset.percent.toFixed(1), asset.recommended)
  } catch (error) {
    asset.recommended = 'original'
    asset.failure = error.stderr ?? String(error)
    console.error(asset.id, asset.failure)
  }
}
const totals = {
  source: assets.reduce((sum, a) => sum + a.sourceBytes, 0),
  allCandidates: assets.reduce((sum, a) => sum + (a.derivative?.bytes ?? a.sourceBytes), 0),
  mixed: assets.reduce((sum, a) => sum + (a.recommended === 'compressed' ? a.derivative.bytes : a.sourceBytes), 0),
}
assert.equal(totals.source, sourceManifest.totalBytes)
const encoder = await data('scripts/3d-toolchain/node_modules/meshoptimizer/package.json')
const variants = Object.fromEntries(assets.filter(a => a.derivative).map(a => [a.path, a.path.replace(/\.glb$/, '.meshopt.glb')]))
const recommended = Object.fromEntries(assets.filter(a => a.recommended === 'compressed').map(a => [a.path, variants[a.path]]))
await writeFile(join(root, 'collection.json'), JSON.stringify({ encoder: encoder.version, totals, variants, recommended, assets }, null, 2) + '\n')
for (const [label, mapping] of Object.entries({original:{}, all:variants, mixed:recommended})) {
  const pins = Object.fromEntries(assets.map(a => {
    const identity = mapping[a.path] ? a.derivative : { bytes: a.sourceBytes, sha256: a.sourceSha256 }
    return [a.target, { instrument: a.id, bytes: identity.bytes, sha256: identity.sha256, etag: '"' + identity.sha256 + '"',
      url: origin + '/__media/' + (mapping[a.path] ?? a.path) }]
  }))
  await writeFile(join(root, 'pins-' + label + '.json'), JSON.stringify({ targets: pins }, null, 2) + '\n')
}
