import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { constants } from 'node:fs'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

const reports = 'reports/3d/meshopt/experiment-5.3-meshopt'
const json = async file => JSON.parse(await readFile(file, 'utf8'))
const { assets, recommended, totals } = await json(join(reports, 'collection.json'))
const verified = await json(join(reports, 'independent-verification.json'))
const { assets: sourcePins } = await json('reports/3d/inventory/stage-a-model-inventory/runtime-asset-manifest.json')
const stage = '3d/instrument-pack-staging/meshopt-mixed'

async function verify(file, size, sha256) {
  const bytes = await readFile(file)
  assert.equal(bytes.length, size, file)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256, file)
  return size
}

assert.equal(assets.length, 16)
assert.equal(Object.keys(recommended).length, 11)
const entries = []
for (const asset of assets) {
  const pin = sourcePins.find(row => row.assetPath === asset.path)
  assert.equal(pin.sha256, asset.sourceSha256)
  assert.equal(pin.bytes, asset.sourceBytes)
  await verify(asset.local, asset.sourceBytes, asset.sourceSha256)
  const route = recommended[asset.path] ?? asset.path
  if (recommended[asset.path]) {
    const record = verified.find(row => row.id === asset.id)
    assert.equal(record.unpackedSha256, pin.sha256)
    assert.equal(record.derivativeSha256, asset.derivative.sha256)
    assert.equal(record.packaged.numErrors, 0)
    await verify(asset.derivative.file, asset.derivative.bytes, asset.derivative.sha256)
  }
  entries.push({ original: asset.path, path: stage + '/' + route.slice(3),
    file: recommended[asset.path] ? asset.derivative.file : asset.local,
    bytes: recommended[asset.path] ? asset.derivative.bytes : asset.sourceBytes,
    sha256: recommended[asset.path] ? asset.derivative.sha256 : asset.sourceSha256 })
}
assert.equal(entries.reduce((sum, entry) => sum + entry.bytes, 0), totals.mixed)

const routes = {}
for (const entry of entries) {
  const destination = join('public', entry.path)
  await mkdir(dirname(destination), { recursive: true })
  try {
    await copyFile(entry.file, destination, constants.COPYFILE_EXCL)
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
  }
  await verify(destination, entry.bytes, entry.sha256)
  routes[entry.original] = entry.path
}
await writeFile(join('public', stage, 'routes.json'), JSON.stringify(routes, null, 2) + '\n')
console.log(`Verified and staged ${entries.length} files, including ${Object.keys(recommended).length} pinned Meshopt derivatives, totaling ${totals.mixed} bytes.`)
