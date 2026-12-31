import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import validator from 'gltf-validator'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { verifyWithThree } from '../lib/gltf-verify.mjs'

const root = 'reports/3d/meshopt/experiment-5.3-meshopt'
const { assets } = JSON.parse(await readFile(root + '/collection.json'))
const extension = 'EXT_meshopt_compression'
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const unpack = file => {
  const size = file.readUInt32LE(12)
  return [JSON.parse(file.subarray(20, 20 + size)), file.subarray(28 + size), 28 + size]
}
const payload = (bin, view) => bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength)
const shape = doc => {
  const { buffers, bufferViews, extensionsUsed, extensionsRequired, ...rest } = doc
  return { ...rest, used: (extensionsUsed ?? []).filter(e => e !== extension),
    required: (extensionsRequired ?? []).filter(e => e !== extension) }
}
const checks = []
await MeshoptDecoder.ready
for (const asset of assets) {
  const source = await readFile(asset.local)
  assert.equal(digest(source), asset.sourceSha256)
  if (!asset.derivative) continue
  const packed = await readFile(asset.derivative.file)
  assert.equal(digest(packed), asset.derivative.sha256)
  const [original, originalBin, binOffset] = unpack(source)
  const [derivative, derivativeBin] = unpack(packed)
  assert.deepEqual(shape(derivative), shape(original), asset.id + ' scene metadata differs')
  const rebuilt = Buffer.from(source)
  const views = []
  for (const [index, originalView] of original.bufferViews.entries()) {
    const view = derivative.bufferViews[index]
    const compressed = view.extensions?.[extension]
    let decoded
    if (compressed) {
      assert.equal(compressed.buffer, 0)
      decoded = await MeshoptDecoder.decodeGltfBufferAsync(compressed.count, compressed.byteStride,
        payload(derivativeBin, compressed), compressed.mode, compressed.filter ?? 'NONE')
    } else decoded = payload(derivativeBin, view)
    const expected = payload(originalBin, originalView)
    assert(Buffer.from(decoded).equals(expected), `${asset.id} buffer view ${index} differs`)
    const describe = ({ buffer, byteOffset, extensions, ...fields }) => ({
      ...fields, extensions: Object.fromEntries(Object.entries(extensions ?? {}).filter(([key]) => key !== extension)),
    })
    assert.deepEqual(describe(view), describe(originalView), asset.id + ' buffer view metadata differs')
    Buffer.from(decoded).copy(rebuilt, binOffset + (originalView.byteOffset ?? 0))
    views.push({ index, compressed: Boolean(compressed), bytes: expected.length, sha256: digest(expected) })
  }
  assert.equal(views.filter(view => view.compressed).reduce((sum, view) => sum + view.bytes, 0), asset.geometryBytes)
  assert.equal(digest(rebuilt), asset.sourceSha256)
  const unpacked = await validator.validateBytes(rebuilt)
  const packaged = await validator.validateBytes(packed)
  assert.equal(unpacked.issues.numErrors, 0)
  assert.equal(packaged.issues.numErrors, 0)
  const originalScenes = await verifyWithThree(asset.local)
  const decodedScenes = await verifyWithThree(asset.derivative.file, MeshoptDecoder)
  assert.deepEqual(decodedScenes, originalScenes)
  assert.equal(decodedScenes[original.scene ?? 0].triangles, asset.sceneTriangles)
  checks.push({ id: asset.id, unpackedSha256: digest(rebuilt), sourceSha256: asset.sourceSha256,
    derivativeSha256: asset.derivative.sha256, packaged: packaged.issues, unpacked: unpacked.issues,
    decodedScenes, geometryOrderIdentical: true, materialImageAndSceneMetadataIdentical: true, views })
  console.log(asset.id, views.filter(view => view.compressed).length, decodedScenes[0].triangles)
}
assert.equal(checks.length, assets.filter(asset => asset.derivative).length)
await writeFile(root + '/independent-verification.json', JSON.stringify(checks, null, 2) + '\n')
