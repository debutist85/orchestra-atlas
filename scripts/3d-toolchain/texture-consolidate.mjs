import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { parseContainer, sha256 } from '../lib/gltf-inventory.mjs'

const sharp = createRequire(new URL('../../package.json', import.meta.url))('sharp')

export const finalTextureTrial = process.env.ATLAS_TEXTURE_PHASE === '6.2'
export const output = finalTextureTrial
  ? 'reports/3d/textures/experiment-6.2-final-textures'
  : 'reports/3d/textures/experiment-6.1-texture-consolidation'
export const meshopt = 'EXT_meshopt_compression'
export const targets = finalTextureTrial ? ['tuba', 'snare-drum', 'timpani'] : ['bassoon', 'trombone']
export const normalImages = Array.from({ length: 16 }, (_, i) => 2 * i + 1)
const normalRecipes = {
  bassoon: { images: normalImages, bindingCount: 17, maxY: 128 },
  tuba: { images: [1, 13, 19, 21], bindingCount: 5, maxY: 128 },
  'snare-drum': { images: [1], bindingCount: 1, maxY: 129 },
}
const ormImages = [11, 14]
export const neutral = [128, 128, 255, 255]
export const readJson = async path => JSON.parse(await readFile(path, 'utf8'))
export const viewBytes = (binary, view) => binary.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength)
export const imageBytes = ({ document, binary }, index) => viewBytes(binary, document.bufferViews[document.images[index].bufferView])
export const pixels = bytes => sharp(bytes).toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true })

export function* assignments(value, path = '') {
  for (const [key, child] of Object.entries(value)) {
    if (!child || typeof child !== 'object') continue
    const name = path + key
    if (key.endsWith('Texture') && Number.isInteger(child.index)) yield [name, child]
    else yield* assignments(child, name + '.')
  }
}

function remapViews(value, mapping) {
  for (const [key, entry] of Object.entries(value)) {
    if (key === 'bufferView' && Number.isInteger(entry)) {
      assert(mapping.has(entry), 'A retained object references a removed buffer view')
      value[key] = mapping.get(entry)
    } else if (entry && typeof entry === 'object') remapViews(entry, mapping)
  }
}

export function pack(source, document, replacements) {
  const { binary } = source
  assert.equal(source.container.otherChunkBytes, 0)
  assert(document.images.every(image => image.mimeType && Number.isInteger(image.bufferView)))
  const originalImageViews = new Set(document.images.map(image => image.bufferView))
  assert.equal(originalImageViews.size, document.images.length)

  const slots = document.materials.flatMap(material => [...assignments(material)].map(([, info]) => info))
  const usedTextures = new Set(slots.map(info => info.index))
  const textures = new Map()
  document.textures = document.textures.filter((_, i) => {
    if (!usedTextures.has(i)) return false
    textures.set(i, textures.size)
    return true
  })
  for (const info of slots) info.index = textures.get(info.index)
  const usedImages = new Set(document.textures.map(texture => {
    assert(!texture.extensions, 'Expected ordinary embedded texture')
    return texture.source
  }))
  const images = new Map()
  document.images = document.images.filter((_, i) => {
    if (!usedImages.has(i)) return false
    images.set(i, images.size)
    return true
  })
  for (const texture of document.textures) texture.source = images.get(texture.source)

  const imageViews = new Set(document.images.map(image => image.bufferView))
  const views = new Map()
  const parts = []
  let length = 0
  const append = bytes => {
    const padding = (4 - length % 4) % 4
    if (padding) parts.push(Buffer.alloc(padding))
    const offset = length + padding
    parts.push(bytes)
    length = offset + bytes.length
    return offset
  }
  document.bufferViews = document.bufferViews.flatMap((view, i) => {
    if (originalImageViews.has(i) && !imageViews.has(i)) return []
    views.set(i, views.size)
    if (view.buffer === 0) {
      const bytes = replacements.get(i) ?? viewBytes(binary, view)
      view.byteOffset = append(bytes)
      view.byteLength = bytes.length
    } else {
      assert(view.extensions?.[meshopt], 'Unexpected virtual buffer view')
    }
    const compressed = view.extensions?.[meshopt]
    if (compressed) {
      assert.equal(compressed.buffer, 0)
      compressed.byteOffset = append(viewBytes(binary, compressed))
    }
    return [view]
  })
  remapViews(document, views)
  document.buffers[0].byteLength = length
  const json = Buffer.from(JSON.stringify(document))
  const jsonSize = (json.length + 3) & ~3
  const binSize = (length + 3) & ~3
  const file = Buffer.alloc(28 + jsonSize + binSize)
  file.write('glTF')
  file.writeUInt32LE(2, 4)
  file.writeUInt32LE(file.length, 8)
  file.writeUInt32LE(jsonSize, 12)
  file.write('JSON', 16)
  file.fill(32, 20, 20 + jsonSize)
  json.copy(file, 20)
  file.writeUInt32LE(binSize, 20 + jsonSize)
  file.write('BIN\0', 24 + jsonSize)
  Buffer.concat(parts, length).copy(file, 28 + jsonSize)
  return { file, viewMap: Object.fromEntries(views), imageMap: Object.fromEntries(images) }
}

