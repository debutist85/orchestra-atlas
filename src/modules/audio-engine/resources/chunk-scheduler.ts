import { startupMark } from '../../../shared/utilities/startup-observation'
import type { ExcerptDefinition } from './excerpt'
import { chunkIsAudible, type ActivityChunkMask } from '../activity/activity-profile'
import { speculativeStemIds } from '../mixing/playback-plan'
import { bufferBytes, chunkUrl, fetchChunkManifest } from './assets'
import {
  chunkIndexAt, chunkLogicalDuration, chunkOffsetAt, chunkStartTime,
  contextTimeForLogical, preloadWindow, type ChunkManifest,
} from './transport'
import { audibleContextTime, createGainEnvelope } from '../mixing/gain-envelope'
import { HANDOFF_SECONDS } from '../mixing/playback-transition'

export { HANDOFF_SECONDS, START_LEAD } from '../mixing/playback-transition'

type LoadEntry = { buffer: AudioBuffer; fetchMs: number; decodeMs: number }
type SourceSpan = { start: number; end: number }
type ScheduledSource = SourceSpan & { node: AudioBufferSourceNode }
type LoadSlot = { key: string; priority: number; resolve: (active: boolean) => void }

const MAX_CONCURRENT_LOADS = 4
const MAX_BACKGROUND_PCM_BYTES = 24 * 1024 * 1024
// AAC chunks decode to stereo float PCM at the context rate. 48 kHz is the
// upper bound in practice, so a nominal 15 s chunk at that rate is the unit
// the background budget plans in.
const DECODED_CHUNK_BYTES = 15 * 48_000 * 2 * 4
// The following chunk joins the playback gate only when the playhead is this
// close to it. Farther away, it keeps loading without holding up the fade.
export const NEXT_CHUNK_GATE_SECONDS = 2
// The full-mix bed and speculative stems cover only the current and next chunk.
const lightWindow = (index: number, chunkCount: number) => index + 1 < chunkCount ? [index, index + 1] : [index]

type ChunkPair = { stemId: string; chunk: number }

export function scheduledChunkIsExpired(chunk: number, currentIndex: number) {
  return chunk < currentIndex - 1
}

// Awaited focus chunks stay resident and are not counted. Everything else
// shares the background budget. Speculation is dropped before the rest of
// the focus window, and older buffers go before newer ones within each tier.
export function retainedCacheKeys(
  entries: readonly { key: string; bytes: number }[],
  protectedKeys: ReadonlySet<string>,
  preferredKeys: ReadonlySet<string>,
  budgetBytes: number,
) {
  const retained = new Set<string>()
  const preferred: { key: string; bytes: number }[] = []
  const other: { key: string; bytes: number }[] = []
  for (const entry of entries) {
    if (protectedKeys.has(entry.key)) retained.add(entry.key)
    else if (preferredKeys.has(entry.key)) preferred.push(entry)
    else other.push(entry)
  }
  let bytes = 0
  const evictable = [...other, ...preferred]
  for (const entry of evictable) bytes += entry.bytes
  for (const entry of evictable) {
    if (bytes <= budgetBytes) retained.add(entry.key)
    else bytes -= entry.bytes
  }
  return retained
}

export function backgroundChunkCapacity(lookaheadChunks: number) {
  const capacity = Math.floor(MAX_BACKGROUND_PCM_BYTES / DECODED_CHUNK_BYTES)
  return Math.max(0, capacity - Math.max(0, lookaheadChunks))
}

function budgetedBackgroundPairs(pairs: readonly ChunkPair[], index: number, slots: number) {
  if (slots <= 0) return []
  const current = pairs.filter(pair => pair.chunk === index)
  const later = pairs.filter(pair => pair.chunk !== index)
  return [...current, ...later].slice(0, slots)
}

export type ChunkLoadScope = 'playback' | 'paused'

export function focusGateNext(scope: ChunkLoadScope, time: number, manifest: ChunkManifest) {
  return scope === 'playback' && nextChunkGatesPlayback(time, manifest)
}

export function scopedLoadPlan<Plan extends {
  criticalPairs: ChunkPair[]
  lookaheadPairs: ChunkPair[]
  focusPairs: ChunkPair[]
  backgroundPairs: ChunkPair[]
}>(plan: Plan, scope: ChunkLoadScope): Plan {
  if (scope !== 'paused') return plan
  return {
    ...plan,
    lookaheadPairs: [],
    focusPairs: plan.criticalPairs,
    backgroundPairs: [],
  }
}

