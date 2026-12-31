import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { createRequire } from 'node:module'
import { parseContainer, sha256 } from '../lib/gltf-inventory.mjs'
import { imageBytes, pack, pixels, readJson } from './texture-consolidate.mjs'

const sharp = createRequire(new URL('../../package.json', import.meta.url))('sharp')
const baseline = 'reports/3d/textures/experiment-6.2-final-textures/final-collection-v1.json'
const report = 'reports/3d/debranding/instrument-debranding'
const previous = '3d/instrument-pack-staging/meshopt-final-v1'
const stage = '3d/instrument-pack-staging/meshopt-final-v2'
const manifest = await readJson(baseline)
assert.equal(manifest.version, 'meshopt-final-v1')
const notes = {
  trombone: 'Removed the mirrored Yamaha lettering from the slide-brace badge color and specular maps. Preserved the black face, gold rim and geometry.',
  piano: 'Removed the Flügel wordmarks and emblems from the dedicated side and keyboard-panel decal. Preserved the underlying lacquer, geometry and original material settings.',
}
const edits = {
  trombone: {
    37: { region: [53, 31, 122, 49], donor: [87, 53] },
    40: { region: [105, 62, 245, 98], donor: [173, 106] },
  },
  piano: {
    11: { fill: [128, 128, 255, 255] },
    12: { fill: [255, 51, 0, 255] },
    13: { fill: [0, 0, 0, 0] },
  },
}

await mkdir(report, { recursive: true })
const json = (path, data) => writeFile(path, JSON.stringify(data, null, 2) + '\n')
const evidence = []
for (const row of manifest.assets) {
  const id = row.identities[0]
  const before = await readFile(join('public', row.runtime.path))
  assert.equal(sha256(before), row.runtime.sha256)
  assert.equal(before.length, row.runtime.bytes)
  if (!Object.hasOwn(edits, id)) continue

  const source = parseContainer(before, 'glb')
  const replacements = new Map()
  for (const [index, edit] of Object.entries(edits[id])) {
    const { data, info } = await pixels(imageBytes(source, Number(index)))
    const offset = (x, y) => (y * info.width + x) * 4
    if (edit.fill) {
      for (let i = 0; i < data.length; i += 4) data.set(edit.fill, i)
    } else {
      const [left, top, right, bottom] = edit.region
      const donor = Buffer.from(data.subarray(offset(...edit.donor), offset(...edit.donor) + 4))
      for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) {
        const blend = Math.min(1, (x - left) / 3, (right - x) / 3, (y - top) / 3, (bottom - y) / 3)
        const i = offset(x, y)
        for (let c = 0; c < 4; c++) data[i + c] = Math.round(data[i + c] * (1 - blend) + donor[c] * blend)
      }
    }
    const png = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer()
    replacements.set(source.document.images[index].bufferView, png)
  }

  const { file, viewMap, imageMap } = pack(source, structuredClone(source.document), replacements)
  const prior = row.runtime
  const path = join(stage, id, basename(prior.path))
  await mkdir(dirname(join('public', path)), { recursive: true })
  await writeFile(join('public', path), file)
  row.rollback = prior
  row.runtime = { ...prior, path, sha256: sha256(file), bytes: file.length }
  row.textureHistory.debranding = { modifications: notes[id], images: Object.keys(edits[id]).map(Number) }
  // Keep the source licence records associated with the source asset hashes.
  // This notice belongs only to the new local derivative.
  row.modificationNotice = notes[id]
  const sourceNotice = row.attribution.find(record => record.id === id).reference
  const notice = await readJson(sourceNotice)
  row.modificationNoticePath = join(report, id + '-modification-notice.json')
  await json(row.modificationNoticePath, {
    ...notice,
    sourceNotice,
    assetPath: row.runtime.path,
    assetSha256: row.runtime.sha256,
    modifications: [notice.modifications, notes[id]].filter(Boolean).join(' '),
  })
  evidence.push({ id, baseline: prior.path, candidate: path, viewMap, imageMap, edits: edits[id] })
}
assert.equal(evidence.length, 2)
manifest.version = 'meshopt-final-v2'
manifest.checkpoint = 'instrument-debranding'
manifest.rollbackStage = previous
manifest.totals.final = manifest.assets.reduce((sum, row) => sum + row.runtime.bytes, 0)
manifest.totals.savedFromStageA = manifest.totals.stageA - manifest.totals.final
const routes = Object.fromEntries(manifest.assets.map(row => [row.cataloguePath, row.runtime.path]))
await Promise.all([
  json(join(report, 'final-collection-v2.json'), manifest),
  json(join(report, 'verification-input.json'), evidence),
  json(join('public', stage, 'manifest.json'), manifest),
  json(join('public', stage, 'routes.json'), routes),
])