async function transform(id, source) {
  const doc = structuredClone(source.document)
  const replacements = new Map()
  const pairs = []
  const textureInfo = ref => doc.textures[ref.index]
  const recipe = normalRecipes[id]
  if (recipe) {
    const normals = new Set(recipe.images)
    const normalRefs = doc.materials.flatMap(material => material.normalTexture &&
      normals.has(textureInfo(material.normalTexture).source) ? [material.normalTexture] : [])
    assert.equal(normalRefs.length, recipe.bindingCount)
    assert.equal(new Set(normalRefs.map(ref => textureInfo(ref).sampler)).size, 1)
    for (const i of recipe.images) {
      const { data, info } = await pixels(imageBytes(source, i))
      assert.deepEqual([info.width, info.height], [512, 512])
      for (let p = 0; p < data.length; p += 4) assert(
        [127, 128].includes(data[p]) && data[p + 1] >= 127 && data[p + 1] <= recipe.maxY && data[p + 2] === 255 && data[p + 3] === 255)
    }
    const shared = normalRefs[0].index
    for (const ref of normalRefs) ref.index = shared
    const index = textureInfo(normalRefs[0]).source
    assert.equal(index, recipe.images[0])
    replacements.set(doc.images[index].bufferView,
      await sharp(Buffer.from(neutral), { raw: { width: 1, height: 1, channels: 4 } }).png().toBuffer())
  } else if (id === 'timpani') {
    for (const index of ormImages) {
      const usages = doc.materials.flatMap(material => [...assignments(material)]).filter(
        ([, ref]) => textureInfo(ref).source === index)
      assert.deepEqual(new Set(usages.map(([slot]) => slot.split('.').at(-1))),
        new Set(['occlusionTexture', 'metallicRoughnessTexture']))
      const { data, info } = await pixels(imageBytes(source, index))
      assert.deepEqual([info.width, info.height], [512, 512])
      const resized = Buffer.alloc(256 * 256 * 4)
      // Average decoded linear scalar samples. No image-library color-space
      // conversion or resampling transfer is applied to the ORM channels.
      for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
        const input = (y * 2 * 512 + x * 2) * 4
        const destination = (y * 256 + x) * 4
        for (let c = 0; c < 4; c++) {
          const i = input + c
          resized[destination + c] = Math.round((data[i] + data[i + 4] + data[i + 2048] + data[i + 2052]) / 4)
        }
      }
      replacements.set(doc.images[index].bufferView, await sharp(resized,
        { raw: { width: 256, height: 256, channels: 4 } }).png({ adaptiveFiltering: true }).toBuffer())
    }
  } else {
    for (const [materialIndex, material] of doc.materials.entries()) {
      const spec = material.extensions.KHR_materials_specular.specularTexture
      const orm = material.pbrMetallicRoughness.metallicRoughnessTexture
      const specTexture = textureInfo(spec), ormTexture = textureInfo(orm)
      if (specTexture.source === 37) continue
      assert.equal(specTexture.sampler, ormTexture.sampler)
      assert.deepEqual({ ...spec, index: orm.index }, orm)
      const ao = material.occlusionTexture
      assert.equal(textureInfo(ao).source, ormTexture.source)
      assert.equal(textureInfo(ao).sampler, ormTexture.sampler)
      assert.equal(ao.texCoord ?? 0, orm.texCoord ?? 0)
      assert.deepEqual(ao.extensions, orm.extensions)
      const specular = await pixels(imageBytes(source, specTexture.source))
      const packed = await pixels(imageBytes(source, ormTexture.source))
      assert.deepEqual([specular.info.width, specular.info.height], [packed.info.width, packed.info.height])
      for (let p = 3; p < packed.data.length; p += 4) {
        assert.equal(packed.data[p], 255)
        assert(specular.data[p] > 0, 'Zero alpha is outside the selected packing scope')
        packed.data[p] = specular.data[p]
      }
      const view = doc.images[ormTexture.source].bufferView
      assert(!replacements.has(view), 'Expected one-to-one material pairs')
      replacements.set(view, await sharp(packed.data, { raw: { width: packed.info.width, height: packed.info.height, channels: 4 } }).png({ adaptiveFiltering: true }).toBuffer())
      pairs.push({ material: materialIndex, ormImage: ormTexture.source, specularImage: specTexture.source })
      spec.index = orm.index
    }
    assert.equal(pairs.length, 15)
  }
  return { ...pack(source, doc, replacements), pairs }
}

export async function makeCandidates() {
  const { assets, recommended } = await readJson('reports/3d/meshopt/experiment-5.3-meshopt/collection.json')
  const routes = await readJson('public/3d/instrument-pack-staging/meshopt-mixed/routes.json')
  await mkdir(output, { recursive: true })
  const results = []
  for (const id of targets) {
    const asset = assets.find(entry => entry.path === `3d/${id}/${id}.glb`)
    const compressed = Boolean(recommended[asset.path])
    const baseline = 'public/' + routes[asset.path]
    const before = await readFile(baseline)
    assert.equal(sha256(before), compressed ? asset.derivative.sha256 : asset.sourceSha256)
    const { file, viewMap, imageMap, pairs } = await transform(id, parseContainer(before, 'glb'))
    const candidate = join(output, id + (compressed ? '.meshopt.glb' : '.glb'))
    try { await writeFile(candidate, file, { flag: 'wx' }) }
    catch (error) {
      if (error.code !== 'EEXIST') throw error
      assert((await readFile(candidate)).equals(file), 'Existing candidate has different bytes')
    }
    results.push({ id, baseline, candidate, route: '/' + routes[asset.path],
      before: { bytes: before.length, sha256: sha256(before) }, after: { bytes: file.length, sha256: sha256(file) },
      parameters: normalRecipes[id] ? { normalImages: normalRecipes[id].images, neutral }
        : id === 'timpani' ? { resizeImages: ormImages, from: 512, to: 256, filter: 'linear 2×2 box, round to nearest byte' }
          : { pairs, excludedSpecularImage: 37, alpha: 'straight', pngAdaptiveFiltering: true },
      provenance: asset.licenceFile, viewMap, imageMap })
    console.log(id, before.length, file.length, sha256(file))
  }
  await writeFile(join(output, 'manifest.json'), JSON.stringify(results, null, 2) + '\n')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await makeCandidates()
