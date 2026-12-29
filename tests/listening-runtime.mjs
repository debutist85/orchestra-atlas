import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { brotliDecompressSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { createServer } from 'vite'
import { compactGainActivity } from '../scripts/compact-activity.mjs'

const server = await createServer({
  configFile: false, mode: 'test', optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom',
})
const originals = { fetch, setInterval, clearInterval, requestAnimationFrame: globalThis.requestAnimationFrame, AudioContext: globalThis.AudioContext, window: globalThis.window }
const flush = async () => { for (let i = 0; i < 20; i++) await new Promise(resolve => setImmediate(resolve)) }
const deadline = work => {
  let timer
  return Promise.race([work, new Promise((_, reject) => {
    timer = setTimeout(() => reject(Error('Audio work did not settle')), 1000)
  })]).finally(() => clearTimeout(timer))
}
const manifest = { version: 1, excerptId: 'beethoven-7th-2nd', duration: 90, chunkDuration: 15, chunkCount: 6, stems: ['full_orchestra', 'strings', 'cello'] }
const profile = { version: 2, excerptId: manifest.excerptId, duration: 90, sampleInterval: 15, analysisByKey: {}, instruments: { cello: [.0001, .2, .7, .3, .1, .4] }, instrumentsShared: { cello: [.00001, .1, .4, .2, .05, .3] }, orchestra: [.0001, .4, .8, .6, .1, .5] }
let requests = [], contexts = []
const parameter = () => ({
  value: 1, setTargetAtTime() {}, cancelAndHoldAtTime() {}, cancelScheduledValues() {}, setValueAtTime() {},
  linearRampToValueAtTime(value, endTime) { this.ramp = { value, endTime } },
})
class Node {
  gain = parameter(); stopped = false; disconnected = false
  connect() { return this }
  disconnect() { this.disconnected = true }
  stop() { this.stopped = true }
  start(...args) { this.starts = args }
}
class Context {
  currentTime = 0; sampleRate = 48000; destination = new Node(); sources = []; gains = []; closed = false
  constructor() { contexts.push(this) }
  resume() { return Promise.resolve() }
  close() { this.closed = true; return Promise.resolve() }
  createGain() { const gain = new Node(); this.gains.push(gain); return gain }
  createDynamicsCompressor() { return Object.assign(new Node(), Object.fromEntries(['threshold', 'knee', 'ratio', 'attack', 'release'].map(key => [key, parameter()]))) }
  createBufferSource() { const source = new Node(); this.sources.push(source); return source }
  async decodeAudioData(bytes) { return { url: new TextDecoder().decode(bytes), length: 720000, numberOfChannels: 2 } }
}
const mockFetch = async url => {
  requests.push(String(url))
  if (String(url).endsWith('manifest.json')) return Response.json(manifest)
  if (String(url).endsWith('.gain.runtime.json')) return Response.json(profile)
  return new Response(String(url), { headers: { 'content-type': 'audio/mp4' } })
}

try {
  const { createChunkScheduler } = await server.ssrLoadModule('/src/modules/audio-engine/resources/chunk-scheduler.ts')
  const { currentExcerpt } = await server.ssrLoadModule('/src/modules/audio-engine/resources/excerpt.ts')
  const { createListeningEngine } = await server.ssrLoadModule('/src/modules/audio-engine/listening-engine.ts')
  const { intensityAt, sharedIntensityAt } = await server.ssrLoadModule('/src/modules/audio-engine/activity/activity-profile.ts')
  globalThis.fetch = mockFetch

  // Granted slots used to escape finally when a newer plan won this race.
  const scheduler = createChunkScheduler()
  scheduler.attach(new Context(), new Node())
  await scheduler.loadManifest(currentExcerpt)
  for (let i = 0; i < 8; i++) {
    const obsolete = scheduler.prepare(['cello'], (i % 5) * 15, 'paused')
    const cancellation = scheduler.prepare([], (i % 5) * 15, 'paused')
    await deadline(Promise.all([obsolete, cancellation]))
  }
  await deadline(scheduler.prepare(['cello'], 75, 'paused'))
  assert.equal(scheduler.diagnostics().bufferCount, 1, 'cancelled grants do not exhaust fetch slots')
  scheduler.dispose()

  // An obsolete decode cannot overwrite a new scheduler generation's data.
  const reused = createChunkScheduler(), oldContext = new Context()
  let finishDecode
  oldContext.decodeAudioData = () => new Promise(resolve => { finishDecode = resolve })
  reused.attach(oldContext, new Node()); await reused.loadManifest(currentExcerpt)
  const oldLoad = reused.prepare(['cello'], 0, 'paused'); await flush()
  assert.ok(finishDecode)
  reused.dispose()
  const newContext = new Context()
  reused.attach(newContext, new Node()); await reused.loadManifest(currentExcerpt)
  await deadline(reused.prepare(['cello'], 0, 'paused'))
  finishDecode({ url: 'stale', length: 1, numberOfChannels: 1 }); await oldLoad
  reused.scheduleWindow(['cello'], 0, 0, true)
  assert.notEqual(newContext.sources[0].buffer.url, 'stale')
  newContext.currentTime = 1
  reused.scheduleWindow(['cello'], 0, 0, true)
  assert.equal(reused.diagnostics().lateSchedules, 0, 'polling existing sources does not report a late start')
  assert.equal(reused.diagnostics().bufferCount, 1)
  reused.dispose()

  const timers = new Map(); let timerId = 0
  globalThis.setInterval = callback => { const id = ++timerId; timers.set(id, callback); return id }
  globalThis.clearInterval = id => timers.delete(id)
  globalThis.requestAnimationFrame = () => { throw Error('Audio must not depend on animation frames') }
  globalThis.AudioContext = Context
  const engine = createListeningEngine()
  const wake = async () => { for (const callback of [...timers.values()]) callback(); await flush() }
  await engine.load()
  const context = contexts.at(-1)
  assert.ok(requests.some(url => url.endsWith(currentExcerpt.gainActivityUrl)))
  assert.ok(!requests.some(url => url.endsWith('/beethoven-7th-2nd.json')), 'startup does not fetch detailed analysis')
  assert.equal(timers.size, 0, 'paused audio does not poll')
  engine.play(); await flush()
  assert.equal(timers.size, 1)
  for (const time of [1, 14, 16, 29, 31]) { context.currentTime = time; await wake() }
  await wake() // Noncritical lookahead may finish between timer wakeups.
  assert.ok(context.sources.some(source => source.buffer.url.endsWith('/full_orchestra/003.m4a')), 'timer advances beyond two chunk boundaries without any rAF: ' + JSON.stringify({ sources: context.sources.map(source => source.buffer?.url), diagnostics: engine.diagnostics(), requests }))
  engine.applySelection({ selectedInstrumentIds: ['cello'], effectiveListeningMode: 'highlight' }); await flush()
  assert.deepEqual([...engine.diagnostics().stems], ['cello'])
  assert.equal(timers.size, 1, 'selection cannot create a second ticker')
  engine.seek(45); await flush()
  assert.ok(Math.abs(engine.position() - 44.92) < .001, 'seek retains the shared scheduling lead')
  engine.pause(); await flush()
  assert.equal(timers.size, 0)
  assert.ok(context.sources.every(source => source.stopped))
  engine.play(); await flush()
  assert.equal(timers.size, 1)
  context.currentTime = 150; await wake()
  assert.equal(timers.size, 0, 'end of excerpt releases the timer')
  assert.equal(engine.transportSnapshot().status, 'paused')
  engine.dispose()
  assert.equal(timers.size, 0)
  assert.equal(context.closed, true)

  const { audioSelection } = await server.ssrLoadModule('/src/modules/audio-engine/mixing/audio-selection.ts')
  const { stemInstrumentCoverage } = await server.ssrLoadModule('/src/modules/audio-engine/mixing/playback-plan.ts')
  const coverage = stemInstrumentCoverage(currentExcerpt)
  assert.ok(coverage.get('full_orchestra').has('horn'))
  assert.ok(!coverage.get('full_orchestra').has('harp'))
  assert.deepEqual([...coverage.get('strings')], ['violin', 'viola', 'cello', 'doubleBass'])
  assert.deepEqual([...coverage.get('contrabass')], ['doubleBass'])
  assert.deepEqual([...coverage.get('timpani')], ['timpani'], 'shared Percussion and Timpani source has one contribution')
  const { createGainEnvelope } = await server.ssrLoadModule('/src/modules/audio-engine/mixing/gain-envelope.ts')
  const envelope = createGainEnvelope(1)
  const envelopeClock = { currentTime: 0, outputLatency: .1 }
  const testParam = parameter()
  envelope.automate(testParam, envelopeClock, 0, .08, .6)
  envelopeClock.currentTime = .3
  envelope.automate(testParam, envelopeClock, 1, .38, .6)
  assert.ok(Math.abs(envelope.at(.2) - .8) < .001, 'retargeting retains the still-audible part of the old ramp')
  assert.ok(Math.abs(envelope.at(.38) - .5) < .001)
  assert.ok(Math.abs(envelope.at(.68) - .75) < .001)
  const ensembleStems = ['full_orchestra', 'strings', 'woodwinds', 'brass', 'timpani', 'violin', 'viola', 'cello',
    'contrabass', 'horn', 'trumpet', 'flute', 'oboe', 'clarinet', 'bassoon']
  let releaseHorn
  let cancelledOboe = false
  let slowOboe = false
  let missingBassoon = false
  globalThis.fetch = async (url, options) => {
    const path = String(url)
    if (path.endsWith('manifest.json')) return Response.json({ ...manifest, stems: ensembleStems })
    if (path.endsWith('/horn/000.m4a')) {
      return new Promise((resolve, reject) => {
        releaseHorn = async () => resolve(await mockFetch(url))
        options.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true })
      })
    }
    if (missingBassoon && path.includes('/bassoon/')) return new Response('Unavailable', { status: 404 })
    if (slowOboe && path.includes('/oboe/')) {
      return new Promise((_, reject) => options.signal.addEventListener('abort', () => {
        cancelledOboe = true
        reject(new DOMException('Aborted', 'AbortError'))
      }, { once: true }))
    }
    return mockFetch(url)
  }
  const mixed = createListeningEngine()
  const selectEnsemble = (...ids) => mixed.applySelection({ selectedInstrumentIds: ids, effectiveListeningMode: 'ensemble' })
  await mixed.load()
  const mixedContext = contexts.at(-1)
  mixedContext.outputLatency = .1
  const audible = (id, lead = 0) => mixed.activity.read(lead).audibleWeights.get(id) ?? 0
  const near = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < .001, `${message}: ${actual} vs ${expected}`)
  selectEnsemble('cello'); await flush()
  assert.equal(mixed.transportSnapshot().hasStarted, false)
  assert.equal(mixed.transportSnapshot().status, 'paused')
  assert.equal(mixedContext.sources.length, 0)
  assert.equal(audible('cello'), 0)
  mixed.applySelection({ selectedInstrumentIds: [], effectiveListeningMode: 'normal' })
  await flush()
  const sourcesFor = id => mixedContext.sources.filter(source => source.buffer.url.includes('/' + id + '/'))
  mixed.play(); await flush()
  mixedContext.currentTime = 3; await wake()
  assert.equal(audible('horn'), 1, 'The scheduled orchestra bed represents Horn without a Horn source')
  const baseline = mixed.diagnostics()
  const sessionCount = contexts.length
  const epoch = mixed.transportSnapshot().epoch
  const originalBed = sourcesFor('full_orchestra')[0]
  selectEnsemble('cello'); await flush()
  const originalCello = sourcesFor('cello')[0]
  assert.ok(originalCello)
  mixedContext.currentTime = 3.17
  assert.equal(audible('horn'), 1, 'Use the bed until the handoff reaches the output')
  near(audible('horn', .02), 1 - .01 / .6, 'Apply visual lead once on the same clock')
  mixedContext.currentTime = 3.8; await wake()
  assert.equal(audible('cello'), 1)
  assert.equal(audible('horn'), 0)
  selectEnsemble('cello', 'horn'); await flush()
  assert.ok(releaseHorn)
  assert.equal(mixed.diagnostics().preparing, true)
  assert.equal(sourcesFor('horn').length, 0)
  assert.equal(audible('horn'), 0)
  assert.equal(audible('cello'), 1, 'Cold incoming selection leaves the previous contribution intact')
  mixedContext.currentTime = 14; await wake()
  mixedContext.currentTime = 16.4; await wake()
  assert.ok(sourcesFor('full_orchestra').some(source => source.buffer.url.endsWith('/001.m4a')))
  assert.ok(sourcesFor('cello').some(source => source.buffer.url.endsWith('/001.m4a')))
  assert.equal(originalCello.stopped, false)
  assert.equal(originalBed.stopped, false)
  await wake()
  assert.equal(mixed.diagnostics().preparing, false, 'a stale cold chunk does not gate the new window')
  await releaseHorn(); await flush()
  assert.equal(audible('horn'), 0, 'A committed source remains silent until its output start')
  mixedContext.currentTime = 16.88; await wake()
  near(audible('horn'), .5, 'Incoming ramp observed halfway through')
  assert.equal(audible('cello'), 1, 'Compatible source remains fully audible')
  const newHorn = sourcesFor('horn')[0]
  assert.ok(newHorn.buffer.url.endsWith('/001.m4a'))
  assert.ok(Math.abs(newHorn.starts[0] - 16.48) < .001)
  assert.ok(Math.abs(newHorn.starts[1] - 1.4) < .001, JSON.stringify(newHorn.starts))
  assert.equal(mixed.diagnostics().backgroundGain, 0)
  assert.equal(mixed.diagnostics().soloGain, 1)
  assert.equal(contexts.length, sessionCount)
  assert.equal(mixed.transportSnapshot().epoch, epoch)

  slowOboe = true
  selectEnsemble('cello', 'horn', 'oboe'); await flush()
  assert.equal(mixed.diagnostics().preparing, true)
  selectEnsemble('cello'); await wake()
  assert.equal(cancelledOboe, true)
  slowOboe = false
  assert.equal(sourcesFor('oboe').length, 0)
  assert.equal(audible('oboe'), 0, 'Cancelled source never gains an audible contribution')
  assert.equal(newHorn.stopped, false, 'departing stem survives its fade')
  mixedContext.currentTime += .7; await wake()
  assert.equal(newHorn.stopped, true)
  assert.equal(newHorn.disconnected, true)
  assert.ok(audible('horn') > 0, 'The stopped node can still have an output-latency tail')
  mixedContext.currentTime += .1; await wake()
  assert.equal(audible('horn'), 0)
  assert.ok(sourcesFor('cello').some(source => !source.stopped))
  const small = mixed.diagnostics()
  missingBassoon = true
  const reportFailure = console.error
  try {
    console.error = error => {
      if (!String(error).includes('/bassoon/')) reportFailure(error)
    }
    selectEnsemble('bassoon'); await flush()
    assert.match(mixed.diagnostics().lastFailure, /bassoon/)
    assert.equal(mixed.transportSnapshot().status, 'playing')
    assert.equal(mixed.diagnostics().backgroundGain, 0)
    assert.ok(sourcesFor('cello').some(source => !source.stopped))
    assert.equal(sourcesFor('bassoon').length, 0)
    selectEnsemble('cello'); await flush()
  } finally { console.error = reportFailure }

  mixed.pause(); await flush()
  const pausedPosition = mixed.position()
  selectEnsemble('violin', 'viola', 'cello', 'flute', 'oboe', 'clarinet', 'horn', 'timpani')
  await flush()
  assert.equal(mixed.position(), pausedPosition)
  assert.equal(mixed.transportSnapshot().status, 'paused')
  assert.ok(mixedContext.sources.every(source => source.stopped))
  mixed.play(); await flush()
  assert.equal(mixed.diagnostics().stemCount, 8)
  const scheduledNow = mixedContext.sources.filter(source => !source.stopped && source.starts[0] < mixedContext.currentTime + 1)
  assert.equal(scheduledNow.length, 9, 'eight selected stems plus the muted bed')
  assert.ok(scheduledNow.every(source => source.starts[0] === scheduledNow[0].starts[0]))
  assert.equal(mixed.diagnostics().backgroundGain, 0)
  assert.equal(mixed.diagnostics().soloGain, 1)
  assert.equal(mixed.transportSnapshot().epoch, epoch)
  assert.equal(audible('cello'), 0, 'Resume remains visually at rest until its scheduled start')
  mixedContext.currentTime += .2; await wake()
  assert.equal(audible('cello'), 1)
  assert.equal(audible('bassoon'), 0)
  const large = mixed.diagnostics()
  mixed.seek(45); await flush()
  assert.equal(mixed.transportSnapshot().epoch, epoch + 1)
  assert.equal(contexts.length, sessionCount)
  assert.equal(audible('cello'), 0, 'Seek clears the previous source timeline')
  mixedContext.currentTime += .3; await wake()
  selectEnsemble('violin', 'viola', 'cello', 'doubleBass'); await flush()
  mixedContext.currentTime += .8; await wake()
  assert.equal(audible('doubleBass'), 1, 'An exact Strings premix contributes Contrabass')
  selectEnsemble('cello'); await flush()
  mixedContext.currentTime += .48; await wake()
  near(audible('violin'), .5, 'Outgoing family contribution follows the scheduled fade')
  near(audible('cello'), 1, 'Complementary premix and individual sources preserve their shared part')
  mixedContext.currentTime += .4; await wake()
  assert.equal(audible('violin'), 0)
  mixed.applySelection(audioSelection({ level: 'instrument', familyId: 'strings', instrumentId: 'cello' }))
  await flush()
  mixedContext.currentTime += .8; await wake()
  near(audible('horn'), 10 ** (-24 / 20), 'An unselected instrument still has the navigation bed contribution')
  assert.equal(audible('cello'), 1, 'The selected instrument cannot exceed unity with overlapping bed coverage')
  mixedContext.currentTime += 90; await wake()
  assert.equal(audible('cello'), 0, 'End of playback clears the illumination signal')
  mixed.dispose()
  assert.ok(mixedContext.sources.every(source => source.stopped))
  const resourceSummary = ({ scheduledSourceCount, bufferCount, pcmBytes, lateSchedules }) =>
    ({ scheduledSourceCount, bufferCount, pcmBytes, lateSchedules })
  console.log('Synthetic ensemble scheduling and resource snapshots:', JSON.stringify({
    baseline: resourceSummary(baseline), small: resourceSummary(small), large: resourceSummary(large),
  }))
  globalThis.fetch = mockFetch

  let finishProfile
  globalThis.fetch = async url => String(url).endsWith('.gain.runtime.json')
    ? new Promise(resolve => { finishProfile = resolve }) : mockFetch(url)
  const cancelled = createListeningEngine()
  const pendingLoad = cancelled.load(); await flush()
  const loadingContext = contexts.at(-1)
  cancelled.dispose()
  finishProfile(Response.json(profile)); await pendingLoad
  assert.equal(cancelled.activityProfile(), null, 'late initial load cannot revive a disposed engine')
  assert.equal(loadingContext.closed, true)
  assert.equal(timers.size, 0)
  globalThis.fetch = mockFetch

  // Independent sessions, shell policy and the borrowed activity frame.
  const secondProfile = { ...profile, gates: { cello: [30.5, 39] },
    onsets: { cello: [{ time: 30.5, strength: 0.75 }] } }
  let resolveVisual
  globalThis.fetch = async (url, options) => String(url).endsWith(currentExcerpt.visualActivityUrl)
    ? new Promise(resolve => { resolveVisual = { resolve, signal: options.signal } }) : mockFetch(url)
  const left = createListeningEngine(), right = createListeningEngine()
  const lease = left.load()
  assert.equal(lease, left.load(), 'simultaneous load calls share the in-flight work')
  await lease
  const leftContext = contexts.at(-1)
  await right.load()
  const rightContext = contexts.at(-1)
  assert.notEqual(leftContext, rightContext)
  assert.equal(left.loadSnapshot().status, 'ready')
  const isolated = createListeningEngine()
  assert.equal(isolated.loadSnapshot().status, 'loading')
  assert.equal(isolated.loadSnapshot().loaded, 0)
  isolated.dispose()

  let notifications = 0
  let wakes = 0
  const unsubscribe = left.subscribeTransport(() => { notifications++ })
  left.activity.subscribe(() => { wakes++ })
  const borrowed = left.activity.read()
  assert.equal(borrowed.profileStatus, 'fallback')
  const visual = left.activity.load()
  await flush()
  assert.equal(left.activity.read(), borrowed)
  assert.equal(borrowed.profile, left.activityProfile(), 'fallback stays readable while revised data loads')
  resolveVisual.resolve(Response.json(secondProfile))
  await visual
  assert.equal(left.activity.read().profileStatus, 'revised')
  assert.equal(right.activity.read().profileStatus, 'fallback')
  left.seek(30.49)
  assert.equal(left.transportSnapshot().epoch, 1)
  assert.equal(right.transportSnapshot().epoch, 0)
  assert.equal(right.position(), 0)
  assert.ok(notifications > 0)

  let resume
  leftContext.resume = () => new Promise(resolve => { resume = resolve })
  leftContext.outputLatency = 0
  leftContext.baseLatency = 0.1
  left.play()
  assert.equal(left.activity.read().status, 'playing')
  assert.equal(left.transportSnapshot().hasScheduledPlayback, false, 'A pending Play must not complete the introduction')
  assert.equal(left.activity.read().audibleStarted, false)
  assert.equal(left.activity.read().position, 30.49, 'pending decode or resume holds the requested position')
  assert.equal(right.transportSnapshot().status, 'paused')
  resume(); await flush()
  assert.equal(left.transportSnapshot().hasScheduledPlayback, true, 'A scheduled bed completes the introduction')
  leftContext.resume = () => Promise.resolve()
  leftContext.currentTime = 0.18
  assert.ok(Math.abs(left.position() - 30.59) < .001)
  assert.ok(Math.abs(left.activity.read().position - 30.49) < .001, 'base latency is used when output latency is zero')
  assert.equal(left.activity.read().audibleStarted, true)
  const sample = { active: false, intensity: 0, onset: null }
  assert.equal(left.activity.sample('cello', sample), sample)
  assert.equal(sample.active, false)
  assert.equal(sample.onset, null)
  const { sampleBrightnessActivity } = await server.ssrLoadModule('/src/modules/orchestra-map/activity-visualization/brightness-response.ts')
  const { liquidOrbConfig } = await server.ssrLoadModule('/src/modules/orchestra-map/activity-visualization/config.ts')
  assert.equal(sampleBrightnessActivity(borrowed.profile, 'cello', borrowed.position, true,
    liquidOrbConfig.brightnessResponse).attack, 0.75, 'map lookahead reaches the onset once')
  leftContext.currentTime += 0.025
  left.activity.sample('cello', sample)
  assert.equal(sample.active, true)
  assert.deepEqual(sample.onset, { time: 30.5, strength: 0.75 })
  leftContext.outputLatency = 0.08
  assert.ok(Math.abs(left.position() - left.activity.read().position - 0.08) < .001, 'output latency takes precedence')

  const { connectListeningEngine } = await server.ssrLoadModule('/src/app/listening-policy/listening-policy.ts')
  const { mapSelection } = await server.ssrLoadModule('/src/modules/orchestra-map/navigation/selection.ts')
  const { useListeningLockStore } = await server.ssrLoadModule('/src/app/listening-policy/listening-lock-store.ts')
  const disconnect = connectListeningEngine(left)
  const bed = leftContext.sources.find(source => source.buffer.url.includes('/full_orchestra/'))
  assert.ok(bed)
  const orchestraGain = leftContext.gains[1].gain
  for (const instrumentId of ['harp', 'piano']) {
    mapSelection.navigate({ level: 'instrument', familyId: 'other', instrumentId })
    await flush()
    assert.deepEqual([...left.diagnostics().stems], [])
    assert.ok(orchestraGain.ramp.value < 1, `${instrumentId} ducks the orchestra bed`)
    mapSelection.navigate({ level: 'orchestra' })
    await flush()
    assert.deepEqual(orchestraGain.ramp, { value: 1, endTime: leftContext.currentTime + 0.6 },
      `returning from ${instrumentId} fades the orchestra bed back to full gain`)
    assert.equal(bed.stopped, false)
  }
  mapSelection.navigate({ level: 'family', familyId: 'strings' })
  await flush()
  assert.deepEqual([...left.diagnostics().stems], ['strings'])
  mapSelection.navigate({ level: 'instrument', familyId: 'strings', instrumentId: 'cello' })
  await flush()
  assert.deepEqual([...left.diagnostics().stems], ['cello'])
  assert.deepEqual([...right.diagnostics().stems], [], 'another session never observes shell policy')
  useListeningLockStore.getState().setLockFullOrchestra(true)
  await flush()
  assert.deepEqual([...left.diagnostics().stems], [])
  assert.equal(bed.stopped, false, 'focus and lock swaps do not stop the original bed')
  useListeningLockStore.getState().setLockFullOrchestra(false)
  await flush()
  mapSelection.navigate({ level: 'instrument', familyId: 'brass', instrumentId: 'trombone' })
  await flush()
  assert.equal(left.diagnostics().focusMode, 'instrument')
  assert.deepEqual([...left.diagnostics().stems], [], 'missing stem is a focused rest')
  disconnect()
  mapSelection.navigate({ level: 'orchestra' })
  assert.equal(left.diagnostics().focusMode, 'instrument')
  assert.equal(left.transportSnapshot().status, 'playing', 'policy disconnect does not dispose the session')

  const stoppedPosition = left.position()
  left.pause()
  assert.equal(left.position(), stoppedPosition)
  assert.equal(left.activity.sample('cello', sample).intensity, 0)
  unsubscribe()
  const lastNotifications = notifications
  left.seek(10)
  assert.equal(notifications, lastNotifications)
  const beforeDispose = wakes
  left.dispose()
  assert.ok(beforeDispose >= 6, 'play, schedule, pause, seek and profile changes wake the consumer')
  assert.equal(leftContext.closed, true)
  assert.equal(rightContext.closed, false)
  assert.equal(right.loadSnapshot().status, 'ready')
  right.dispose()

  const wrongExcerpt = createListeningEngine()
  await wrongExcerpt.load()
  const wrongVisual = wrongExcerpt.activity.load()
  await flush()
  resolveVisual.resolve(Response.json({ ...secondProfile, excerptId: 'different' }))
  await wrongVisual
  assert.equal(wrongExcerpt.activity.read().profileStatus, 'fallback')
  wrongExcerpt.dispose()
  const abortedVisual = createListeningEngine()
  const abandoned = abortedVisual.activity.load()
  await flush()
  abortedVisual.dispose()
  assert.equal(resolveVisual.signal.aborted, true)
  resolveVisual.resolve(Response.json(secondProfile))
  await abandoned
  assert.equal(abortedVisual.activity.read().profileStatus, 'idle')
  globalThis.fetch = mockFetch

  const retry = createListeningEngine()
  await retry.load()
  const retryContext = contexts.at(-1)
  let rejectResume
  retryContext.resume = () => new Promise((_, reject) => { rejectResume = reject })
  retry.play()
  const originalError = console.error
  try {
    console.error = error => {
      if (error?.message !== 'Test suspended context') originalError(error)
    }
    rejectResume(Error('Test suspended context'))
    await flush()
  } finally { console.error = originalError }
  assert.equal(retry.transportSnapshot().status, 'paused')
  assert.equal(retry.diagnostics().lastFailure, 'Test suspended context')
  retryContext.resume = () => Promise.resolve()
  retry.play()
  await flush()
  assert.equal(retry.transportSnapshot().status, 'playing')
  assert.equal(retry.diagnostics().lastFailure, undefined)
  retry.dispose()
  await retry.load()
  assert.notEqual(contexts.at(-1), retryContext, 'load after teardown starts a new context')
  retry.dispose()
  assert.equal(timers.size, 0)
  console.log('Passed isolated engine sessions, scoped policy and subscriptions, bed continuity, retry, and audible activity synchronization.')

  // Lossless gain compaction preserves both scales even near silence.
  const gain = compactGainActivity(profile)
  for (let time = 0; time < 90; time += .037) {
    assert.equal(intensityAt(gain, 'cello', time), intensityAt(profile, 'cello', time))
    assert.equal(sharedIntensityAt(gain, 'cello', time), sharedIntensityAt(profile, 'cello', time))
  }
  const source = await readFile('public/' + currentExcerpt.activityUrl)
  const generated = JSON.parse(await readFile('public/' + currentExcerpt.gainActivityUrl))
  const compressed = await readFile('public/' + currentExcerpt.gainActivityUrl + '.br')
  assert.deepEqual(JSON.parse(brotliDecompressSync(compressed)), generated)
  assert.equal(generated.runtime.sourceSha256, createHash('sha256').update(source).digest('hex'))
  const analysis = JSON.parse(source)
  for (const key of ['instruments', 'instrumentsShared', 'orchestra', 'gates', 'chunks', 'sampleInterval']) assert.deepEqual(generated[key], analysis[key], key + ' matches analysis exactly')
  console.log('Passed cancellation-slot reuse, stale decode isolation, render-independent chunk scheduling, seek/pause/end cleanup, and lossless compressed gain-profile parity.')
} finally {
  for (const [key, value] of Object.entries(originals)) {
    if (value === undefined) delete globalThis[key]
    else globalThis[key] = value
  }
  await server.close()
}