export function nextChunkGatesPlayback(time: number, manifest: ChunkManifest) {
  const index = chunkIndexAt(time, manifest)
  if (index + 1 >= manifest.chunkCount) return false
  const remaining = chunkLogicalDuration(index, manifest) - chunkOffsetAt(time, manifest)
  return remaining <= NEXT_CHUNK_GATE_SECONDS
}

export function chunkPreloadPlan(
  stems: readonly string[],
  focusedStems: readonly string[],
  index: number,
  chunkCount: number,
  isAudible: (stemId: string, chunk: number) => boolean = () => true,
  gateNext = false,
  // Always audible while playing, so it is awaited like a focus stem, but
  // over the light window: the bed is never the stem a seek lands in first.
  bedStems: readonly string[] = [],
): { criticalPairs: ChunkPair[]; lookaheadPairs: ChunkPair[]; focusPairs: ChunkPair[]; backgroundPairs: ChunkPair[] } {
  const focusSet = new Set([...focusedStems, ...bedStems])
  const window = preloadWindow(index, chunkCount)
  const audibleWindow = (stemId: string, indices: readonly number[]) =>
    indices.filter(chunk => isAudible(stemId, chunk))
  const focusPairs = [
    ...bedStems.flatMap(stemId => audibleWindow(stemId, lightWindow(index, chunkCount)).map(chunk => ({ stemId, chunk }))),
    ...focusedStems.flatMap(stemId => audibleWindow(stemId, window).map(chunk => ({ stemId, chunk }))),
  ]
  const criticalChunks = new Set([index])
  if (gateNext && index + 1 < chunkCount) criticalChunks.add(index + 1)
  const criticalPairs = focusPairs.filter(pair => criticalChunks.has(pair.chunk))
  const lookaheadPairs = focusPairs.filter(pair => !criticalChunks.has(pair.chunk))
  const backgroundCandidates = stems.filter(stemId => !focusSet.has(stemId)).flatMap(stemId =>
    audibleWindow(stemId, lightWindow(index, chunkCount)).map(chunk => ({ stemId, chunk })))
  const backgroundPairs = budgetedBackgroundPairs(
    backgroundCandidates,
    index,
    backgroundChunkCapacity(lookaheadPairs.length),
  )
  return { criticalPairs, lookaheadPairs, focusPairs, backgroundPairs }
}

export type BedRoute = { stemId: string; output: AudioNode }

