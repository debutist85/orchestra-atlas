import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false, mode: 'test',
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom',
})
const storage = new Map()
globalThis.localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) }
try {
  const { readHotspotDrafts, loadHotspotDrafts, mergeHotspotDrafts, hotspotStorageKey } = await server.ssrLoadModule('/src/dev/composition-editor/hotspot-workspace.ts')
  const { configuredHotspots } = await server.ssrLoadModule('/src/modules/instrument-inspector/content/hotspots.ts')
  const { modelAssetPath } = await server.ssrLoadModule('/src/modules/instrument-inspector/content/explorable-instruments.ts')
  const { resolveHotspotComposition } = await server.ssrLoadModule('/src/modules/instrument-inspector/composition/hotspot-compositions.ts')
  const pedal = configuredHotspots('timpani')[0]
  const id = pedal.id
  assert.equal(modelAssetPath('viola'), modelAssetPath('violin'))
  const camera = { position: [1, 2, 3], target: [0, 0, 0], duration: .45 }
  const legacyKey = `orchestra-atlas:hotspot-draft:timpani:${modelAssetPath('timpani')}`
  const legacy = JSON.stringify({ hotspots: [{ ...pedal, position: [99, 99, 99], view: { ...pedal.view, portrait: camera } }] })
  storage.set(legacyKey, legacy)
  let result = loadHotspotDrafts()
  assert.equal(result.migrated, 1)
  assert.deepEqual(result.drafts, { timpani: { [id]: { portrait: { camera } } } })
  assert.equal(storage.get(legacyKey), legacy)
  storage.set(hotspotStorageKey, JSON.stringify({ version: 1, draft: {} }))
  assert.equal(loadHotspotDrafts().migrated, 0, 'A reset does not reimport legacy drafts on reload')
  storage.set(hotspotStorageKey, JSON.stringify({ version: 2, draft: result.drafts }))
  assert.equal(loadHotspotDrafts().writable, false)
  const draft = readHotspotDrafts({
    unknown: { [id]: { portrait: { camera } } },
    timpani: {
      unknown: { portrait: { camera } },
      [id]: {
        landscape: { camera: { position: [0, 0, 0], target: [0, 0, 0] }, position: [5, .2] },
        portrait: { description: { position: [.1, .6] } },
        diagonal: { camera },
      },
    },
    viola: { Anchor_Bow: { landscape: { position: [.1, 0] } } },
    violin: { Anchor_Bow: { landscape: { position: [-.2, 0] } } },
    cello: { 'hotspot-1': { landscape: { position: [-.2, 0] } } },
  })
  assert.deepEqual(draft.timpani, { [id]: { portrait: { description: { position: [.1, .6] } } } })
  assert.equal(draft.unknown, undefined)
  const exported = mergeHotspotDrafts(draft)
  assert.deepEqual(exported.timpani[id].landscape.camera, pedal.view.landscape)
  assert.equal(exported.timpani[id].portrait.camera, undefined)
  assert.deepEqual(exported.cello['hotspot-1'].landscape.position, [-.2, 0])
  assert.deepEqual(exported.viola.Anchor_Bow.landscape.position, [.1, 0])
  assert.deepEqual(exported.violin.Anchor_Bow.landscape.position, [-.2, 0])
  assert.deepEqual(exported.timpani[id].portrait.description.position, [.1, .6])
  assert.equal(JSON.stringify(mergeHotspotDrafts(draft)), JSON.stringify(exported))
  assert.deepEqual(resolveHotspotComposition(readHotspotDrafts(JSON.parse(JSON.stringify(exported))).timpani[id], 'portrait', () => ({})).camera, pedal.view.landscape)
  console.log('Verified legacy camera-only migration, scoped reset, malformed draft protection, independent identities, and production-compatible export.')
} finally {
  delete globalThis.localStorage
  await server.close()
}
