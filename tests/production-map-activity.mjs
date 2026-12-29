import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom',
})
try {
  const { createMapActivitySource } = await server.ssrLoadModule('/src/modules/orchestra-map/activity-visualization/activity-source.ts')
  const profile = {
    duration: 2, sampleInterval: 1, instruments: { cello: [0.6, 0.6] },
    gates: { cello: [0.5, 1.5] }, onsets: { cello: [{ time: 0.5, strength: 0.8 }] },
  }
  const clock = { profile, position: 0.47, status: 'playing', epoch: 0, audibleStarted: false }
  let reads = 0
  const source = createMapActivitySource(() => { reads++; return clock })
  const frame = source()
  const first = frame.activity
  assert.deepEqual(first.get('cello'), { intensity: 0, attack: 0, active: false })
  clock.position = 0.49
  assert.equal(source(), frame)
  assert.equal(reads, 2, 'The map pulls one clock frame per sample')
  assert.notEqual(frame.activity, first)
  assert.deepEqual(frame.activity.get('cello'), { intensity: 0.6, attack: 0.8, active: true },
    'A pending play request applies the existing 20 ms lead once')
  assert.equal(first.get('cello').intensity, 0, 'Sampling does not mutate the previous scene buffer')
  const second = frame.activity
  clock.status = 'paused'
  clock.epoch = 1
  assert.equal(source().activity, first)
  assert.equal(frame.epoch, 1)
  assert.deepEqual(first.get('cello'), { intensity: 0, attack: 0, active: false })
  clock.profile = { ...profile, instruments: { horn: [0.5, 0.5] } }
  clock.status = 'playing'
  assert.equal(source().activity, second)
  assert.equal(second.has('cello'), false)
  assert.equal(second.get('horn').intensity, 0.5)
  const weights = new Map([['cello', 0], ['horn', .25]])
  const weightedClock = { ...clock, profile: { ...profile, instruments: { ...profile.instruments, horn: [.5, .5] } },
    audibleStarted: true, audibleWeights: weights }
  const weightedSource = createMapActivitySource(lead => {
    assert.equal(lead, .02, 'gain automation receives the same visual lead as the recording profile')
    return weightedClock
  })
  const weighted = weightedSource()
  assert.deepEqual(weighted.activity.get('cello'), { intensity: 0, attack: 0, active: false },
    'A silent instrument may have a recorded note and onset')
  assert.equal(weighted.activity.get('horn').intensity, .125)
  weights.set('cello', .5)
  assert.deepEqual(weightedSource().activity.get('cello'), { intensity: .3, attack: .4, active: true })
  assert.equal(weightedClock.profile.instruments.cello[0], .6, 'Recorded profile is unchanged')
  console.log('Passed single-pull map activity, reusable frame buffers, visual lead, pause, seek epoch and profile replacement.')
} finally { await server.close() }
