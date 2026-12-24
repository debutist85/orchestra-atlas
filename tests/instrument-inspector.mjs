import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { verifyAnatomyStore } from './anatomy-store.mjs'
import { verifyDemoPlaybackCoordination } from './demo-playback-coordination.mjs'
import { verifyHotspots } from './hotspots.mjs'
import { verifyInstrumentPerformance } from './instrument-performance.mjs'
import { verifyNodeAudio } from './node-audio.mjs'

const server = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
})
try {
  const { createInspectorSession, createMediaActivity } = await server.ssrLoadModule('/src/modules/instrument-inspector/inspector-session.ts')
  const { createInspectorMediaPolicy } = await server.ssrLoadModule('/src/app/listening-policy/demo-playback-coordination.ts')
  const { usePlaybackStore } = await server.ssrLoadModule('/src/components/playback-controls/playback-store.ts')
  const left = createInspectorSession({ width: 800 }, true)
  const right = createInspectorSession({ width: 320 }, false)
  left.anatomyStore.getState().selectAnatomyPart('Anchor_Bow')
  left.hotspotStore.getState().load('violin')
  left.hotspotStore.getState().setPlacement('add')
  assert.equal(right.anatomyStore.getState().selectedPartId, null)
  assert.equal(right.hotspotStore.getState().placement, 'off')
  assert.equal(right.layoutStore.getState().width, 320)
  assert.equal(right.layoutStore.getState().exploreSettled, false)

  const mediaPolicy = createInspectorMediaPolicy()
  const audio = createMediaActivity('technique-audio', mediaPolicy)
  const video = createMediaActivity('technique-video', mediaPolicy)
  usePlaybackStore.setState({ status: 'playing' })
  audio.start()
  audio.start()
  video.start()
  assert.equal(usePlaybackStore.getState().status, 'paused')
  audio.end()
  audio.end()
  assert.equal(usePlaybackStore.getState().status, 'paused')
  video.end()
  assert.equal(usePlaybackStore.getState().status, 'playing')
  console.log('Passed independent Inspector sessions and overlapping contextual media intents.')
  await verifyAnatomyStore(server)
  await verifyHotspots(server)
  await verifyInstrumentPerformance(server)
  await verifyDemoPlaybackCoordination(server)
  await verifyNodeAudio(server)
} finally {
  await server.close()
}
