import assert from 'node:assert/strict'
import { constants } from 'node:fs'
import { copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { sha256 } from '../lib/gltf-inventory.mjs'

const readJson = async path => JSON.parse(await readFile(path, 'utf8'))
const phase = 'reports/3d/textures/experiment-6.2-final-textures'
const previous = '3d/instrument-pack-staging/meshopt-mixed'
const stage = '3d/instrument-pack-staging/meshopt-final-v1'
const approved = {
  bassoon: '0fa55dd0d5f69158cab5e5c29cbfdb6d79515b536fa928f508565241c529e27a',
  tuba: '49e85bc517b0cdd8140a86daf0b8f6c9bfa52fb5451dabda7dd708227ec2c121',
}
const { assets, recommended, totals } = await readJson('reports/3d/meshopt/experiment-5.3-meshopt/collection.json')
const routes = await readJson(join('public', previous, 'routes.json'))
const candidates = await readJson(phase + '/manifest.json')
const checks = await readJson(phase + '/verification.json')
const bassoon = (await readJson('reports/3d/textures/experiment-6.1-texture-consolidation/manifest.json')).find(row => row.id === 'bassoon')

async function assertPin(file, pin) {
  const bytes = await readFile(file)
  assert.equal(bytes.length, pin.bytes, file)
  assert.equal(sha256(bytes), pin.sha256, file)
}

const entries = []
for (const asset of assets) {
  const name = basename(asset.path, '.glb')
  const baselinePath = routes[asset.path]
  const geometryCompression = recommended[asset.path] ? 'EXT_meshopt_compression (exact)' : 'none'
  const baseline = recommended[asset.path] ? asset.derivative : { bytes: asset.sourceBytes, sha256: asset.sourceSha256 }
  await assertPin(join('public', baselinePath), baseline)
  const candidate = name === 'bassoon' ? bassoon : candidates.find(row => row.id === name && approved[row.id])
  if (candidate) {
    assert.equal(candidate.before.sha256, baseline.sha256)
    assert.equal(candidate.after.sha256, approved[name])
    if (name !== 'bassoon') {
      const check = checks.find(row => row.id === name)
      assert.equal(check.validator.numErrors, 0)
      assert.equal(check.sourceSha256, baseline.sha256)
      assert.equal(check.derivativeSha256, candidate.after.sha256)
      assert(baseline.bytes - candidate.after.bytes >= 150000)
      assert(check.before.estimatedGpuBytes - check.after.estimatedGpuBytes >= 5 * 1048576)
      assert.equal(check.before.textureObjects - check.after.textureObjects, 3)
    }
  }
  const final = candidate?.after ?? { bytes: baseline.bytes, sha256: baseline.sha256 }
  const file = candidate?.candidate ?? join('public', baselinePath)
  await assertPin(file, final)
  const path = stage + baselinePath.slice(previous.length)
  const attribution = await Promise.all(asset.identities.map(async id => {
    const reference = id === 'viola' ? 'public/licenses/optimized/viola.json' : asset.licenceFile
    const { verificationStatus, license, creator, sourceUrl } = await readJson(reference)
    return { id, reference, creator, sourceUrl, license, verificationStatus }
  }))
  const licence = attribution[0].license
  const delivery = licence === 'Royalty Free License (no AI)' ? 'protected'
    : ['CC0 1.0', 'CC BY 4.0'].includes(licence) ? 'public' : 'unresolved'
  entries.push({ file, asset: {
    identities: asset.identities, shared: asset.identities.length > 1, cataloguePath: asset.path,
    original: { bytes: asset.sourceBytes, sha256: asset.sourceSha256, url: asset.url },
    rollback: { path: baselinePath, bytes: baseline.bytes, sha256: baseline.sha256 },
    runtime: { path, ...final, geometryCompression },
    textureHistory: {
      prior: 'Optimized source textures and modification history in the linked attribution records',
      final: candidate?.parameters ?? null,
      evidence: !candidate ? null : name === 'bassoon'
        ? 'reports/3d/textures/experiment-6.1-texture-consolidation/verification.json' : phase + '/verification.json',
      benchmark: !candidate ? null : name === 'bassoon'
        ? 'reports/3d/textures/experiment-6.1-texture-consolidation/timing-summary.json' : phase + '/timing-summary.json',
    },
    attribution, delivery,
    publicationRequirements: [
      'Human rights review and correct attribution on the final delivery route',
      'Physical mobile visual, readiness and real-audio continuity validation',
      ...(delivery === 'protected' ? ['Approved private packaging and authenticated browser verification'] : []),
      ...(delivery === 'unresolved' ? ['Confirm Piano NonCommercial, ShareAlike and logo conditions before delivery'] : []),
    ],
  } })
}
const assetsOut = entries.map(entry => entry.asset)
const total = assetsOut.reduce((sum, asset) => sum + asset.runtime.bytes, 0)
assert.equal(assetsOut.length, 16)
assert.equal(assetsOut.reduce((count, asset) => count + asset.identities.length, 0), 17)
assert.equal(assetsOut.filter(asset => asset.textureHistory.final).length, Object.keys(approved).length)
for (const { file, asset } of entries) {
  const destination = join('public', asset.runtime.path)
  await mkdir(dirname(destination), { recursive: true })
  try { await copyFile(file, destination, constants.COPYFILE_EXCL) }
  catch (error) { if (error.code !== 'EEXIST') throw error }
  await assertPin(destination, asset.runtime)
}
const manifest = {
  schemaVersion: 1, version: 'meshopt-final-v1', checkpoint: '6.2', rollbackStage: previous,
  totals: { stageA: totals.source, mixed: totals.mixed, final: total, savedFromStageA: totals.source - total },
  rejected: {
    ...Object.fromEntries(candidates.filter(row => !approved[row.id]).map(row => [row.id, {
      sha256: row.after.sha256, archive: row.candidate, evidence: phase + '/visual-comparison.json',
    }])),
    trombone: {
      sha256: '740f8e1aa60ad8b363081d652576b04575b76794723a13107e801dbe24ff7534',
      archive: 'reports/3d/textures/experiment-6.1-texture-consolidation/trombone.meshopt.glb',
      evidence: 'reports/3d/textures/experiment-6.1-texture-consolidation/safari-channel-comparison.json',
    },
  },
  assets: assetsOut,
}
const write = async (path, data) => writeFile(path, JSON.stringify(data, null, 2) + '\n')
await write(join('public', stage, 'manifest.json'), manifest)
await write(join(phase, 'final-collection-v1.json'), manifest)
const routeFile = join('public', stage, 'routes.json')
const temporary = routeFile + '.' + process.pid
await write(temporary, Object.fromEntries(assetsOut.map(asset => [asset.cataloguePath, asset.runtime.path])))
await rename(temporary, routeFile)
console.log('Final collection:', total, 'bytes across', assetsOut.length, 'assets')
