import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { createServer } from 'vite'

const temp = await mkdtemp(join(tmpdir(), 'atlas-export-'))
const options = { configFile: false, mode: 'test', server: { middlewareMode: true, ws: false }, appType: 'custom' }
const server = await createServer(options)
const storage = new Map()
const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: key => storage.get(key) ?? null,
} })
let roundTrip
try {
  const { createArtDirectionArchive } = await server.ssrLoadModule('/src/dev/composition-editor/export-all.ts')
  const mapKey = 'orchestra-atlas.camera-calibration.v1'
  const inspectorKey = 'atlas.inspector-composition-editor.v1'
  const hotspotKey = 'atlas.hotspot-composition-editor.v1'
  const illustrationKey = 'atlas.composition-editor.v1'
  const map = { orchestra: { landscape: { camera: { x: .6, y: .55, zoom: 1.1 } } },
    families: {}, instruments: { harp: { portrait: { content: { x: .1, y: .2 } } } } }
  const inspector = { harp: { portrait: { model: { rotation: [2, 4, 6], scale: .8 } } } }
  const camera = { position: [1, 2, 4], target: [0, 0, 0], duration: .8 }
  const hotspots = { timpani: { 'hotspot-1': { landscape: { camera }, portrait: {
    description: { position: [.2, .5] },
  } } } }
  const illustration = { 'instrument:harp': { landscape: { illustration: { scale: 1.25 } },
    treatment: { tint: true, source: 'custom', color: '#334455', strength: .5 } } }
  const currentViola = { tint: true, opacity: .7 }
  const legacyViola = { brightness: .85, contrast: 1.15 }
  const storedIllustration = { ...illustration, 'instrument:viola': { treatment: { ...currentViola, ...legacyViola } },
    'instrument:violin': { treatment: { brightness: 1.4 } } }
  storage.set(mapKey, JSON.stringify(map))
  storage.set(inspectorKey, JSON.stringify({ draft: inspector }))
  storage.set(hotspotKey, JSON.stringify({ version: 1, draft: hotspots }))
  storage.set(illustrationKey, JSON.stringify({ draft: storedIllustration, workspace: { guides: false } }))
  const before = [...storage]
  const currentMap = structuredClone(map)
  currentMap.orchestra.landscape.camera.zoom = 1.12
  const currentHotspots = structuredClone(hotspots)
  currentHotspots.timpani['hotspot-1'].portrait.description.position = [.21, .5]
  const archive = createArtDirectionArchive({ map: () => currentMap, inspector, hotspot: currentHotspots })
  assert.deepEqual([...storage], before)

  const output = process.env.ATLAS_EXPORT_ARCHIVE || join(temp, archive.filename)
  await writeFile(output, archive.bytes)
  execFileSync('unzip', ['-tq', output])
  const destination = join(temp, 'files')
  await mkdir(destination)
  execFileSync('unzip', ['-q', output, '-d', destination])
  const json = async relative => JSON.parse(await readFile(join(destination, relative), 'utf8'))
  const manifest = await json('manifest.json')
  assert.equal(manifest.configurations.length, 4)
  assert.deepEqual(manifest.configurations.map(entry => entry.draftEntries), [2, 1, 2, 3])
  assert.ok(manifest.warnings.some(warning => warning.includes('prepare-tinted-illustrations')))
  const [mapPath, inspectorPath, hotspotPath, illustrationPath] = manifest.configurations.map(entry => entry.path)
  const exportedMap = await json(mapPath)
  const exportedInspector = await json(inspectorPath)
  const exportedHotspots = await json(hotspotPath)
  assert.deepEqual(exportedMap.families, JSON.parse(await readFile(mapPath)).families)
  assert.deepEqual(exportedInspector.violin, JSON.parse(await readFile(inspectorPath)).violin)
  assert.deepEqual(exportedHotspots.violin, JSON.parse(await readFile(hotspotPath)).violin)
  assert.deepEqual(await json(illustrationPath), { ...illustration, 'instrument:viola': { treatment: currentViola } })
  assert.deepEqual(manifest.legacyIllustrationTreatment, {
    'instrument:viola': legacyViola, 'instrument:violin': { brightness: 1.4 },
  })
  assert.ok(manifest.warnings.some(warning => warning.includes('Retired illustration brightness and contrast')))
  assert.deepEqual(exportedHotspots.timpani['hotspot-1'].portrait,
    { ...JSON.parse(await readFile(hotspotPath)).timpani['hotspot-1'].portrait, description: { position: [.21, .5] } })

  // Redirect JSON imports to the extracted replacements, keeping the real runtime resolvers.
  const extracted = new Map([mapPath, inspectorPath, hotspotPath].map(path => [basename(path), join(destination, path)]))
  roundTrip = await createServer({ ...options, plugins: [{
    name: 'extracted-config-fixtures', enforce: 'pre',
    resolveId(source, importer) {
      if (importer?.includes('/composition/') && extracted.has(source.slice(2))) return extracted.get(source.slice(2))
    },
  }] })
  const { mapComposition } = await roundTrip.ssrLoadModule('/src/modules/orchestra-map/composition/compositions.ts')
  const { inspectorCompositionFor } = await roundTrip.ssrLoadModule('/src/modules/instrument-inspector/composition/definitions.ts')
  const { hotspotCompositionFor } = await roundTrip.ssrLoadModule('/src/modules/instrument-inspector/composition/hotspot-compositions.ts')
  assert.equal(mapComposition({ level: 'orchestra' }, 'landscape').camera.zoom, 1.12)
  assert.equal(mapComposition({ level: 'instrument', instrumentId: 'harp', familyId: 'other' }, 'portrait').content.x, .1)
  assert.deepEqual(inspectorCompositionFor('harp', 'portrait'), inspector.harp.portrait)
  assert.deepEqual(hotspotCompositionFor('timpani', 'hotspot-1', 'landscape', () => ({})).camera, camera)
  assert.deepEqual(hotspotCompositionFor('timpani', 'hotspot-1', 'portrait', () => ({})).description.position, [.21, .5])
  assert.deepEqual(hotspotCompositionFor('timpani', 'hotspot-1', 'portrait', () => ({})).camera, camera)

  const { resolveComposition } = await server.ssrLoadModule('/src/modules/orchestra-map/art-direction/model.ts')
  assert.equal(resolveComposition(await json(illustrationPath), 'instrument:harp', 1440, 900, 'landscape').sections.illustration.scale, 1.25)

  for (const [key, bad, label] of [
    [mapKey, '{', /Orchestra Map/],
    [mapKey, '{"families":{"unknown":{}}}', /Orchestra Map/],
    [mapKey, '{"orchestra":{"square":{"content":{"x":1,"y":1}}}}', /Orchestra Map/],
    [inspectorKey, '{"draft":{"unknown":{"landscape":{"model":{"rotation":[1,2,3],"scale":1}}}}}', /Inspector overview/],
    [hotspotKey, '{"version":2,"draft":{}}', /Anatomy hotspots/],
    [hotspotKey, '{"version":1,"draft":{"timpani":{"hotspot-1":{"portrait":{"camera":{"position":[0,1],"target":[0,0,0]}}}}}}', /Anatomy hotspots/],
    [illustrationKey, '{"draft":{"unknown":{"treatment":{"brightness":1}}}}', /Illustration authoring/],
    [illustrationKey, '{"draft":{"instrument:viola":{"treatment":{"brightness":"bad"}}}}', /Illustration authoring: instrument:viola: treatment: brightness/],
    [illustrationKey, '{"draft":{"instrument:viola":{"treatment":{"saturation":1}}}}', /Illustration authoring/],
  ]) {
    const saved = storage.get(key)
    storage.set(key, bad)
    assert.throws(() => createArtDirectionArchive(), label)
    storage.set(key, saved)
  }
  const { configuredHotspots } = await server.ssrLoadModule('/src/modules/instrument-inspector/content/hotspots.ts')
  const { modelAssetPath } = await server.ssrLoadModule('/src/modules/instrument-inspector/content/explorable-instruments.ts')
  const pedal = configuredHotspots('timpani')[0]
  const legacyKey = `orchestra-atlas:hotspot-draft:timpani:${modelAssetPath('timpani')}`
  storage.set(legacyKey, JSON.stringify({ hotspots: [{ ...pedal, position: [99, 99, 99], view: { portrait: camera } }] }))
  storage.delete(hotspotKey)
  const legacyZip = join(temp, 'legacy.zip')
  await writeFile(legacyZip, createArtDirectionArchive().bytes)
  const extractLegacyHotspot = () => JSON.parse(execFileSync('unzip', ['-p', legacyZip, hotspotPath], { encoding: 'utf8' }))
  assert.deepEqual(extractLegacyHotspot().timpani[pedal.id].portrait, { camera })
  storage.set(hotspotKey, JSON.stringify({ version: 1, draft: { timpani: { [pedal.id]: {} },
    violin: { 'hotspot-1': { portrait: { position: [.1, 0] } } },
    viola: { 'hotspot-1': { portrait: { position: [-.2, 0] } } },
  } }))
  await writeFile(legacyZip, createArtDirectionArchive().bytes)
  const reset = extractLegacyHotspot()
  assert.equal(reset.timpani[pedal.id].portrait, undefined, 'A reset does not replay the legacy camera')
  assert.deepEqual(reset.violin['hotspot-1'].portrait.position, [.1, 0])
  assert.deepEqual(reset.viola['hotspot-1'].portrait.position, [-.2, 0])
  console.log('Verified archive integrity, complete configurations, pending edits, validation failures and runtime round trip.')
} finally {
  if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage)
  else delete globalThis.localStorage
  await roundTrip?.close()
  await server.close()
  await rm(temp, { recursive: true, force: true })
}
