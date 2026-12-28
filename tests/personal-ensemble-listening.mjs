import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom',
})
const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
const storage = new Map()
let writes = 0
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: { getItem: key => storage.get(key), setItem: (key, value) => { writes++; storage.set(key, value) } },
})

try {
  const { connectListeningEngine } = await server.ssrLoadModule('/src/app/listening-policy/listening-policy.ts')
  const { useListeningLockStore: lock } = await server.ssrLoadModule('/src/app/listening-policy/listening-lock-store.ts')
  const { createEnsembleController, mapSelection } = await server.ssrLoadModule('/src/modules/orchestra-map/index.ts')
  const { currentExcerpt, hasRecordedStem } = await server.ssrLoadModule('/src/modules/audio-engine/resources/excerpt.ts')
  const { playbackPlan } = await server.ssrLoadModule('/src/modules/audio-engine/mixing/playback-plan.ts')
  const { backgroundGainFor } = await server.ssrLoadModule('/src/modules/audio-engine/mixing/audio-selection.ts')
  const { instrumentCatalog, familyInstrumentIds } = await server.ssrLoadModule('/src/domain/orchestra.ts')

  const orchestra = { level: 'orchestra' }
  const family = familyId => ({ level: 'family', familyId })
  const instrument = (familyId, instrumentId) => ({ level: 'instrument', familyId, instrumentId })
  const flute = instrument('woodwinds', 'flute')
  const cello = instrument('strings', 'cello')
  const horn = instrument('brass', 'horn')
  const ensemble = createEnsembleController()
  const updates = []
  const disconnect = connectListeningEngine({ applySelection: selection => updates.push(selection) }, ensemble)
  const latest = (mode, ids) => {
    assert.equal(updates.at(-1).effectiveListeningMode, mode)
    assert.deepEqual(updates.at(-1).selectedInstrumentIds, ids)
  }
  const pin = (group, value = true) => ensemble.setPinned(group, value)
  const tutti = enabled => lock.getState().setLockFullOrchestra(enabled)
  latest('normal', [])
  mapSelection.navigate(flute)
  latest('highlight', ['flute'])
  tutti(true)
  latest('normal', [])
  tutti(false)
  latest('highlight', ['flute'])
  pin(cello)
  pin(horn)
  latest('ensemble', ['cello', 'horn'])
  const stable = updates.length
  mapSelection.navigate(family('brass'))
  pin(horn)
  assert.equal(updates.length, stable)
  tutti(true)
  latest('normal', [])
  const locked = updates.length
  pin(cello, false)
  pin(family('woodwinds'))
  pin(family('woodwinds'), false)
  pin(cello)
  assert.equal(updates.length, locked)
  tutti(false)
  latest('ensemble', ['cello', 'horn'])
  const beforeClear = [updates.length, writes]
  ensemble.clear()
  ensemble.clear()
  latest('highlight', familyInstrumentIds('brass'))
  assert.deepEqual([updates.length, writes], beforeClear.map(value => value + 1))
  assert.deepEqual(mapSelection.getSnapshot(), family('brass'))

  const beforeFamily = [updates.length, writes]
  pin(family('brass'))
  assert.deepEqual([updates.length, writes], beforeFamily.map(value => value + 1))
  latest('ensemble', familyInstrumentIds('brass'))
  tutti(true)
  const lockedClear = updates.length
  ensemble.clear()
  assert.equal(updates.length, lockedClear)
  latest('normal', [])
  tutti(false)
  latest('highlight', familyInstrumentIds('brass'))
  for (const id of ['strings', 'woodwinds', 'brass', 'percussion', 'other']) pin(family(id))
  latest('normal', [])
  const fullCount = updates.length
  tutti(true)
  tutti(false)
  assert.equal(updates.length, fullCount, 'full canonical membership and Tutti share one effective selection')
  disconnect()
  const disconnected = updates.length
  mapSelection.navigate(orchestra)
  pin(cello)
  assert.equal(updates.length, disconnected)

  const mix = ids => ({ effectiveListeningMode: 'ensemble', selectedInstrumentIds: ids })
  const full = instrumentCatalog.map(group => group.instrument)
  const strings = familyInstrumentIds('strings')
  const woodwinds = familyInstrumentIds('woodwinds')
  const brass = familyInstrumentIds('brass')
  const allStems = ['full_orchestra', 'strings', 'woodwinds', 'brass', 'timpani', 'violin', 'viola', 'cello', 'contrabass', 'horn', 'trumpet', 'flute', 'oboe', 'clarinet', 'bassoon']
  const plan = (ids, available = allStems, excerpt = currentExcerpt) => playbackPlan(mix(ids), excerpt, available)
  assert.deepEqual(plan(full), { mode: 'orchestra', stemIds: [] })
  assert.deepEqual(plan(strings).stemIds, ['strings'])
  assert.deepEqual(plan(['doubleBass', 'viola']).stemIds, ['contrabass', 'viola'])
  assert.deepEqual(plan([...strings, 'horn']).stemIds, ['horn', 'strings'])
  assert.deepEqual(plan([...brass, ...woodwinds]).stemIds, ['brass', 'woodwinds'])
  assert.deepEqual(plan(['flute', 'cello', 'flute', 'horn']).stemIds, ['cello', 'flute', 'horn'])
  assert.deepEqual(plan(['timpani', ...familyInstrumentIds('percussion')]).stemIds, ['timpani'])
  assert.deepEqual(plan(['piano', 'tuba']).stemIds, [])
  assert.deepEqual(plan(strings, ['cello', 'violin']).stemIds, ['cello', 'violin'])
  assert.deepEqual(plan(['cello', 'timpani']).stemIds, plan(['cello', ...familyInstrumentIds('percussion')]).stemIds)
  const shared = { ...currentExcerpt, stems: { ...currentExcerpt.stems, horn: 'cello.wav' } }
  assert.deepEqual(plan([...strings, 'horn'], allStems, shared).stemIds, ['strings'])
  assert.equal(backgroundGainFor(mix(['cello', 'horn'])), 0)
  assert.equal(backgroundGainFor(mix(['tuba'])), 0)
  const filtered = createEnsembleController(hasRecordedStem)
  filtered.clear()
  const harp = instrument('other', 'harp')
  const piano = instrument('other', 'piano')
  const trombone = instrument('brass', 'trombone')
  const unavailable = [harp, piano, trombone, family('other')]
  const beforeDisabled = writes
  for (const group of unavailable) {
    assert.equal(filtered.canPin(group), false)
    filtered.toggle(group)
    filtered.setPinned(group, true)
  }
  assert.equal(writes, beforeDisabled)
  assert.deepEqual(filtered.getSelectedInstrumentIds(), [])
  filtered.setPinned(family('brass'), true)
  assert.deepEqual(filtered.getSelectedInstrumentIds(), ['horn', 'trumpet'])
  assert.deepEqual(plan(filtered.getSelectedInstrumentIds()).stemIds, ['brass'])
  assert.equal(filtered.getFamilyMembership('brass'), 'full')
  filtered.toggle(family('brass'))
  assert.deepEqual(filtered.getSelectedInstrumentIds(), [])
  storage.set('orchestra-atlas.personal-ensemble', JSON.stringify({ version: 2, selectedInstrumentIds: ['harp', 'piano', 'cello'] }))
  assert.deepEqual(createEnsembleController(hasRecordedStem).getSelectedInstrumentIds(), ['cello'])
  console.log('Passed Tutti, canonical membership, navigation precedence, atomic Clear, coverage and stem deduplication.')
} finally {
  if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage)
  else delete globalThis.localStorage
  await server.close()
}
