import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import validator from 'gltf-validator'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { analyzeModel, parseContainer, sha256 } from '../lib/gltf-inventory.mjs'
import { verifyWithThree } from '../lib/gltf-verify.mjs'
import { assignments, imageBytes, meshopt, output, pixels, readJson, viewBytes } from './texture-consolidate.mjs'

await MeshoptDecoder.ready
const results = []
for (const row of await readJson(output + '/manifest.json')) {
  const [before, after] = await Promise.all([row.baseline, row.candidate].map(file => readFile(file)))
  assert.equal(sha256(before), row.before.sha256)
  assert.equal(sha256(after), row.after.sha256)
  const a = parseContainer(before, 'glb'), b = parseContainer(after, 'glb')
  const baselineImages = new Set(a.document.images.map(image => image.bufferView))
  let verifiedViews = 0, meshoptStreams = 0
  for (const [index, original] of a.document.bufferViews.entries()) {
    if (baselineImages.has(index)) continue
    const candidate = b.document.bufferViews[row.viewMap[index]]
    const describe = ({ byteOffset: _offset, extensions, ...fields }) => ({
      ...fields, extensions: Object.fromEntries(Object.entries(extensions ?? {}).map(
        ([name, { byteOffset: _compressedOffset, ...extension }]) => [name, extension])),
    })
    assert.deepEqual(describe(original), describe(candidate))
    const ca = original.extensions?.[meshopt], cb = candidate.extensions?.[meshopt]
    if (ca) {
      const encoded = viewBytes(a.binary, ca), other = viewBytes(b.binary, cb)
      assert(encoded.equals(other), 'Meshopt stream changed')
      const decode = (view, bytes) => MeshoptDecoder.decodeGltfBufferAsync(view.count, view.byteStride, bytes, view.mode, view.filter ?? 'NONE')
      const [x, y] = await Promise.all([decode(ca, encoded), decode(cb, other)])
      assert(Buffer.from(x).equals(y), 'Decoded geometry changed')
      meshoptStreams++
    } else assert(viewBytes(a.binary, original).equals(viewBytes(b.binary, candidate)), 'Non-image view changed')
    verifiedViews++
  }
  const normalized = ({ bufferViews: _views, buffers: _buffers, images: _images, textures: _textures, materials: _materials, ...structure }, mapping) =>
    JSON.parse(JSON.stringify(structure), (key, value) => key === 'bufferView' ? mapping?.[value] ?? value : value)
  assert.deepEqual(normalized(a.document, row.viewMap), normalized(b.document))
  assert.deepEqual(a.document.buffers.slice(1), b.document.buffers.slice(1))
  const originalImage = (doc, ref) => doc.textures[ref.index].source
  const canChange = new Set(row.parameters.normalImages ?? row.parameters.resizeImages ?? row.parameters.pairs.flatMap(p => [p.ormImage, p.specularImage]))
  for (const [index, image] of a.document.images.entries()) {
    if (canChange.has(index)) continue
    const next = row.imageMap[index]
    assert.deepEqual({ ...image, bufferView: row.viewMap[image.bufferView] }, b.document.images[next])
    assert(imageBytes(a, index).equals(imageBytes(b, next)))
  }
  for (const [index, material] of a.document.materials.entries()) {
    const changed = b.document.materials[index]
    const beforeSlots = [...assignments(material)], afterSlots = [...assignments(changed)]
    const pair = row.parameters.pairs?.find(p => p.material === index)
    assert.deepEqual(beforeSlots.map(([path]) => path), afterSlots.map(([path]) => path))
    for (const [[, beforeRef], [, afterRef]] of beforeSlots.map((ref, i) => [ref, afterSlots[i]])) {
      const old = originalImage(a.document, beforeRef)
      const wanted = row.parameters.normalImages?.includes(old) ? row.parameters.normalImages[0]
        : pair?.specularImage === old ? pair.ormImage : old
      assert.equal(originalImage(b.document, afterRef), row.imageMap[wanted])
      assert.equal(a.document.textures[beforeRef.index].sampler, b.document.textures[afterRef.index].sampler)
      beforeRef.index = afterRef.index
    }
    assert.deepEqual(material, changed, 'Material parameters differ')
  }
  if (row.parameters.normalImages) {
    const { data, info } = await pixels(imageBytes(b, row.imageMap[row.parameters.normalImages[0]]))
    assert.deepEqual([info.width, info.height, ...data], [1, 1, ...row.parameters.neutral])
  } else if (row.parameters.resizeImages) {
    for (const index of row.parameters.resizeImages) {
      const original = await pixels(imageBytes(a, index))
      const candidate = await pixels(imageBytes(b, row.imageMap[index]))
      assert.deepEqual([candidate.info.width, candidate.info.height], [256, 256])
      for (let i = 0; i < candidate.data.length; i++) {
        const pixel = i >> 2, x = pixel % 256, y = pixel >> 8, channel = i % 4
        let expected = 0
        for (const dy of [0, 1]) for (const dx of [0, 1]) {
          expected += original.data[((2 * y + dy) * 512 + 2 * x + dx) * 4 + channel]
        }
        assert.equal(candidate.data[i], Math.round(expected / 4))
      }
    }
  } else {
    for (const p of row.parameters.pairs) {
      const [orm, spec, packed] = await Promise.all([
        pixels(imageBytes(a, p.ormImage)), pixels(imageBytes(a, p.specularImage)), pixels(imageBytes(b, row.imageMap[p.ormImage])),
      ])
      for (let x = 0; x < packed.data.length; x++) assert.equal(packed.data[x], x % 4 === 3 ? spec.data[x] : orm.data[x])
    }
  }
  const report = await validator.validateBytes(after)
  assert.equal(report.issues.numErrors, 0)
  const [original, candidate] = await Promise.all([row.baseline, row.candidate].map(path => analyzeModel(path)))
  // verifyWithThree installs a shared image shim, so run checks sequentially.
  const baselineScenes = await verifyWithThree(row.baseline, MeshoptDecoder)
  const candidateScenes = await verifyWithThree(row.candidate, MeshoptDecoder)
  assert.deepEqual(baselineScenes.map(({ textureObjects: _objects, ...scene }) => scene),
    candidateScenes.map(({ textureObjects: _objects, ...scene }) => scene))
  const metrics = (model, scenes) => ({
    imageBytes: model.textureSummary.encodedImageBytes, images: model.textureSummary.imageCount,
    textures: model.textureSummary.textureCount, estimatedGpuBytes: model.textureSummary.gpuRgbaBytesEstimate,
    ...scenes[0],
  })
  const check = { id: row.id, sourceSha256: row.before.sha256, derivativeSha256: row.after.sha256, wholeGlbDelta: after.length - before.length, verifiedViews, meshoptStreams,
    validator: report.issues, before: metrics(original, baselineScenes), after: metrics(candidate, candidateScenes) }
  assert.equal(check.after.textureObjects, ({ bassoon: 22, trombone: 43, tuba: 25, 'snare-drum': 18, timpani: 16 })[row.id])
  results.push(check)
  console.log(row.id, check.wholeGlbDelta, check.before.textureObjects, check.after.textureObjects)
}
await writeFile(output + '/verification.json', JSON.stringify(results, null, 2) + '\n')
