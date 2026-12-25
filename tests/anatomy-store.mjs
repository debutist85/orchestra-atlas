import assert from 'node:assert/strict'

export async function verifyAnatomyStore(server) {
  const { createAnatomyStore } = await server.ssrLoadModule('/src/modules/instrument-inspector/anatomy/anatomy-store.ts')
  const useAnatomyStore = createAnatomyStore()
  const state = () => {
    const { selectedPartId, selectedActionId, demonstrationOpen } = useAnatomyStore.getState()
    return { selectedPartId, selectedActionId, demonstrationOpen }
  }
  const store = () => useAnatomyStore.getState()

  assert.deepEqual(state(), { selectedPartId: null, selectedActionId: null, demonstrationOpen: false }, 'starts fully deselected')

  // No part selected: actions are ignored.
  store().selectAction('discover', 'violin')
  assert.equal(state().selectedActionId, null)

  store().selectAnatomyPart('Anchor_Bow')
  assert.deepEqual(state(), { selectedPartId: 'Anchor_Bow', selectedActionId: null, demonstrationOpen: false })

  // Only the selected part's actions, on this instrument, are accepted.
  store().selectAction('harmonics', 'violin')
  assert.equal(state().selectedActionId, null, 'an action of another part is ignored')
  store().selectAction('stroke', 'violin')
  assert.equal(state().selectedActionId, null, 'an action configured nowhere on this instrument is ignored')
  store().selectAction('discover', 'violin')
  assert.equal(state().selectedActionId, null, 'Discover is no longer an action')

  // A removed action cannot open a demonstration.
  store().openDemonstration('violin')
  assert.equal(state().demonstrationOpen, false)

  // Techniques are audio only: a video medium is not offered.
  store().selectAction('col-legno', 'violin', 'video')
  assert.equal(state().selectedActionId, null, 'invalid medium is ignored')

  // Audio is inline and cannot open the sliding video panel.
  store().selectAction('col-legno', 'violin', 'audio')
  store().openDemonstration('violin')
  assert.equal(state().demonstrationOpen, false)
  assert.equal(state().selectedActionId, 'col-legno')

  store().clearAction()
  assert.equal(store().selectedMedia, null)
  assert.equal(state().selectedActionId, null, 'Discover restores anatomy text by clearing the technique')
  assert.deepEqual(state(), { selectedPartId: 'Anchor_Bow', selectedActionId: null, demonstrationOpen: false }, 'clearing the action keeps the part')

  // Selecting a different part clears the action.
  store().selectAction('col-legno', 'violin', 'audio')
  store().selectAnatomyPart('Anchor_Scroll')
  assert.deepEqual(state(), { selectedPartId: 'Anchor_Scroll', selectedActionId: null, demonstrationOpen: false })

  store().returnToInstrument()
  assert.deepEqual(state(), { selectedPartId: null, selectedActionId: null, demonstrationOpen: false }, 'returnToInstrument clears everything')

  for (const [part, technique] of [['hotspot-1', 'harmonics'], ['hotspot-2', 'pizzicato'], ['hotspot-3', 'arco']]) {
    store().selectAnatomyPart(part)
    store().selectAction(technique, 'violin', 'audio')
    assert.equal(state().selectedPartId, part, 'the authored hotspot identity is retained')
    assert.equal(state().selectedActionId, technique)
    store().selectAnatomyPart(part)
    store().selectAction(technique, 'viola', 'audio')
    assert.equal(state().selectedActionId, null, 'the alias is scoped to the Violin')
  }
  console.log('Passed anatomy-store selection, part-action validity, demonstration availability, and reset transitions.')
}
