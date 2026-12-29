import { writeFile } from 'node:fs/promises'
import sharp from 'sharp'

// A procedural grid. Nothing in this fixture comes from an instrument.
const [output, divisionsText = '1'] = process.argv.slice(2)
const divisions = Number(divisionsText)
if (!output || !Number.isInteger(divisions) || divisions < 1 || divisions > 64) {
  throw Error('Usage: node synthetic-fixture.mjs OUTPUT.glb [DIVISIONS = 1..64]')
}
const side = divisions + 1
const vertexCount = side ** 2
const indexCount = divisions ** 2 * 6
const positions = Buffer.alloc(vertexCount * 12)
const uv = Buffer.alloc(vertexCount * 8)
const indices = Buffer.alloc(indexCount * 2)
let indexOffset = 0
for (let y = 0; y < side; y++) {
  for (let x = 0; x < side; x++) {
    const vertex = y * side + x
    positions.writeFloatLE(x / divisions, vertex * 12)
    positions.writeFloatLE(y / divisions, vertex * 12 + 4)
    uv.writeFloatLE(x / divisions, vertex * 8)
    uv.writeFloatLE(y / divisions, vertex * 8 + 4)
    if (x < divisions && y < divisions) {
      for (const index of [vertex, vertex + 1, vertex + side + 1, vertex, vertex + side + 1, vertex + side]) {
        indices.writeUInt16LE(index, indexOffset)
        indexOffset += 2
      }
    }
  }
}
const image = await sharp({ create: { width: 64, height: 64, channels: 3, background: '#b95228' } }).png().toBuffer()
const normalImage = await sharp({ create: { width: 64, height: 64, channels: 3, background: '#8080ff' } }).png().toBuffer()
const pad = (bytes, fill = 0) => Buffer.concat([bytes, Buffer.alloc((4 - bytes.length % 4) % 4, fill)])
const imageOffset = positions.length + uv.length + indices.length
const binary = Buffer.concat([positions, uv, indices, pad(image), pad(normalImage)])
const doc = {
  asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
  meshes: [{ primitives: [{ attributes: { POSITION: 0, TEXCOORD_0: 1 }, indices: 2, material: 0 }] }],
  materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicRoughnessTexture: { index: 1 } } }],
  textures: [{ source: 0 }, { source: 1 }],
  images: [{ bufferView: 3, mimeType: 'image/png' }, { bufferView: 4, mimeType: 'image/png' }],
  buffers: [{ byteLength: binary.length }],
  bufferViews: [
    { buffer: 0, byteLength: positions.length, target: 34962 },
    { buffer: 0, byteOffset: positions.length, byteLength: uv.length, target: 34962 },
    { buffer: 0, byteOffset: positions.length + uv.length, byteLength: indices.length, target: 34963 },
    { buffer: 0, byteOffset: imageOffset, byteLength: image.length },
    { buffer: 0, byteOffset: imageOffset + pad(image).length, byteLength: normalImage.length },
  ],
  accessors: [
    { bufferView: 0, componentType: 5126, count: vertexCount, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] },
    { bufferView: 1, componentType: 5126, count: vertexCount, type: 'VEC2' },
    { bufferView: 2, componentType: 5123, count: indexCount, type: 'SCALAR' },
  ],
}
const chunk = (type, buffer) => {
  const header = Buffer.alloc(8)
  header.writeUInt32LE(buffer.length)
  header.write(type, 4)
  return Buffer.concat([header, buffer])
}
const body = Buffer.concat([chunk('JSON', pad(Buffer.from(JSON.stringify(doc)), 32)), chunk('BIN\0', binary)])
const header = Buffer.alloc(12)
header.write('glTF')
header.writeUInt32LE(2, 4)
header.writeUInt32LE(12 + body.length, 8)
await writeFile(output, Buffer.concat([header, body]), { flag: 'wx' })
