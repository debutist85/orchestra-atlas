import assert from 'node:assert/strict'
import { createServer } from 'vite'

const data = new Map()
let writes = 0
const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: { getItem: key => data.get(key) ?? null, setItem: (key, value) => { writes++; data.set(key, value) } },
})
const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom',
})
try {
  const { createEnsembleController, mapSelection } = await server.ssrLoadModule('/src/modules/orchestra-map/index.ts')
  const { familyInstrumentIds } = await server.ssrLoadModule('/src/domain/orchestra.ts')
  const family = familyId => ({ level: 'family', familyId })
  const instrument = (familyId, instrumentId) => ({ level: 'instrument', familyId, instrumentId })
  const strings = family('strings')
  const woodwinds = family('woodwinds')
  const brass = family('brass')
  const tuba = instrument('brass', 'tuba')
  const percussion = family('percussion')
  const flute = instrument('woodwinds', 'flute')
  const bassoon = instrument('woodwinds', 'bassoon')
  const horn = instrument('brass', 'horn')
  const cello = instrument('strings', 'cello')
  const invalid = { ...cello, familyId: 'brass' }
  const storageKey = 'orchestra-atlas.personal-ensemble'
  const panel = ensemble => ensemble.getSnapshot().map(entry => entry.group.instrumentId ?? entry.group.familyId)
  const fresh = () => { data.delete(storageKey); return createEnsembleController() }
  const ensemble = fresh()
  const snapshots = []
  const unsubscribe = ensemble.subscribe(() => snapshots.push(ensemble.getSelectedInstrumentIds()))
  const before = writes
  ensemble.setPinned(woodwinds, true)
  assert.deepEqual(panel(ensemble), ['woodwinds'])
  assert.deepEqual(snapshots, [familyInstrumentIds('woodwinds')])
  assert.equal(writes, before + 1, 'a whole family uses one persistence write')
  assert.equal(ensemble.getFamilyMembership('woodwinds'), 'full')
  assert.equal(ensemble.isInstrumentSelected('flute'), true)
  assert.ok(Object.isFrozen(ensemble.getSnapshot()[0].group))
  assert.throws(() => ensemble.getSelectedInstrumentIds().push('horn'), TypeError)
  const restored = ensemble.getSnapshot()
  ensemble.setPinned(flute, true)
  ensemble.setPinned(invalid, true)
  ensemble.setPinned(family('unknown'), true)
  assert.equal(ensemble.getFamilyMembership('unknown'), 'none')
  assert.equal(ensemble.getSnapshot(), restored)
  assert.equal(writes, before + 1)
  ensemble.setPinned(flute, false)
  assert.equal(ensemble.getFamilyMembership('woodwinds'), 'partial')
  assert.deepEqual(panel(ensemble), ['oboe', 'clarinet', 'bassoon'])
  ensemble.setPinned(flute, true)
  assert.deepEqual(panel(ensemble), ['woodwinds'])
  ensemble.toggle(woodwinds)
  assert.deepEqual(panel(ensemble), [])
  assert.equal(ensemble.getFamilyMembership('woodwinds'), 'none')
  const empty = ensemble.getSnapshot()
  const cleared = writes
  ensemble.setPinned(flute, false)
  assert.equal(ensemble.getSnapshot(), empty)
  assert.equal(writes, cleared)
  for (const complete of [ensemble.toggle, group => ensemble.setPinned(group, true)]) {
    ensemble.setPinned(flute, true)
    const single = ensemble.getSnapshot()
    ensemble.setPinned(flute, true)
    assert.equal(ensemble.getSnapshot(), single)
    ensemble.setPinned(horn, true)
    ensemble.setPinned(bassoon, true)
    ensemble.setPinned(cello, true)
    ensemble.setPinned(tuba, true)
    assert.equal(ensemble.getFamilyMembership('brass'), 'partial')
    assert.deepEqual(panel(ensemble), ['flute', 'horn', 'bassoon', 'cello', 'tuba'])
    ensemble.setPinned(tuba, false)
    complete(woodwinds)
    assert.deepEqual(panel(ensemble), ['woodwinds', 'horn', 'cello'])
    ensemble.toggle(flute)
    assert.deepEqual(panel(ensemble), ['oboe', 'clarinet', 'bassoon', 'horn', 'cello'])
    ensemble.setPinned(woodwinds, false)
    assert.deepEqual(panel(ensemble), ['horn', 'cello'])
    ensemble.setPinned(horn, false)
    ensemble.setPinned(cello, false)
  }
  unsubscribe()
  const emissions = snapshots.length
  ensemble.setPinned(woodwinds, true)
  ensemble.setPinned(brass, true)
  ensemble.setPinned(percussion, true)
  assert.deepEqual(panel(ensemble), ['woodwinds', 'brass', 'percussion'])
  assert.deepEqual(familyInstrumentIds('percussion'), ['pitchedPercussion', 'unpitchedPercussion', 'timpani'])
  assert.equal(ensemble.isInstrumentSelected('percussion'), false)
  assert.equal(snapshots.length, emissions)
  assert.deepEqual(createEnsembleController().getSelectedInstrumentIds(), ensemble.getSelectedInstrumentIds())
  assert.deepEqual(createEnsembleController().getSnapshot(), ensemble.getSnapshot())

  ensemble.setPinned(cello, true)
  let clearEvents = 0
  ensemble.subscribe(() => clearEvents++)
  const beforeClear = writes
  ensemble.clear()
  const clearedSnapshot = ensemble.getSnapshot()
  ensemble.clear()
  assert.equal(ensemble.getSnapshot(), clearedSnapshot)
  assert.deepEqual(clearedSnapshot, [])
  assert.equal(ensemble.getFamilyMembership('woodwinds'), 'none')
  assert.equal(ensemble.isInstrumentSelected('cello'), false)
  assert.equal(clearEvents, 1)
  assert.equal(writes, beforeClear + 1)
  assert.deepEqual(createEnsembleController().getSelectedInstrumentIds(), [])
  ensemble.setPinned(cello, true)
  assert.deepEqual(panel(ensemble), ['cello'])

  data.set(storageKey, JSON.stringify([
    { group: flute }, { group: horn }, { group: woodwinds, muted: true }, { group: flute }, { group: invalid },
    { group: instrument('strings', 'contrabass') }, { group: instrument('percussion', 'pitched-percussion') },
    { group: { level: 'orchestra' } }, null,
  ]))
  const migration = writes
  const migrated = createEnsembleController()
  assert.deepEqual(panel(migrated), ['woodwinds', 'horn', 'doubleBass', 'pitchedPercussion'])
  assert.deepEqual(JSON.parse(data.get(storageKey)), { version: 2,
    selectedInstrumentIds: [...familyInstrumentIds('woodwinds'), 'horn', 'doubleBass', 'pitchedPercussion'] })
  assert.equal(writes, migration + 1)
  assert.deepEqual(createEnsembleController().getSnapshot(), migrated.getSnapshot())
  assert.equal(writes, migration + 1)
  data.set(storageKey, '[]')
  assert.deepEqual(createEnsembleController().getSnapshot(), [])
  assert.deepEqual(JSON.parse(data.get(storageKey)), { version: 2, selectedInstrumentIds: [] })
  data.set(storageKey, '{')
  assert.deepEqual(createEnsembleController().getSnapshot(), [])
  assert.equal(data.get(storageKey), '{', 'opening malformed storage does not replace it')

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
