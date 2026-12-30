import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { MeshoptEncoder } from 'meshoptimizer'
import validator from 'gltf-validator'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { verifyWithThree } from '../lib/gltf-verify.mjs'

const { values } = parseArgs({ options: Object.fromEntries(
  ['input', 'output', 'asset', 'sha256', 'attribution'].map(name => [name, { type: 'string' }]),
) })
const { input, output, asset, sha256, attribution } = values
assert(input && output && asset && sha256 && attribution,
  'Usage: meshopt-exact.mjs --input GLB --output NEW_DIRECTORY --asset ID --sha256 HASH --attribution JSON')
assert(/^[a-z0-9][a-zA-Z0-9-]*$/.test(asset), 'Invalid asset identifier')
const digest = data => createHash('sha256').update(data).digest('hex')
const bytes = await readFile(input)
assert.equal(digest(bytes), sha256, 'Input checksum mismatch')
const provenance = JSON.parse(await readFile(attribution))
assert.equal(provenance.instrumentId, asset, 'Attribution identifier differs from asset')
for (const key of ['creator', 'sourceUrl', 'license', 'licenseUrl']) assert(provenance[key], 'Missing attribution ' + key)
if (provenance.assetSha256) assert.equal(provenance.assetSha256, sha256, 'Attribution checksum differs from pin')

function readGlb(file) {
  assert(file.length >= 28 && file.readUInt32LE(0) === 0x46546c67 && file.readUInt32LE(4) === 2 &&
    file.readUInt32LE(8) === file.length && file.readUInt32LE(16) === 0x4e4f534a, 'Expected one GLB 2.0 JSON and BIN chunk')
  const jsonEnd = 20 + file.readUInt32LE(12)
  assert(jsonEnd + 8 <= file.length && file.readUInt32LE(jsonEnd + 4) === 0x004e4942 &&
    jsonEnd + 8 + file.readUInt32LE(jsonEnd) === file.length, 'Unexpected GLB chunks')
  return [JSON.parse(file.subarray(20, jsonEnd)), file.subarray(jsonEnd + 8)]
}
const [source, bin] = readGlb(bytes)
const allowedExtensions = new Set([
  'KHR_mesh_quantization', 'KHR_texture_transform', 'KHR_materials_unlit', 'KHR_materials_specular',
  'KHR_materials_clearcoat', 'KHR_materials_ior', 'KHR_materials_emissive_strength',
])
for (const ext of [...(source.extensionsUsed ?? []), ...(source.extensionsRequired ?? [])]) {
  assert(allowedExtensions.has(ext), 'Unsupported input extension: ' + ext)
}
assert(source.buffers?.length === 1 && !source.buffers[0].uri && source.images?.every(image => !image.uri) !== false,
  'Expected one embedded buffer and embedded images')
assert(!source.accessors?.some(a => a.sparse), 'Sparse accessor layouts are unsupported')
const original = await validator.validateBytes(bytes, { uri: input })
assert.equal(original.issues.numErrors, 0, 'Input failed Khronos validation')