export function createChunkScheduler() {
  let context: AudioContext | undefined
  let output: AudioNode | undefined
  let bed: BedRoute | undefined
  let excerpt: ExcerptDefinition | undefined
  let manifest: ChunkManifest | null = null
  const buffers = new Map<string, LoadEntry>()
  const inflight = new Map<string, Promise<LoadEntry | undefined>>()
  const controllers = new Map<string, AbortController>()
  const sources = new Map<string, ScheduledSource>()
  const audibleTails = new Map<string, SourceSpan[]>()
  const stemGains = new Map<string, { node: GainNode; envelope: ReturnType<typeof createGainEnvelope> }>()
  const wanted = new Set<string>()
  let lastFetchMs = 0
  let lastDecodeMs = 0
  let lateSchedules = 0
  let lastReadyKey: string | null = null
  let lastPlannedKey: string | null = null
  let lastCriticalPairs: readonly ChunkPair[] = []
  let lastPrunedKey: string | null = null
  let lastLookaheadKey: string | null = null
  let lastBackgroundKey: string | null = null
  let protectedKeys = new Set<string>()
  let preferredKeys = new Set<string>()
  let backgroundStemIds: readonly string[] = []
  let chunkMask: ActivityChunkMask | null = null
  let generation = 0

  const bufferKey = (stemId: string, index: number) => `${stemId}:${index}`
  const audibleAt = (stemId: string, index: number) =>
    chunkIsAudible(chunkMask, stemId, index, manifest?.chunkDuration)
  const planSignature = (index: number, focusedStems: readonly string[]) =>
    `${index}|${focusedStems.join(',')}|${chunkMask ? chunkMask.duration : 'all'}`
  // Focus playback is one pre-mixed stem. Speculation warms only the next
  // navigation choices, and concurrency stays capped so their decode does not
  // land in one frame.
  let activeLoads = 0
  const loadQueue: LoadSlot[] = []
  const queuedSlots = new Map<string, LoadSlot>()
  const acquireSlot = (key: string, priority: number) => new Promise<boolean>(resolve => {
    if (activeLoads < MAX_CONCURRENT_LOADS) { activeLoads += 1; resolve(true); return }
    const slot = { key, priority, resolve }
    queuedSlots.set(key, slot)
    loadQueue.push(slot)
    loadQueue.sort((a, b) => b.priority - a.priority)
  })
  const releaseSlot = () => {
    activeLoads -= 1
    const next = loadQueue.shift()
    if (!next) return
    queuedSlots.delete(next.key)
    activeLoads += 1
    next.resolve(true)
  }

  const cancelObsoleteLoads = () => {
    for (let index = loadQueue.length - 1; index >= 0; index -= 1) {
      const slot = loadQueue[index]
      if (wanted.has(slot.key)) continue
      loadQueue.splice(index, 1)
      queuedSlots.delete(slot.key)
      slot.resolve(false)
    }
    for (const [key, controller] of controllers) {
      if (!wanted.has(key)) controller.abort()
    }
  }

  const trimBackgroundCache = () => {
    const retained = retainedCacheKeys(
      [...buffers].map(([key, entry]) => ({ key, bytes: bufferBytes(entry.buffer) })),
      protectedKeys,
      preferredKeys,
      MAX_BACKGROUND_PCM_BYTES,
    )
    for (const key of [...buffers.keys()]) {
      if (!retained.has(key)) buffers.delete(key)
    }
  }

  // The bed plays at unity into its own output (the engine's orchestra
  // layer); focus stems start silent on the focus bus and fade in.
  const stemGain = (stemId: string) => {
    let gain = stemGains.get(stemId)
    if (!gain && context && output) {
      const isBed = stemId === bed?.stemId
      const node = context.createGain()
      node.gain.value = isBed ? 1 : 0
      node.connect(isBed ? bed!.output : output)
      gain = { node, envelope: createGainEnvelope(node.gain.value) }
      stemGains.set(stemId, gain)
    }
    return gain
  }
  const trimAudibleTails = () => {
    if (!context) return
    const cutoff = audibleContextTime(context)
    for (const [key, spans] of audibleTails) {
      const first = spans.findIndex(span => span.end > cutoff)
      if (first < 0) audibleTails.delete(key)
      else if (first > 0) spans.splice(0, first)
    }
  }

  const stopSource = (key: string, source: ScheduledSource, preserveTail: boolean) => {
    if (preserveTail && context) {
      const end = Math.min(source.end, context.currentTime)
      if (end > source.start && end > audibleContextTime(context)) {
        const spans = audibleTails.get(key) ?? []
        spans.push({ start: source.start, end })
        audibleTails.set(key, spans)
      }
    }
    try { source.node.stop() } catch { /* already stopped */ }
    source.node.disconnect()
    sources.delete(key)
  }

  const bedStems = () => bed && manifest?.stems.includes(bed.stemId) ? [bed.stemId] : []

  const loadOne = (stemId: string, index: number, priority: number) => {
    if (!excerpt || !manifest || !context) throw new Error('Chunk scheduler is not attached')
    const key = bufferKey(stemId, index)
    const have = buffers.get(key)
    if (have) return Promise.resolve(have)
    const pending = inflight.get(key)
    if (pending) {
      const slot = queuedSlots.get(key)
      if (slot && priority > slot.priority) {
        slot.priority = priority
        loadQueue.sort((a, b) => b.priority - a.priority)
      }
      return pending
    }
    const ctx = context
    const loadGeneration = generation
    const loadExcerpt = excerpt
    const work = (async () => {
      const active = await acquireSlot(key, priority)
      if (!active) return undefined
      let controller: AbortController | undefined
      try {
        // Every granted slot belongs to finally, even if cancellation wins
        // before this continuation runs or the scheduler has been disposed.
        if (loadGeneration !== generation || !wanted.has(key)) return undefined
        controller = new AbortController()
        controllers.set(key, controller)
        const url = chunkUrl(loadExcerpt, stemId, index)
        const fetchStart = performance.now()
        startupMark('startup:audio-chunk-request', { stem: stemId, chunk: index })
        const response = await fetch(url, { signal: controller.signal })
        const type = (response.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()
        const isAudio = type.startsWith('audio/')
        if (!response.ok || !isAudio) throw new Error(`Missing chunk ${url}`)
        const data = await response.arrayBuffer()
        const fetchMs = performance.now() - fetchStart
        const decodeStart = performance.now()
        startupMark('startup:audio-chunk-body', { stem: stemId, chunk: index, bytes: data.byteLength })
        const buffer = await ctx.decodeAudioData(data.slice(0))
        const decodeMs = performance.now() - decodeStart
        startupMark('startup:audio-chunk-decoded', { stem: stemId, chunk: index, decodeMs, pcmBytes: bufferBytes(buffer) })
        if (loadGeneration !== generation) return undefined
        lastFetchMs = fetchMs
        lastDecodeMs = decodeMs
        const entry = { buffer, fetchMs, decodeMs }
        if (loadGeneration === generation && wanted.has(key)) {
          buffers.delete(key)
          buffers.set(key, entry)
          trimBackgroundCache()
        }
        return entry
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return undefined
        throw error
      } finally {
        if (controllers.get(key) === controller) controllers.delete(key)
        releaseSlot()
      }
    })()
    inflight.set(key, work)
    return work.finally(() => {
      if (inflight.get(key) === work) inflight.delete(key)
    })
  }

  return {
    attach(nextContext: AudioContext, nextOutput: AudioNode, nextBed?: BedRoute) {
      context = nextContext
      output = nextOutput
      bed = nextBed
    },
    hasBed: () => bedStems().length > 0,
    async loadManifest(nextExcerpt: ExcerptDefinition, signal?: AbortSignal) {
      excerpt = nextExcerpt
      const loadGeneration = generation
      const loaded = await fetchChunkManifest(nextExcerpt, signal)
      if (loadGeneration !== generation || excerpt !== nextExcerpt) return null
      manifest = loaded
      return manifest
    },
    manifest: () => manifest,
    setChunkMask(mask: ActivityChunkMask | null) {
      chunkMask = mask
    },
    // While playback is running, only the chunk under the playhead — plus the
    // next one within NEXT_CHUNK_GATE_SECONDS of the boundary — is awaited.
    // The rest of the focus window still loads ahead of speculation. While
    // paused, only that current audible chunk is fetched.
    async prepare(focusedStems: readonly string[], time: number, scope: ChunkLoadScope = 'playback') {
      if (!manifest) return
      const index = chunkIndexAt(time, manifest)
      const gateNext = focusGateNext(scope, time, manifest)
      const signature = `${scope}|${planSignature(index, focusedStems)}|${gateNext ? 'next' : 'current'}`
      const satisfied = () => lastCriticalPairs.every(({ stemId, chunk }) => buffers.has(bufferKey(stemId, chunk)))
      // Called on each audio timer tick: a settled window keeps its plan, wanted
      // set, and cache trim. Only the awaited chunks are re-checked.
      if (signature === lastPlannedKey) {
        if (signature === lastReadyKey && satisfied()) return
        await Promise.all(lastCriticalPairs.map(({ stemId, chunk }) => loadOne(stemId, chunk, 2)))
        lastReadyKey = satisfied() ? signature : null
        return
      }
      backgroundStemIds = scope === 'playback' && excerpt
        ? speculativeStemIds(excerpt, manifest.stems, focusedStems)
        : []
      const planned = chunkPreloadPlan(
        backgroundStemIds, focusedStems, index, manifest.chunkCount, audibleAt, gateNext, bedStems(),
      )
      const { criticalPairs, lookaheadPairs, backgroundPairs } = scopedLoadPlan(planned, scope)
      // Large ensembles can fill the budget with one lookahead slot. Decode
      // the closest upcoming chunks first rather than loading and evicting
      // the entire noncritical window.
      const capacity = backgroundChunkCapacity(0)
      const lookahead = lookaheadPairs.length <= capacity ? lookaheadPairs : [
        ...lookaheadPairs.filter(pair => pair.chunk === index + 1),
        ...lookaheadPairs.filter(pair => pair.chunk > index + 1),
        ...lookaheadPairs.filter(pair => pair.chunk < index),
      ].slice(0, capacity)
      const pairs = [...criticalPairs, ...lookahead, ...backgroundPairs]
      wanted.clear()
      for (const { stemId, chunk } of pairs) wanted.add(bufferKey(stemId, chunk))
      protectedKeys = new Set(criticalPairs.map(({ stemId, chunk }) => bufferKey(stemId, chunk)))
      preferredKeys = new Set(lookahead.map(({ stemId, chunk }) => bufferKey(stemId, chunk)))
      cancelObsoleteLoads()
      trimBackgroundCache()
      lastPlannedKey = signature
      lastCriticalPairs = criticalPairs
      if (signature === lastReadyKey && satisfied()) return
      // Claim available slots for playback-critical work before the rest of
      // the focus window, and before speculation. Queue priority covers
      // whatever does not get a slot immediately.
      const focusReady = Promise.all(criticalPairs.map(({ stemId, chunk }) => loadOne(stemId, chunk, 2)))
      const lookaheadKey = `${index}|${lookahead.map(pair => bufferKey(pair.stemId, pair.chunk)).join(',')}`
      if (lookaheadKey !== lastLookaheadKey) {
        lastLookaheadKey = lookaheadKey
        void Promise.all(lookahead.map(({ stemId, chunk }) => loadOne(stemId, chunk, 1)))
          .catch(error => console.error(error))
      }
      const backgroundKey = `${index}|${backgroundPairs.map(pair => pair.stemId).join(',')}`
      if (backgroundKey !== lastBackgroundKey) {
        lastBackgroundKey = backgroundKey
        void Promise.all(backgroundPairs.map(({ stemId, chunk }) => loadOne(stemId, chunk, 0)))
          .catch(error => console.error(error))
      }
      await focusReady
      lastReadyKey = satisfied() ? signature : null
    },
    ready(stems: readonly string[], time: number) {
      if (!manifest) return false
      const index = chunkIndexAt(time, manifest)
      const next = index + 1
      const needsNext = next < manifest.chunkCount && nextChunkGatesPlayback(time, manifest)
      const readyAt = (stemId: string, chunk: number) =>
        !audibleAt(stemId, chunk) || buffers.has(bufferKey(stemId, chunk))
      return stems.every(stemId => readyAt(stemId, index) && (!needsNext || readyAt(stemId, next)))
    },
    scheduleChunk(
      stems: readonly string[],
      index: number,
      origin: number,
      logicalTime: number,
      playing: boolean,
    ) {
      if (!context || !manifest || !playing) return
      const startLogical = chunkStartTime(index, manifest)
      const logicalDuration = chunkLogicalDuration(index, manifest)
      if (logicalDuration <= 0) return
      const offset = Math.max(0, logicalTime - startLogical)
      if (offset >= logicalDuration) return
      let when = contextTimeForLogical(startLogical + offset, origin)
      let sourceOffset = offset
      let late = false
      if (when < context.currentTime) {
        const delay = context.currentTime - when
        late = true
        when = context.currentTime
        sourceOffset += delay
        if (sourceOffset >= logicalDuration) return
      }
      for (const stemId of stems) {
        const key = bufferKey(stemId, index)
        if (sources.has(key)) continue
        const entry = buffers.get(key)
        const gain = stemGain(stemId)
        if (!entry || !gain) continue
        // Polling an already scheduled chunk is not a late audio start.
        if (late) lateSchedules += 1
        const source = context.createBufferSource()
        source.buffer = entry.buffer
        source.connect(gain.node)
        // Without an explicit duration, a source plays its whole decoded
        // buffer — but AAC encoder priming and frame padding mean a chunk's
        // decoded length isn't guaranteed to exactly match its nominal
        // logicalDuration slot. Any mismatch left adjacent chunks either
        // overlapping (summing to a sudden loudness spike) or gapped (a
        // sudden drop) at every chunk boundary, audible as erratic,
        // "random" volume jumps. Clipping to the chunk's own slot makes
        // consecutive chunks meet exactly, with neither gap nor overlap.
        source.start(when, sourceOffset, logicalDuration - sourceOffset)
        const end = when + Math.min(logicalDuration, entry.buffer.duration ?? logicalDuration) - sourceOffset
        sources.set(key, { node: source, start: when, end })
      }
    },
    scheduleWindow(stems: readonly string[], origin: number, logicalTime: number, playing: boolean) {
      if (!manifest || !playing) return
      const index = chunkIndexAt(logicalTime, manifest)
      this.scheduleChunk(stems, index, origin, logicalTime, playing)
      if (index + 1 < manifest.chunkCount) {
        this.scheduleChunk(stems, index + 1, origin, logicalTime, playing)
      }
    },
    hasScheduled(stemId: string, index: number) {
      return sources.has(bufferKey(stemId, index))
    },
    scheduledGainAt(stemId: string, index: number, time: number) {
      const weight = stemGains.get(stemId)?.envelope.at(time) ?? 0
      if (weight <= 0) return 0
      const key = bufferKey(stemId, index)
      const source = sources.get(key)
      if (source && time >= source.start && time < source.end) return weight
      const tails = audibleTails.get(key)
      if (tails) {
        for (const { start, end } of tails) {
          if (time >= start && time < end) return weight
        }
      }
      return 0
    },
    stopSources(stemIds?: readonly string[]) {
      const allow = stemIds ? new Set(stemIds) : undefined
      if (allow) trimAudibleTails()
      else audibleTails.clear()
      for (const [key, source] of sources) {
        const stemId = key.slice(0, key.lastIndexOf(':'))
        if (allow && !allow.has(stemId)) continue
        stopSource(key, source, Boolean(allow))
      }
    },
    prune(focusedStems: readonly string[], time: number) {
      if (!manifest) return
      const index = chunkIndexAt(time, manifest)
      // Runs on the audio timer (see listening-engine's tick()), same
      // as prepare() — skip the rebuild/scan when the window hasn't actually
      // moved. `wanted` belongs to prepare(), which rebuilds it whenever its
      // plan changes; prune() only evicts buffers and expired sources.
      const signature = planSignature(index, focusedStems)
      if (signature === lastPrunedKey) return
      lastPrunedKey = signature
      const focusSet = new Set(focusedStems)
      const focusChunks = new Set(preloadWindow(index, manifest.chunkCount))
      const lightChunks = new Set(lightWindow(index, manifest.chunkCount))
      const retained = new Set([...bedStems(), ...focusedStems, ...backgroundStemIds])
      const keepChunk = (stemId: string, chunk: number) => {
        const window = focusSet.has(stemId) ? focusChunks : lightChunks
        return retained.has(stemId) && window.has(chunk) && audibleAt(stemId, chunk)
      }
      for (const key of buffers.keys()) {
        const split = key.lastIndexOf(':')
        const stemId = key.slice(0, split)
        const chunk = Number(key.slice(split + 1))
        if (!keepChunk(stemId, chunk)) buffers.delete(key)
      }
      trimBackgroundCache()
      // Selection changes own their source lifetime through stopSources()
      // after the audible handoff. Pruning must not stop a departing selection
      // merely because it is absent from focusedStems: during a focus-to-
      // orchestra transition that would cut the old layer immediately while
      // the orchestra gain is still ramping up. Only retire chunks that are
      // genuinely behind the playhead here.
      trimAudibleTails()
      for (const [key, source] of sources) {
        const split = key.lastIndexOf(':')
        const chunk = Number(key.slice(split + 1))
        if (scheduledChunkIsExpired(chunk, index)) stopSource(key, source, true)
      }
    },
    setStemGain(stemId: string, value: number, when: number, seconds = HANDOFF_SECONDS) {
      const gain = stemGain(stemId)
      if (gain && context) gain.envelope.automate(gain.node.gain, context, value, when, seconds)
    },
    diagnostics() {
      const loaded = new Set<number>()
      let pcmBytes = 0
      for (const [key, entry] of buffers) {
        loaded.add(Number(key.slice(key.lastIndexOf(':') + 1)))
        pcmBytes += bufferBytes(entry.buffer)
      }
      const scheduled = [...new Set([...sources.keys()].map(key => Number(key.slice(key.lastIndexOf(':') + 1))))]
        .sort((a, b) => a - b)
      return {
        loadedChunks: [...loaded].sort((a, b) => a - b),
        scheduledChunks: scheduled,
        bufferCount: buffers.size,
        scheduledSourceCount: sources.size,
        pcmBytes,
        lastFetchMs,
        lastDecodeMs,
        lateSchedules,
      }
    },
    dispose() {
      generation += 1
      this.stopSources()
      buffers.clear()
      inflight.clear()
      for (const controller of controllers.values()) controller.abort()
      controllers.clear()
      for (const slot of loadQueue.splice(0)) slot.resolve(false)
      queuedSlots.clear()
      wanted.clear()
      for (const gain of stemGains.values()) gain.node.disconnect()
      stemGains.clear()
      protectedKeys.clear()
      preferredKeys.clear()
      backgroundStemIds = []
      chunkMask = null
      manifest = null
      excerpt = undefined
      lastReadyKey = null
      lastPlannedKey = null
      lastCriticalPairs = []
      lastPrunedKey = null
      lastLookaheadKey = null
      lastBackgroundKey = null
      context = undefined
      output = undefined
      bed = undefined
    },
  }
}

export type ChunkScheduler = ReturnType<typeof createChunkScheduler>
