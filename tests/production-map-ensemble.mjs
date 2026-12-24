import assert from 'node:assert/strict'
import { createServer } from 'vite'

const data = new Map()
const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) },
})
const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom',
})
try {
  const { createEnsembleController, mapSelection } = await server.ssrLoadModule('/src/features/orchestra-map/production/index.ts')
  const strings = { level: 'family', familyId: 'strings' }
  const cello = { level: 'instrument', familyId: 'strings', instrumentId: 'cello' }
  const invalid = { ...cello, familyId: 'brass' }
  const storageKey = 'orchestra-atlas.personal-ensemble'
  data.set(storageKey, JSON.stringify([{ group: strings, muted: true }, { group: strings }, { group: invalid }]))
  const ensemble = createEnsembleController()
  const restored = ensemble.getSnapshot()
  assert.deepEqual(restored, [{ group: strings, muted: true }])
  assert.ok(Object.isFrozen(restored[0].group))

  const caption = []
  const panel = []
  const unsubscribeCaption = ensemble.subscribe(() => caption.push(ensemble.getSnapshot()))
  const unsubscribePanel = ensemble.subscribe(() => panel.push(ensemble.getSnapshot()))
  ensemble.setPinned(invalid, true)
  ensemble.setPinned(strings, true)
  assert.equal(ensemble.getSnapshot(), restored)
  ensemble.setPinned(cello, true)
  assert.equal(caption[0], panel[0])
  assert.deepEqual(createEnsembleController().getSnapshot(), panel[0])
  unsubscribePanel()
  ensemble.setPinned(cello, false)
  assert.deepEqual(caption[1], restored)
  assert.equal(panel.length, 1)
  unsubscribeCaption()
  ensemble.setPinned(strings, false)
  assert.equal(caption.length, 2)
  assert.deepEqual(createEnsembleController().getSnapshot(), [])

  const selectionEvents = []
  const unsubscribeSelection = mapSelection.subscribe((after, before) => selectionEvents.push({ after, before }))
  mapSelection.navigate(strings)
  mapSelection.navigate(strings)
  mapSelection.navigate(invalid)
  assert.deepEqual(mapSelection.getSnapshot(), cello)
  unsubscribeSelection()
  mapSelection.navigate({ level: 'orchestra' })
  assert.deepEqual(selectionEvents, [
    { before: { level: 'orchestra' }, after: strings },
    { before: strings, after: cello },
  ])
  console.log('Passed map selection and ensemble contracts, including restore, validation, deduplication, persistence and unsubscribe.')
} finally {
  await server.close()
  if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage)
  else delete globalThis.localStorage
}