const geometry = new Map()
const componentBytes = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }
const dimensions = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }
function register(accessorId, mode) {
  const accessor = source.accessors[accessorId]
  const view = source.bufferViews[accessor?.bufferView]
  assert(view, 'Geometry accessor must reference a buffer view')
  const elementSize = componentBytes[accessor.componentType] * dimensions[accessor.type]
  const stride = view.byteStride ?? elementSize
  assert(Number.isInteger(stride) && stride >= elementSize && stride <= 256 &&
    view.byteLength % stride === 0 && (mode === 'INDICES'
      ? accessor.type === 'SCALAR' && [5123, 5125].includes(accessor.componentType) && stride === elementSize
      : stride % 4 === 0), 'Unsupported geometry stride in buffer view ' + accessor.bufferView)
  const existing = geometry.get(accessor.bufferView)
  if (existing) assert(existing.stride === stride && existing.mode === mode, 'Mixed geometry layout in a buffer view')
  else geometry.set(accessor.bufferView, { stride, mode })
}
for (const mesh of source.meshes ?? []) for (const primitive of mesh.primitives) {
  assert((primitive.mode ?? 4) === 4 && !primitive.targets?.length, 'Only triangle lists without morph targets are supported')
  for (const id of Object.values(primitive.attributes)) register(id, 'ATTRIBUTES')
  if (primitive.indices !== undefined) register(primitive.indices, 'INDICES')
}
assert(geometry.size > 0, 'No supported geometry views')
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready])
const started = performance.now()
const spec = structuredClone(source)
const chunks = []
const extension = 'EXT_meshopt_compression'
let offset = 0, decodedBytes = 0, encodedBytes = 0, fallbackOffset = 0
for (const [id, view] of spec.bufferViews.entries()) {
  const from = view.byteOffset ?? 0
  assert(view.buffer === 0 && from + view.byteLength <= bin.length, 'Unsupported buffer view range')
  const originalView = bin.subarray(from, from + view.byteLength)
  const config = geometry.get(id)
  let payload = originalView
  if (config) {
    const { stride, mode } = config
    const count = view.byteLength / stride
    payload = Buffer.from(MeshoptEncoder.encodeGltfBuffer(originalView, count, stride, mode))
    const decoded = await MeshoptDecoder.decodeGltfBufferAsync(count, stride, payload, mode, 'NONE')
    assert(Buffer.from(decoded).equals(originalView), 'Decoded bytes differed for buffer view ' + id)
    view.buffer = 1
    if (fallbackOffset !== from) view.byteOffset = fallbackOffset
    view.extensions = { ...view.extensions, [extension]: { buffer: 0, byteOffset: offset,
      byteLength: payload.length, count, byteStride: stride, mode } }
    decodedBytes += view.byteLength
    fallbackOffset += view.byteLength + (4 - view.byteLength % 4) % 4
    encodedBytes += payload.length
  } else view.byteOffset = offset
  const padding = Buffer.alloc((4 - payload.length % 4) % 4)
  chunks.push(payload, padding)
  offset += payload.length + padding.length
}
const data = Buffer.concat(chunks)
spec.buffers = [{ ...source.buffers[0], byteLength: data.length },
  { byteLength: fallbackOffset, extensions: { [extension]: { fallback: true } } }]
spec.extensionsRequired = [...(source.extensionsRequired ?? []), extension]
spec.extensionsUsed = [...(source.extensionsUsed ?? []), extension]
const json = Buffer.from(JSON.stringify(spec))
const padded = Buffer.alloc((json.length + 3) & ~3, 32)
json.copy(padded)
const header = Buffer.alloc(20)
;[0x46546c67, 2, 28 + padded.length + data.length, padded.length, 0x4e4f534a]
  .forEach((value, i) => header.writeUInt32LE(value, 4 * i))
const binHeader = Buffer.alloc(8)
binHeader.writeUInt32LE(data.length)
binHeader.writeUInt32LE(0x004e4942, 4)
const compressed = Buffer.concat([header, padded, binHeader, data])
const filename = asset + '.meshopt.glb'
const result = await validator.validateBytes(compressed, { uri: filename })
assert.equal(result.issues.numErrors, 0, 'Output failed Khronos validation')
const images = (doc, data) => (doc.images ?? []).map(image => {
  const view = doc.bufferViews[image.bufferView]
  const from = view.byteOffset ?? 0
  return digest(data.subarray(from, from + view.byteLength))
})
assert.deepEqual(images(spec, data), images(source, bin))
await mkdir(output)
const file = join(output, filename)
await writeFile(file, compressed, { flag: 'wx' })
try {
  assert.deepEqual(await verifyWithThree(file, MeshoptDecoder), await verifyWithThree(input), 'Three.js scene checks differ')
} catch (error) {
  // A file that fails a runtime decoder smoke cannot be mistaken for a validated artifact.
  const { unlink } = await import('node:fs/promises')
  await unlink(file)
  throw error
}
await writeFile(join(output, 'validator.json'), JSON.stringify(result, null, 2) + '\n')
await writeFile(join(output, 'manifest.json'), JSON.stringify({
  asset, input: { file: input, sha256, bytes: bytes.length },
  output: { file: filename, sha256: digest(compressed), bytes: compressed.length },
  transformation: 'Exact Meshopt buffer-view compression. Vertex and index ordering and decoded bytes are preserved.',
  provenance, derivativeModification: 'The GLB geometry buffers were encoded with Meshopt. Decoded geometry and embedded image bytes are unchanged.',
  imageSha256: images(source, bin), geometryViews: geometry.size, encodedBytes, decodedBytes,
  elapsedMs: performance.now() - started, validator: result.validatorVersion, threeVerified: true,
}, null, 2) + '\n')
