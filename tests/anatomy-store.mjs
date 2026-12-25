import assert from 'node:assert/strict'

export async function verifyAnatomyStore(server) {
  const { createAnatomyStore } = await server.ssrLoadModule('/src/modules/instrument-inspector/anatomy/anatomy-store.ts')
  const anatomy = createAnatomyStore()
  const state = () => {
    const { selectedPartId, performanceOpen } = anatomy.getState()
    return { selectedPartId, performanceOpen }
  }
  assert.deepEqual(state(), { selectedPartId: null, performanceOpen: false })

  anatomy.getState().openPerformance()
  for (const id of ['Anchor_Bow', 'hotspot-1', 'hotspot-2']) {
    anatomy.getState().selectAnatomyPart(id)
    assert.deepEqual(state(), { selectedPartId: id, performanceOpen: false })
    anatomy.getState().openPerformance()
    assert.equal(state().performanceOpen, false)
  }

  anatomy.getState().returnToInstrument()
  assert.deepEqual(state(), { selectedPartId: null, performanceOpen: false })
  anatomy.getState().openPerformance()
  assert.equal(state().performanceOpen, true)
  anatomy.getState().closePerformance()
  assert.equal(state().performanceOpen, false)
  console.log('Passed anatomy selection, authored identities and overview performance transitions.')
}
