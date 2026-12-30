import { startupMark } from '../../shared/utilities/startup-observation'
import { createListeningLoadStore, type ListeningLoadState } from './playback/load-state'
import { createPlaybackStore, type PlaybackState } from './playback/playback-state'
import { defaultListeningLoadStore, defaultPlaybackStore } from './playback/default-session-state'
import { instrumentCatalog, type OrchestraInstrument } from '../../domain/orchestra'
import {
  audioSelection, backgroundGainFor, ensembleIntensity,
  focusBoostGain, focusDepth, orchestraAverageIntensity, selectedFocusIntensity, soloIntensityGain,
  type AudioSelection, type FocusDepth,
} from './mixing/audio-selection'
import { clampPlaybackPosition, pulseLevels } from './playback/playback'
import { currentExcerpt, fullOrchestraStemId } from './resources/excerpt'
import { createActivityReader, fetchExcerptActivity, sampleActivityAt, type ActivitySample } from './activity/activity-reader'
import {
  intensityAt, orchestraIntensityAt, sharedIntensityAt, type ActivityProfile,
} from './activity/activity-profile'
import { createGainEnvelope } from './mixing/gain-envelope'
import { createChunkScheduler, nextChunkGatesPlayback } from './resources/chunk-scheduler'
import { chunkIndexAt, chunkOffsetAt, originFromStart } from './resources/transport'
import { instrumentStemId, playbackPlan, stemInstrumentCoverage, type PlaybackPlan } from './mixing/playback-plan'
import {
  arrivingStemIds, BACKGROUND_FADE_SECONDS, departingStemIds, HANDOFF_SECONDS,
  rampValue, restingRamp, START_LEAD, transitionKind, type GainRamp,
} from './mixing/playback-transition'

export type ListeningDiagnostics = {
  focusMode: FocusDepth
  preparing: boolean
  focusReady: boolean
  transition: string
  transportTime: number
  outputLatency: number
  selectedIntensity: number
  orchestraAverage: number
  backgroundGain: number
  soloGain: number
  chunkIndex: number
  chunkOffset: number
  stemCount: number
  stems: readonly string[]
  loadedChunks: number[]
  scheduledChunks: number[]
  bufferCount: number
  scheduledSourceCount: number
  pcmBytes: number
  lastFetchMs: number
  lastDecodeMs: number
  lateSchedules: number
  lastFailure?: string
}

function createContext() {
  const Ctor = globalThis.AudioContext
  return typeof Ctor === 'function' ? new Ctor() : null
}

// Audio keeps its current+next chunk window ahead of the AudioContext clock,
// independently of rendering. Even a background-tab timer clamped to 1 s
// has ample runway within the 15 s chunks; an OS-frozen page cannot refill.
const PLAYBACK_TICK_MS = 25

export function createListeningEngine() {
  return createEngine(createPlaybackStore(), createListeningLoadStore())
}

