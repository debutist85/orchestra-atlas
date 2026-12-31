import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import validator from 'gltf-validator'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { parseContainer, sha256 } from '../lib/gltf-inventory.mjs'
import { verifyWithThree } from '../lib/gltf-verify.mjs'
import { imageBytes, meshopt, pixels, readJson, viewBytes } from './texture-consolidate.mjs'

const root = 'reports/3d/debranding/instrument-debranding'
const manifest = await readJson(root + '/final-collection-v2.json')
for (const { runtime } of manifest.assets) {
  const file = await readFile('public/' + runtime.path)
  assert.equal(sha256(file), runtime.sha256)
  assert.equal(file.length, runtime.bytes)
}

await MeshoptDecoder.ready
const results = []
const structure = ({ bufferViews, buffers, ...rest }) => rest
const layout = ({ byteOffset, byteLength, extensions, ...fields }) => ({
  ...fields,
  extensions: Object.fromEntries(Object.entries(extensions ?? {}).map(
    ([name, { byteOffset: offset, ...extension }]) => [name, extension],
  )),
})
for (const row of await readJson(root + '/verification-input.json')) {
  const paths = [row.baseline, row.candidate].map(path => 'public/' + path)
  const [before, after] = await Promise.all(paths.map(path => readFile(path)))
  const [a, b] = [before, after].map(file => parseContainer(file, 'glb'))
  assert.deepEqual(structure(a.document), structure(b.document))
  assert.deepEqual(a.document.buffers.slice(1), b.document.buffers.slice(1))
  assert.equal(a.document.bufferViews.length, b.document.bufferViews.length)
  const imageViews = new Set(a.document.images.map(image => image.bufferView))
  let streams = 0
  for (const [index, original] of a.document.bufferViews.entries()) {
    const next = b.document.bufferViews[index]
    assert.deepEqual(layout(original), layout(next))
    if (imageViews.has(index)) continue
    assert.equal(original.byteLength, next.byteLength)
    if (original.buffer === 0) assert(viewBytes(a.binary, original).equals(viewBytes(b.binary, next)))
    const compressed = original.extensions?.[meshopt]
    if (!compressed) continue
    const encoded = viewBytes(a.binary, compressed)
    const other = viewBytes(b.binary, next.extensions[meshopt])
    assert(encoded.equals(other))
    const decode = bytes => MeshoptDecoder.decodeGltfBufferAsync(compressed.count, compressed.byteStride, bytes, compressed.mode, compressed.filter ?? 'NONE')
    const [x, y] = await Promise.all([decode(encoded), decode(other)])
    assert(Buffer.from(x).equals(y))
    streams++
  }
  for (const index of a.document.images.keys()) {
    const [original, next] = [imageBytes(a, index), imageBytes(b, index)]
    const edit = row.edits[index]
    if (!edit) {
      assert(original.equals(next))
      continue
    }
    const [x, y] = await Promise.all([pixels(original), pixels(next)])
    assert.deepEqual(x.info, y.info)
    for (let p = 0; p < x.data.length; p += 4) {
      if (edit.fill) {
        assert(y.data.subarray(p, p + 4).equals(Buffer.from(edit.fill)))
      } else {
        const [left, top, right, bottom] = edit.region
        const column = p / 4 % x.info.width, line = Math.floor(p / 4 / x.info.width)
        if (column < left || column > right || line < top || line > bottom) {
          assert(x.data.subarray(p, p + 4).equals(y.data.subarray(p, p + 4)))
        }
      }
    }
  }
  const validated = await validator.validateBytes(after)
  assert.equal(validated.issues.numErrors, 0)
  assert.deepEqual(await verifyWithThree(paths[0], MeshoptDecoder), await verifyWithThree(paths[1], MeshoptDecoder))
  results.push({ id: row.id, before: sha256(before), after: sha256(after), streams, unchangedImages: a.document.images.length - Object.keys(row.edits).length, validatorErrors: 0 })
}
await writeFile(root + '/verification.json', JSON.stringify(results, null, 2) + '\n')
console.log(results)
