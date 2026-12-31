import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { verifyWithThree } from '../lib/gltf-verify.mjs'

const directory = process.argv[2] ?? 'reports/3d/toolchain/3d-optimization/derivatives/meshopt-flute'
const manifest = JSON.parse(await readFile(join(directory, 'manifest.json')))
const hash = data => createHash('sha256').update(data).digest('hex')
const unpack = async file => {
  const bytes = await readFile(file)
  const length = bytes.readUInt32LE(12)
  return [JSON.parse(bytes.subarray(20, 20 + length)), bytes.subarray(28 + length)]
}
const imageBytes = (json, bin) => json.images.map(({ bufferView }) => {
  const { byteOffset = 0, byteLength } = json.bufferViews[bufferView]
  return hash(bin.subarray(byteOffset, byteOffset + byteLength))
})
const [original, source] = await unpack(manifest.source)
const originalThree = await verifyWithThree(manifest.source)
const results = { original: originalThree }
await MeshoptDecoder.ready
for (const variant of ['exact', 'quantized']) {
  const file = join(directory, variant + '.glb')
  const [json, bin] = await unpack(file)
  for (const key of ['asset','scene','scenes','nodes','meshes','materials','textures','samplers','images']) {
    assert.deepEqual(json[key], original[key], variant + ' changed ' + key)
  }
  assert.deepEqual(imageBytes(json, bin), imageBytes(original, source))
  assert.deepEqual(json.extensionsRequired, ['EXT_meshopt_compression'])
  assert.deepEqual(json.extensionsUsed, json.extensionsRequired)
  const decoded = await verifyWithThree(file, MeshoptDecoder)
  assert.equal(decoded[0].triangles, manifest.triangles)
  assert.equal(decoded[0].primitiveDraws, originalThree[0].primitiveDraws)
  assert.equal(decoded[0].textureObjects, originalThree[0].textureObjects)
  if (variant === 'exact') assert.deepEqual(decoded, originalThree)
  else {
    for (const key of ['min', 'max']) assert(decoded[0].bounds[key].every((x, i) => Math.abs(x - originalThree[0].bounds[key][i]) < 0.0001))
  }
  const packedValidator = JSON.parse(await readFile(join(directory, variant + '-validator.json')))
  const decodedValidator = JSON.parse(await readFile(join(directory, variant + '-decoded-validator.json')))
  assert.equal(packedValidator.issues.numErrors, 0)
  assert.equal(decodedValidator.issues.numErrors, 0)
  results[variant] = { scenes: decoded, packedIssues: packedValidator.issues, decodedIssues: decodedValidator.issues }
}
await writeFile(join(directory, 'structural-comparison.json'), JSON.stringify(results, null, 2) + '\n')