function createEngine(playback: ReturnType<typeof createPlaybackStore>, loadState: ReturnType<typeof createListeningLoadStore>) {
  const scheduler = createChunkScheduler()
  const activity = createActivityReader(currentExcerpt)
  const subscriptions = new Set<() => void>()
  const retiring = new Map<string, number>()
  let stopTransport: (() => void) | undefined
  let commandId = 0
  let context: AudioContext | null = null
  let master: GainNode | null = null
  let orchestraGain: GainNode | null = null
  // Separate node so the continuous, fast-tracking ensemble-intensity boost
  // (applyContinuousGains, every tick) never fights the slow, scope-change
  // fade on orchestraGain itself (fadeTo, BACKGROUND_FADE_SECONDS) — a
  // second setTargetAtTime on the SAME param mid-ramp would cut the ramp
  // short (Web Audio automation events supersede what came before them on
  // that param), silently turning the 0.6s fade back into a near-instant one.
  let orchestraBoost: GainNode | null = null
  // Keep focus scope and makeup gain on separate AudioParams for the same
  // reason: the gain tracker must not cancel a zoom crossfade.
  let focusScope: GainNode | null = null
  let focusBoost: GainNode | null = null
  // The full mix is a chunked stem like the focus stems, so every layer and
  // the visuals share one AudioContext clock.
  const bedStemId = fullOrchestraStemId(currentExcerpt)
  const bedStems = [bedStemId]
  const sourceCoverage = stemInstrumentCoverage(currentExcerpt)
  const audibleWeights = new Map<OrchestraInstrument, number>()
  for (const instruments of sourceCoverage.values()) {
    for (const id of instruments) audibleWeights.set(id, 0)
  }
  const bedEnvelope = createGainEnvelope(1)
  const focusEnvelope = createGainEnvelope(0)
  let origin = 0
  let scheduledStart = 0
  let timer: ReturnType<typeof setInterval> | null = null
  let schedulingWindow: string | null = null
  let loadGeneration = 0
  let loadController: AbortController | null = null
  let loading: Promise<void> | null = null
  let lastEpoch = -1
  let lastPublish = 0
  let running = false
  let attached = false
  let previewSelection: AudioSelection | null = null
  let selection = audioSelection({ level: 'orchestra' })
  let mix: AudioSelection = selection
  let desired = playbackPlan(mix, currentExcerpt)
  let activeFocus: readonly string[] = []
  let activeMix = selection
  let focusReady = false
  // How far the scope has moved from orchestra (0) to focus (1), following
  // the same 0.6 s ramp as orchestraGain/focusScope.
  let focusRamp: GainRamp = restingRamp(0)
  let activityProfile: ActivityProfile | null = null
  let preparing = false
  let lastFailure: string | undefined
  let lastBackground = 1
  let lastFocusGain = 0
  let lastSelectedIntensity = 0
  let lastOrchestraAverage = 0

  const nextCommand = () => {
    commandId += 1
    return commandId
  }

  const isCurrent = (token: number) => token === commandId
  const clockNow = () => context?.currentTime ?? 0

  // currentTime is when audio is handed to the device, not when it is
  // heard; Bluetooth output can add well over 100 ms. Visuals follow what is
  // heard.
  const outputLatency = () => context ? (context.outputLatency || context.baseLatency || 0) : 0

  const hasRunningClock = ({ status, epoch }: PlaybackState) =>
    running && status === 'playing' && epoch === lastEpoch

  const clockPosition = () => {
    const state = playback.getState()
    return hasRunningClock(state) ? clampPlaybackPosition(origin + clockNow(), state.duration) : state.position
  }

  const audiblePositionAt = (state: PlaybackState, time: number, latency: number) => hasRunningClock(state)
    ? Math.max(0, clampPlaybackPosition(origin + time, state.duration) - latency)
    : state.position

  const activityPosition = () => audiblePositionAt(playback.getState(), clockNow(), outputLatency())

  const publish = (force = false) => {
    const time = performance.now()
    if (!force && time - lastPublish < 80) return
    lastPublish = time
    playback.getState().setClock(clockPosition())
  }

  const mixLevelsAt = (time: number) => {
    if (!activityProfile) {
      lastSelectedIntensity = 0
      lastOrchestraAverage = 0
      return { selectedIntensity: 0, orchestraAverage: 0, ensemble: 0 }
    }
    // Shared/global scale, not the calibrated one below: ensembleIntensity
    // and orchestraAverageIntensity compare ACROSS instruments, which needs
    // one consistent absolute scale — the per-instrument-calibrated series
    // deliberately isn't comparable instrument-to-instrument (see
    // ActivityProfile.instrumentsShared).
    const allIntensities = Object.keys(activityProfile.instrumentsShared).map(id => sharedIntensityAt(activityProfile!, id, time))
    // Calibrated per-instrument scale: this is a single instrument's own
    // dynamics, which per-instrument calibration genuinely improves.
    const selected = selectedFocusIntensity(
      activeMix.selectedInstrumentIds.map(id => intensityAt(activityProfile!, id, time)),
    )
    const orchestraAverage = orchestraAverageIntensity(allIntensities)
    const ensemble = ensembleIntensity(allIntensities)
    lastSelectedIntensity = selected
    lastOrchestraAverage = orchestraAverage
    return { selectedIntensity: selected, orchestraAverage, ensemble }
  }

  // The scope-level target only — how much of the full mix should be
  // audible for the current navigation depth. Deliberately NOT multiplied
  // by the ensemble-intensity boost here; that's applied on a separate node
  // (orchestraBoost) by applyContinuousGains so the two can be re-targeted
  // independently without one's automation cutting the other's short (see
  // orchestraBoost's declaration).
  const targetBackground = () => backgroundGainFor(activeMix, undefined, focusReady)

  // Refreshes both the highlighted stem's boost (focusBoost) and the
  // full-orchestra layer's boost (orchestraBoost) on the audio timer,
  // from a single mix-level snapshot — replaces what used to be two
  // separate functions that each independently called mixLevelsAt with the
  // same clock position. The ensemble-relative boost that used
  // orchestraAverageIntensity stays disabled (see audio-selection.ts): that
  // average is recomputed from ALL instruments each tick, and any
  // instrument elsewhere crossing in/out of "sounding" jumps it
  // discontinuously, which is what made the old boost sound erratic.
  // soloIntensityGain/focusBoostGain instead react only to smooth inputs
  // (an instrument's own intensity, or the ensemble's loudest part, or a
  // blend of the two), so there's nothing discontinuous for them to jump
  // against. Only touches orchestraBoost, never orchestraGain itself — see
  // orchestraBoost's declaration for why.
  const applyContinuousGains = () => {
    if (!context) return
    const levels = mixLevelsAt(clockPosition())
    if (orchestraBoost) {
      // Only compensate for a quiet overall passage when the full mix is
      // the sole layer (orchestra scope, no highlight) — while a family or
      // instrument is focused, targetBackground() is a deliberate quiet
      // duck (see audio-selection.ts), and this boost can reach ~16x during
      // a soft passage; left unconditional, it multiplies straight through
      // that duck and un-mutes the whole orchestra (every other instrument,
      // not just the focused one) right when the music goes quiet.
      // The boost hands over along the scope fade rather than snapping: in
      // a soft passage it is typically ~12 dB, and dropping that in ~60 ms
      // ahead of the 0.6 s duck made zooming in stagger.
      const amount = rampValue(focusRamp, context.currentTime)
      const ensembleBoost = soloIntensityGain(levels.ensemble)
      const boost = ensembleBoost + (1 - ensembleBoost) * amount
      lastBackground = targetBackground() * boost
      orchestraBoost.gain.setTargetAtTime(boost, context.currentTime, 0.02)
    }
    if (focusBoost && focusReady) {
      const value = focusMakeup(levels)
      lastFocusGain = value
      // Re-issued every audio tick, this is a second attack/release
      // smoother stacked on top of instrument-activity.ts's own — at 0.05s
      // it was the dominant bottleneck for short notes even after
      // shortening that one, since 3 time constants (~150ms) alone rivals a
      // typical staccato note's duration. 0.02s keeps the ramp
      // declick-smooth (this is still an exponential approach, never a
      // hard step) while tracking the already-smoothed target closely
      // enough to stay audible on short notes.
      focusBoost.gain.setTargetAtTime(value, context.currentTime, 0.02)
    }
  }

  // Keep the relative levels baked into the ensemble's stems and premixes.
  // Navigation retains its authored intensity-based focus makeup.
  const focusMakeup = (levels: ReturnType<typeof mixLevelsAt>) =>
    activeMix.effectiveListeningMode === 'ensemble' ? 1 : focusBoostGain(levels.selectedIntensity, levels.ensemble)

  const applyLayerGains = (when: number, duration = BACKGROUND_FADE_SECONDS) => {
    const background = targetBackground()
    const levels = mixLevelsAt(clockPosition() + START_LEAD)
    lastBackground = background * (focusReady ? 1 : soloIntensityGain(levels.ensemble))
    lastFocusGain = focusReady ? focusMakeup(levels) : 0
    if (context && orchestraGain && focusScope) {
      bedEnvelope.automate(orchestraGain.gain, context, background, when, duration)
      focusEnvelope.automate(focusScope.gain, context, focusReady ? 1 : 0, when, duration)
    }
    if (duration === 0) focusBoost?.gain.setValueAtTime(lastFocusGain || 1, when)
    const start = Math.max(when, clockNow())
    focusRamp = { from: rampValue(focusRamp, start), to: focusReady ? 1 : 0, start, duration }
  }

  const focusCoverage = () => retiring.size || preparing
    ? [...new Set([...activeFocus, ...retiring.keys(), ...(preparing ? desired.stemIds : [])])]
    : activeFocus

  const scheduleAudibleWindow = () => {
    const time = clockPosition()
    scheduler.scheduleWindow(bedStems, origin, time, true)
    scheduler.scheduleWindow(activeFocus, origin, time, true)
    if (retiring.size) scheduler.scheduleWindow([...retiring.keys()], origin, time, true)
  }

  const stopPlaybackSources = () => {
    scheduler.stopSources()
    retiring.clear()
    activeFocus = []
    focusReady = false
  }

  const stopTicking = () => {
    if (timer !== null) clearInterval(timer)
    timer = null
  }
  const startTicking = () => {
    if (timer === null) timer = setInterval(tick, PLAYBACK_TICK_MS)
  }

  const commitFocus = (logical: number) => {
    const now = clockNow()
    const when = now + START_LEAD
    const fade = activeFocus.length || retiring.size ? BACKGROUND_FADE_SECONDS : HANDOFF_SECONDS
    for (const id of departingStemIds(activeFocus, desired.stemIds)) {
      scheduler.setStemGain(id, 0, when, BACKGROUND_FADE_SECONDS)
      retiring.set(id, when + BACKGROUND_FADE_SECONDS)
    }
    for (const id of arrivingStemIds(activeFocus, desired.stemIds)) {
      // A revived stem may still be fading out. Retarget from its held gain.
      if (!retiring.delete(id)) scheduler.setStemGain(id, 0, now, 0)
      scheduler.setStemGain(id, 1, when, fade)
    }
    scheduler.scheduleWindow(desired.stemIds, origin, logical, true)
    focusReady = true
    activeFocus = desired.stemIds
    activeMix = mix
    applyLayerGains(when)
    preparing = false
  }

  const tick = () => {
    const state = playback.getState()
    if (!running || state.status !== 'playing') { stopTicking(); return }
    if (state.epoch !== lastEpoch) {
      void applyTransport()
      return
    }
    publish()
    applyContinuousGains()
    if (clockPosition() >= state.duration) {
      publish(true)
      stopPlaybackSources()
      running = false
      stopTicking()
      return
    }
    for (const [id, until] of retiring) {
      if (clockNow() < until) continue
      scheduler.stopSources([id])
      retiring.delete(id)
    }
    // A cold incoming stem must never gate scheduling of the already
    // decoded bed or active parts. Retry scheduling after resource work too.
    if (preparing || schedulingWindow !== null) scheduleAudibleWindow()
    const time = clockPosition() + START_LEAD
    if (preparing && desired.mode === 'focus' && scheduler.ready(desired.stemIds, time)) {
      // A newer window can be ready while a fetch from the old slot is
      // still pending. Commit here and invalidate its continuation.
      nextCommand()
      commitFocus(time)
    }
    const token = commandId
    const manifest = scheduler.manifest()
    if (!manifest) return
    const window = `${token}:${chunkIndexAt(time, manifest)}:${nextChunkGatesPlayback(time, manifest)}`
    if (schedulingWindow === window) return
    schedulingWindow = window
    void scheduler.prepare(focusCoverage(), time).then(() => {
      if (!isCurrent(token) || playback.getState().status !== 'playing') return
      scheduleAudibleWindow()
      scheduler.prune(focusCoverage(), clockPosition())
    }).catch(error => {
      if (!isCurrent(token)) return
      scheduleAudibleWindow()
      scheduler.prune(focusCoverage(), clockPosition())
      if (preparing) return
      const message = error instanceof Error ? error.message : String(error)
      if (lastFailure !== message) console.error(error)
      lastFailure = message
    }).finally(() => {
      if (schedulingWindow === window) schedulingWindow = null
    })
  }

  const reconcile = async (token: number) => {
    if (!attached || !context || !orchestraGain || !focusScope || !focusBoost) return
    const store = playback.getState()
    if (store.status !== 'playing') {
      if (!isCurrent(token)) return
      const pausedFocus = desired.mode === 'focus'
      if (pausedFocus) preparing = true
      try {
        await scheduler.prepare(pausedFocus ? desired.stemIds : [], store.position, 'paused')
      } catch (error) {
        if (!isCurrent(token)) return
        lastFailure = error instanceof Error ? error.message : String(error)
        console.error(error)
      }
      if (isCurrent(token)) preparing = false
      return
    }
    if (!isCurrent(token)) return
    lastFailure = undefined
    const seeked = store.epoch !== lastEpoch
    const keepClock = running && !seeked
    if (!keepClock) preparing = true

    try {
      await context.resume()
      if (!isCurrent(token) || !context || playback.getState().status !== 'playing') return
      if (!keepClock) {
        running = false
        const start = store.position
        await scheduler.prepare(desired.stemIds, start)
        if (!isCurrent(token) || playback.getState().status !== 'playing') return
        stopPlaybackSources()
        scheduledStart = context.currentTime + START_LEAD
        origin = originFromStart(start, scheduledStart)
        lastEpoch = playback.getState().epoch
        scheduler.scheduleWindow(bedStems, origin, start, true)
        const manifest = scheduler.manifest()
        if (!manifest || !scheduler.hasScheduled(bedStemId, chunkIndexAt(start, manifest))) {
          throw new Error('Unable to schedule the orchestra recording')
        }
        activeMix = mix.effectiveListeningMode === 'ensemble' || mix.isolated
          ? mix : audioSelection({ level: 'orchestra' })
        if (mix.effectiveListeningMode === 'ensemble' && desired.mode === 'focus') {
          activeFocus = desired.stemIds
          focusReady = true
          for (const id of activeFocus) scheduler.setStemGain(id, 1, scheduledStart, 0)
          scheduler.scheduleWindow(activeFocus, origin, start, true)
        }
        applyLayerGains(scheduledStart, 0)
        running = true
        playback.getState().confirmPlayback()
        activity.changed()
        if (!isCurrent(token) || !context) return
      }

      const hadFocus = activeFocus.length > 0
      if (desired.mode === 'focus') {
        preparing = true
        // Cold requests may take longer than a logical chunk. Validate the
        // actual handoff slot after each await, including the boundary gate.
        let logical: number
        do {
          await scheduler.prepare(focusCoverage(), clockPosition() + START_LEAD)
          if (!isCurrent(token) || playback.getState().status !== 'playing') return
          logical = clockPosition() + START_LEAD
          if (logical >= store.duration) {
            preparing = false
            startTicking()
            return
          }
        } while (!scheduler.ready(desired.stemIds, logical))

        commitFocus(logical)
      } else {
        const when = context.currentTime + START_LEAD
        for (const id of activeFocus) {
          scheduler.setStemGain(id, 0, when, BACKGROUND_FADE_SECONDS)
          retiring.set(id, when + BACKGROUND_FADE_SECONDS)
        }
        activeFocus = []
        focusReady = false
        activeMix = mix
        applyLayerGains(context.currentTime + (hadFocus ? START_LEAD : 0))
        preparing = false
      }
    } catch (error) {
      if (!isCurrent(token)) return
      preparing = false
      lastFailure = error instanceof Error ? error.message : String(error)
      console.error(error)
      // Keep the committed mix and clock on a failed live swap. An initial
      // start failure leaves playback paused at the requested position.
      if (!running) {
        stopPlaybackSources()
        playback.getState().pause()
      }
    }

    if (isCurrent(token) && playback.getState().status === 'playing') startTicking()
  }

  const applyTransport = () => {
    const state = playback.getState()
    if (state.status !== 'playing') {
      const token = nextCommand()
      stopTicking()
      if (!running) {
        preparing = false
        const seeked = state.epoch !== lastEpoch
        lastEpoch = state.epoch
        // Warm the chunks at the new position so Play starts promptly.
        if (seeked) void reconcile(token)
        return
      }
      running = false
      playback.getState().setClock(origin + clockNow(), true)
      lastEpoch = state.epoch
      preparing = false
      stopPlaybackSources()
      void reconcile(token)
      return
    }
    const token = nextCommand()
    if (state.epoch !== lastEpoch) {
      stopPlaybackSources()
      running = false
    }
    void reconcile(token)
  }

  // A focused rest still owns the focus bus, even with no active stems.
  const activePlan = (): PlaybackPlan => focusReady
    ? { mode: 'focus', stemIds: activeFocus }
    : { mode: 'orchestra', stemIds: [] }

  const sameMix = (left: AudioSelection, right: AudioSelection, plan: PlaybackPlan) =>
    plan.mode === 'orchestra' || (
      focusDepth(left) === focusDepth(right) && Boolean(left.isolated) === Boolean(right.isolated)
    )

  const applySelection = (next: AudioSelection) => {
    selection = next
    const previousMix = mix
    const previousPlan = desired
    mix = previewSelection ?? selection
    desired = playbackPlan(mix, currentExcerpt, scheduler.manifest()?.stems)
    if (!attached) return
    if (context && orchestraGain && (mix.isolated || previousMix.isolated)) {
      const background = backgroundGainFor(mix, undefined, focusReady)
      bedEnvelope.automate(orchestraGain.gain, context, background, context.currentTime, HANDOFF_SECONDS)
      lastBackground = background
    }
    if (preparing && transitionKind(previousPlan, desired) === 'none' && sameMix(previousMix, mix, desired)) return
    if (!preparing && !lastFailure && transitionKind(activePlan(), desired) === 'none' && sameMix(activeMix, mix, desired)
      && (playback.getState().status === 'playing' || transitionKind(previousPlan, desired) === 'none')) {
      activeMix = mix
      applyContinuousGains()
      return
    }
    void reconcile(nextCommand())
  }

  const loadAssets = async () => {
    const generation = ++loadGeneration
    const controller = new AbortController()
    loadController = controller
    const stale = () => generation !== loadGeneration
    startupMark('startup:audio-start')
    loadState.getState().setProgress(0, 2)
    try {
      context = createContext()
    } catch (error) {
      lastFailure = error instanceof Error ? error.message : String(error)
    }
    const catalogReady = instrumentCatalog.filter(group => instrumentStemId(currentExcerpt, group.instrument))
    const catalogMissing = instrumentCatalog.filter(group => !instrumentStemId(currentExcerpt, group.instrument))
    if (!context) {
      lastFailure ??= 'Web Audio is unavailable'
      loadState.getState().setResult([], instrumentCatalog.map(group => group.instrument))
      playback.getState().pause()
      return
    }
    startupMark('startup:audio-context', { state: context.state })
    master = context.createGain()
    orchestraGain = context.createGain()
    orchestraGain.gain.value = targetBackground()
    bedEnvelope.reset(orchestraGain.gain.value)
    orchestraBoost = context.createGain()
    orchestraBoost.gain.value = 1
    focusScope = context.createGain()
    focusScope.gain.value = 0
    focusEnvelope.reset(0)
    focusBoost = context.createGain()
    focusBoost.gain.value = 1
    orchestraGain.connect(orchestraBoost)
    orchestraBoost.connect(master)
    focusScope.connect(focusBoost)
    focusBoost.connect(master)
    // Nothing else in this graph limits the sum of the always-present
    // full-orchestra layer and the boosted focus layer, so a peak in both at
    // once can clip at the output — audible as distortion, not just a
    // loudness swing. A fast, high-ratio limiter just under 0dBFS catches
    // that without audibly coloring normal, non-overlapping playback. Back
    // in the signal path now that the full-orchestra layer is reconnected —
    // soloIntensityGain can boost the focus layer up to ~16x, so the two
    // layers peaking together is a real risk again.
    const limiter = context.createDynamicsCompressor()
    limiter.threshold.value = -1
    limiter.knee.value = 0
    limiter.ratio.value = 20
    limiter.attack.value = 0.003
    limiter.release.value = 0.25
    master.connect(limiter)
    limiter.connect(context.destination)
    scheduler.attach(context, focusScope, { stemId: bedStemId, output: orchestraGain })
    // Gain runtime retains the original samples and both calibration scales.
    // Route through the configured media origin in both development and production.
    const activityPath = currentExcerpt.gainActivityUrl ?? (import.meta.env.DEV ? currentExcerpt.localActivityUrl : undefined) ?? currentExcerpt.activityUrl
    const profilePromise = fetchExcerptActivity(currentExcerpt, activityPath, controller.signal).catch(() => null)
    const manifestPromise = scheduler.loadManifest(currentExcerpt, controller.signal).catch(error => {
      if (!stale()) console.error(error)
      return null
    })
    const profile = await profilePromise
    if (stale()) return
    activityProfile = profile
    activity.gainProfile(profile)
    if (stale()) return
    scheduler.setChunkMask(activityProfile?.chunks ?? null)
    const manifest = await manifestPromise
    if (stale()) return
    loadState.getState().setProgress(1, 2)
    const duration = manifest?.duration ?? activityProfile?.duration
    if (duration) playback.getState().setDuration(duration)
    let orchestraReady = scheduler.hasBed()
    if (!orchestraReady) {
      lastFailure = `${bedStemId} chunks are unavailable`
      console.error(lastFailure)
    } else {
      // Decode the bed chunk under the playhead now, so the first Play only
      // waits for scheduling, not a fetch.
      await scheduler.prepare([], playback.getState().position, 'paused').catch(error => console.error(error))
      orchestraReady = scheduler.ready([bedStemId], playback.getState().position)
      if (!orchestraReady) lastFailure = 'The initial orchestra chunk could not be decoded'
    }
    if (stale()) return
    const availableIds = new Set(manifest?.stems ?? [])
    const ready = catalogReady.filter(group => !manifest || availableIds.has(instrumentStemId(currentExcerpt, group.instrument)!))
    const missing = [
      ...catalogMissing,
      ...catalogReady.filter(group => !ready.includes(group)),
    ]
    if (!orchestraReady) {
      loadState.getState().setResult([], instrumentCatalog.map(group => group.instrument))
    } else {
      loadState.getState().setResult(
        ready.map(group => group.instrument),
        missing.map(group => group.instrument),
      )
    }
    if (stale()) return
    startupMark(orchestraReady ? 'startup:audio-ready' : 'startup:audio-error', { context: context.state })
    attached = orchestraReady
    if (!attached) {
      playback.getState().pause()
      return
    }
    applySelection(selection)
    applyTransport()
  }

  const ensureTransportSubscription = () => {
    stopTransport ??= playback.subscribe((state, previous) => {
      if (state.status !== previous.status || state.epoch !== previous.epoch) {
        applyTransport()
        activity.changed()
      }
    })
  }
  const load = () => {
    ensureTransportSubscription()
    return loading ??= loadAssets()
  }

  function scopedSubscription(unsubscribe: () => void) {
    const stop = () => {
      if (subscriptions.delete(stop)) unsubscribe()
    }
    subscriptions.add(stop)
    return stop
  }

  const activityFrame = (visualLeadSeconds = 0) => {
    const state = playback.getState()
    const time = clockNow()
    const latency = outputLatency()
    const audibleStarted = hasRunningClock(state) && time >= scheduledStart + latency
    const position = audiblePositionAt(state, time, latency)
    for (const id of audibleWeights.keys()) audibleWeights.set(id, 0)

    const manifest = scheduler.manifest()
    const sampleTime = time - latency + visualLeadSeconds
    const logical = origin + sampleTime
    if (audibleStarted && manifest && logical < state.duration && logical >= 0) {
      const index = chunkIndexAt(logical, manifest)
      const bedWeight = bedEnvelope.at(sampleTime)
      const focusWeight = focusEnvelope.at(sampleTime)
      // Use the scheduled scope and stem ramps, excluding dynamic makeup.
      // Complementary gains add through a premix swap and saturate at unity
      // when a recording is represented in both the bed and a focus stem.
      for (const [stemId, instruments] of sourceCoverage) {
        const scope = stemId === bedStemId ? bedWeight : focusWeight
        if (scope <= 0 || !instruments.size) continue
        const contribution = scope * scheduler.scheduledGainAt(stemId, index, sampleTime)
        if (contribution <= 0) continue
        for (const id of instruments) {
          audibleWeights.set(id, Math.min(1, (audibleWeights.get(id) ?? 0) + contribution))
        }
      }
    }
    return activity.read(position, state.status, state.epoch, audibleStarted, audibleWeights)
  }

  const releaseAudio = () => {
    if (running) playback.getState().setClock(clockPosition(), true)
    playback.getState().pause()
    running = false
    attached = false
    nextCommand()
    stopTicking()
    schedulingWindow = null
    loadGeneration += 1
    loadController?.abort()
    loadController = null
    loading = null
    scheduler.dispose()
    void context?.close()
    context = null
    master = null
    orchestraGain = null
    orchestraBoost = null
    focusScope = null
    focusBoost = null
    activityProfile = null
    desired = playbackPlan(mix, currentExcerpt)
    activeFocus = []
    retiring.clear()
    activeMix = selection
    focusReady = false
    preparing = false
    lastEpoch = -1
    lastPublish = 0
    lastFailure = undefined
    focusRamp = restingRamp(0)
  }

  const retryLoad = () => {
    if (loadState.getState().status !== 'error') return load()
    releaseAudio()
    return load()
  }

  return {
    load,
    retryLoad,
    activity: {
      load: activity.load,
      read: activityFrame,
      sample: (track: string, output: ActivitySample) => sampleActivityAt(activityFrame(), track, output),
      subscribe(listener: () => void) {
        ensureTransportSubscription()
        return scopedSubscription(activity.subscribe(listener))
      },
    },
    applySelection,
    setPreviewSelection(preview: AudioSelection | null) {
      previewSelection = preview
      applySelection(selection)
    },
    play() {
      ensureTransportSubscription()
      if (loadState.getState().status === 'error') return
      if (!attached) void load()
      // The gesture authorizes playback independently of resource readiness.
      if (context?.state === 'suspended') void context.resume().catch(() => { /* Reconcile handles failures. */ })
      playback.getState().play()
    },
    pause: () => { playback.getState().pause() },
    seek: (position: number) => { playback.getState().seek(position) },
    transportSnapshot: (): Readonly<PlaybackState> => playback.getState(),
    subscribeTransport: (listener: () => void) => scopedSubscription(playback.subscribe(listener)),
    loadSnapshot: (): Readonly<ListeningLoadState> => loadState.getState(),
    subscribeLoad: (listener: () => void) => scopedSubscription(loadState.subscribe(listener)),
    position: clockPosition,
    activityPosition,
    pulseLevels(reducedMotion = false) {
      const state = playback.getState()
      return pulseLevels(running ? clockPosition() : state.position, {
        tempoBpm: state.tempoBpm,
        playing: state.status === 'playing',
        reducedMotion,
      })
    },
    activityProfile: () => activityProfile,
    orchestraIntensity() {
      if (!running || playback.getState().status !== 'playing' || !activityProfile) return 0
      return orchestraIntensityAt(activityProfile, activityPosition())
    },
    diagnostics(): ListeningDiagnostics {
      const manifest = scheduler.manifest()
      const time = clockPosition()
      mixLevelsAt(time)
      return {
        focusMode: desired.mode === 'orchestra' ? 'orchestra' : focusDepth(mix),
        preparing,
        focusReady,
        transition: transitionKind(activePlan(), desired),
        transportTime: time,
        outputLatency: outputLatency(),
        selectedIntensity: lastSelectedIntensity,
        orchestraAverage: lastOrchestraAverage,
        backgroundGain: lastBackground,
        soloGain: lastFocusGain,
        chunkIndex: manifest ? chunkIndexAt(time, manifest) : 0,
        chunkOffset: manifest ? chunkOffsetAt(time, manifest) : 0,
        stemCount: desired.stemIds.length,
        stems: desired.stemIds,
        lastFailure,
        ...scheduler.diagnostics(),
      }
    },
    dispose() {
      stopTransport?.()
      stopTransport = undefined
      for (const stop of subscriptions) stop()
      releaseAudio()
      activity.dispose()
      previewSelection = null
      mix = selection
      desired = playbackPlan(mix, currentExcerpt)
      loadState.setState(loadState.getInitialState())
    },
  }
}

export const listeningEngine = createEngine(defaultPlaybackStore, defaultListeningLoadStore)
