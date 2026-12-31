import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'

const output = process.argv[2] ?? 'reports/3d/toolchain/3d-optimization/derivatives/meshopt-flute'
const original = 'reports/3d/toolchain/3d-optimization/baseline/flute.glb'
const hash = data => createHash('sha256').update(data).digest('hex')
const pinned = JSON.parse(await readFile('reports/3d/benchmarks/stage-b1-model-benchmark/asset-identity.json')).targets['woodwinds/flute']
const attribution = JSON.parse(await readFile('public/licenses/optimized/flute.json'))
const file = await readFile(original)
assert.equal(file.length, pinned.bytes)
assert.equal(hash(file), pinned.sha256)
assert.equal(attribution.assetSha256, pinned.sha256)
const jsonSize = file.readUInt32LE(12)
const json = JSON.parse(file.subarray(20, 20 + jsonSize))
const source = file.subarray(28 + jsonSize)
const extension = 'EXT_meshopt_compression'
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready])
await mkdir(output, { recursive: true })

function glb(spec, data) {
  const serialized = Buffer.from(JSON.stringify(spec))
  const jsonChunk = Buffer.alloc((serialized.length + 3) & ~3, 32)
  serialized.copy(jsonChunk)
  const binChunk = Buffer.alloc((data.length + 3) & ~3)
  data.copy(binChunk)
  const header = Buffer.alloc(20)
  ;[0x46546c67, 2, 28 + jsonChunk.length + binChunk.length, jsonChunk.length, 0x4e4f534a]
    .forEach((value, i) => header.writeUInt32LE(value, 4 * i))
  const binHeader = Buffer.alloc(8)
  binHeader.writeUInt32LE(binChunk.length)
  binHeader.writeUInt32LE(0x004e4942, 4)
  return Buffer.concat([header, jsonChunk, binHeader, binChunk])
}
const materials = json.meshes.flatMap(mesh => mesh.primitives)
const groups = Object.entries({ POSITION: 16, NORMAL: 12, TEXCOORD_0: 16 })
const images = json.images.map(image => {
  const view = json.bufferViews[image.bufferView]
  return { ...image, bytes: view.byteLength, sha256: hash(source.subarray(view.byteOffset, view.byteOffset + view.byteLength)) }
})
const metrics = {
  source: original, ...pinned, attribution, images,
  geometryBytes: json.bufferViews.filter(v => v.target).reduce((sum, v) => sum + v.byteLength, 0),
  primitives: materials.length,
  vertices: materials.reduce((sum, p) => sum + json.accessors[p.attributes.POSITION].count, 0),
  indices: materials.reduce((sum, p) => sum + json.accessors[p.indices].count, 0),
  hierarchy: json.nodes, scenes: json.scenes, asset: json.asset, extensionsUsed: json.extensionsUsed ?? [],
  candidates: {},
}
metrics.triangles = metrics.indices / 3

for (const variant of ['exact', 'quantized']) {
  const started = performance.now()
  const decoded = Buffer.from(source)
  const spec = structuredClone(json)
  const errors = {}
  for (const [semantic, bits] of groups) {
    const deviations = []
    const ids = new Set(materials.map(p => p.attributes[semantic]).filter(id => id !== undefined))
    for (const id of ids) {
      const accessor = spec.accessors[id]
      const view = spec.bufferViews[accessor.bufferView]
      const dimensions = Number(accessor.type.slice(-1))
      const base = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0)
      const min = Array(dimensions).fill(Infinity), max = Array(dimensions).fill(-Infinity)
      assert.equal(accessor.componentType, 5126)
      const mantissaStep = 2 ** (23 - bits)
      for (let i = 0; i < accessor.count; i++) {
        let error = 0
        for (let axis = 0; axis < dimensions; axis++) {
          const offset = base + view.byteStride * i + 4 * axis
          const before = source.readFloatLE(offset)
          if (variant === 'quantized') {
            const raw = source.readUInt32LE(offset)
            decoded.writeUInt32LE(Math.round(raw / mantissaStep) * mantissaStep, offset)
          }
          const after = decoded.readFloatLE(offset)
          min[axis] = Math.min(min[axis], after)
          max[axis] = Math.max(max[axis], after)
          error += (before - after) ** 2
        }
        deviations.push(Math.sqrt(error))
      }
      if (variant === 'quantized') Object.assign(accessor, { min, max })
    }
    deviations.sort((a, b) => a - b)
    errors[semantic] = { mantissaBits: variant === 'exact' ? 23 : bits, max: deviations.at(-1), p95: deviations[Math.floor(0.95 * deviations.length)] }
  }
  const chunks = []
  let offset = 0, geometryBytes = 0
  for (const view of spec.bufferViews) {
    const base = view.byteOffset ?? 0
    const input = decoded.subarray(base, base + view.byteLength)
    let payload = input
    if (view.target) {
      const stride = view.byteStride ?? 4
      const count = view.byteLength / stride
      assert(Number.isInteger(count))
      const mode = view.target === 34963 ? 'INDICES' : 'ATTRIBUTES'
      payload = Buffer.from(MeshoptEncoder.encodeGltfBuffer(input, count, stride, mode))
      const check = Buffer.alloc(input.length)
      MeshoptDecoder.decodeGltfBuffer(check, count, stride, payload, mode, 'NONE')
      assert(check.equals(input), 'Codec round-trip altered the input')
      geometryBytes += payload.length
      view.buffer = 1
      view.extensions = { [extension]: { buffer: 0, byteOffset: offset, byteLength: payload.length, count, byteStride: stride, mode } }
    } else {
      view.byteOffset = offset
    }
    const padding = Buffer.alloc((4 - payload.length % 4) % 4)
    chunks.push(payload, padding)
    offset += payload.length + padding.length
  }
  const data = Buffer.concat(chunks)
  const unpackedSpec = structuredClone(json)
  unpackedSpec.accessors = spec.accessors
  const unpacked = glb(unpackedSpec, decoded)
  spec.buffers = [{ byteLength: data.length }, { byteLength: metrics.geometryBytes, extensions: { [extension]: { fallback: true } } }]
  spec.extensionsUsed = spec.extensionsRequired = [extension]
  const encoded = glb(spec, data)
  const generationMs = performance.now() - started
  await writeFile(join(output, variant + '.glb'), encoded, { flag: 'wx' })
  await mkdir(join(output, variant + '-decoded'), { recursive: true })
  await writeFile(join(output, variant + '-decoded', 'flute.glb'), unpacked, { flag: 'wx' })
  metrics.candidates[variant] = { bytes: encoded.length, sha256: hash(encoded), geometryBytes, decodedGeometryBytes: metrics.geometryBytes,
    imageBytes: images.reduce((sum, image) => sum + image.bytes, 0), generationMs, errors }
}
await writeFile(join(output, 'manifest.json'), JSON.stringify(metrics, null, 2) + '\n', { flag: 'wx' })
