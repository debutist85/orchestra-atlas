import type { MapCadenceObserver } from '../../modules/orchestra-map/diagnostic-attachment'
import './navigation-performance.css'
import { gsap } from 'gsap'
import type { ArtworkMode, bindIllustrations, IllustrationExperiment, IllustrationIsolation } from '../../modules/orchestra-map/illustrations/illustrations'
import type { IllustrationPreparationEvent } from '../../modules/orchestra-map/illustrations/illustration-assets'

type Readiness = ReturnType<ReturnType<typeof bindIllustrations>['readiness']>
type Isolation = IllustrationIsolation & {
  illustrations: 'visible' | 'hidden' | 'no-box'
  masks: boolean
  tint: boolean
  bloom: boolean
  idle: boolean
  captions: boolean
}
const defaults: Isolation = {
  artworkMode: 'r2-tinted', illustrations: 'visible', masks: true, tint: true, crossfade: true, camera: true, upgrades: true,
  bloom: true, idle: true, captions: true, background: true,
}
const switches: [Exclude<keyof Isolation, 'illustrations' | 'artworkMode'>, string][] = [
  ['masks', 'Illustration masks'], ['crossfade', 'Illustration navigation crossfades'],
  ['tint', 'SVG illustration tint'],
  ['camera', 'Illustration camera transform updates'], ['upgrades', 'Mounted illustration variant upgrades'],
  ['bloom', 'WebGL bloom'], ['idle', 'Idle node animation'], ['captions', 'Caption and action visibility'],
  ['background', 'Speculative illustration loading and decoding'],
]

const cadenceKinds = ['cameraPoseChanges', 'sceneRenders', 'webglSubmissions', 'illustrationTransforms'] as const
type CadenceKind = typeof cadenceKinds[number]

type CadenceEvent = { kind: CadenceKind; timeMs: number; drawCalls?: number }
const timerToleranceMs = 1

type Frame = { timeMs: number; animationFrameTimeMs: number; intervalMs: number | null; path: string; progress: number; artworkJsMs: number; captionJsMs: number; mapRenderCallbacks: number; gsapTickerUpdates: number }
type Transition = {
  source: string | null; destination: string; firstVisitInRecording: boolean; firstVisitInSession: boolean
  startMs: number; endMs?: number; result?: 'settled' | 'interrupted' | 'recording-stopped'
  readinessAtStart: Readiness; devicePixelRatio: number; isolation: Isolation
  firstFrame: number; endFrameExclusive?: number
}

function dimensions(host: HTMLElement) {
  const dpr = devicePixelRatio || 1
  const images = [...host.querySelectorAll<HTMLImageElement>('.production-orchestra-artwork__figure img')]
  const bounds = images.map(image => {
    const { x, y, width, height } = image.getBoundingClientRect()
    const visibleWidth = Math.max(0, Math.min(innerWidth, x + width) - Math.max(0, x))
    const visibleHeight = Math.max(0, Math.min(innerHeight, y + height) - Math.max(0, y))
    const style = getComputedStyle(image)
    const layer = image.parentElement
    const separated = layer?.parentElement?.dataset.auditArtworkMode === 'separated'
    const wrapper = separated && layer ? getComputedStyle(layer) : undefined
    const matrix = (value: string) => new DOMMatrix(value === 'none' ? undefined : value)
    return {
      group: image.parentElement?.dataset.artworkPath, experiment: image.parentElement?.dataset.artworkExperiment,
      transform: wrapper ? matrix(wrapper.transform).multiply(matrix(style.transform)).toString() : style.transform,
      opacity: Number(style.opacity) * (wrapper ? Number(wrapper.opacity) : 1),
      url: image.currentSrc || image.src,
      presentable: width > 0 && height > 0 && style.visibility === 'visible',
      intrinsicCssPixels: { width: image.naturalWidth, height: image.naturalHeight },
      projectedCssPixels: { x, y, width, height },
      estimatedFullDevicePixels: Math.ceil(width * dpr) * Math.ceil(height * dpr),
      estimatedViewportIntersectionDevicePixels: Math.ceil(visibleWidth * dpr) * Math.ceil(visibleHeight * dpr),
      estimatedDecodedRgbaBytes: image.naturalWidth * image.naturalHeight * 4,
    }
  })
  const visible = bounds.filter(image => image.presentable && image.opacity > 0)
  return {
    devicePixelRatio: dpr, viewport: { width: innerWidth, height: innerHeight }, images: bounds,
    renderedArtworkLayers: bounds.filter(image => image.presentable).length,
    combinedFullDevicePixels: visible.reduce((n, image) => n + image.estimatedFullDevicePixels, 0),
    combinedViewportIntersectionDevicePixels: visible.reduce((n, image) => n + image.estimatedViewportIntersectionDevicePixels, 0),
  }
}
type Recording = {
  schemaVersion: 3; geometryPerRender: boolean; timeOriginMs: number; startMs: number; endMs?: number; expectedRefreshHz: number
  userAgent: string; initialPath: string; initialIsolation: Isolation
  frames: Frame[]; cadenceEvents: CadenceEvent[]; transitions: Transition[]; assetEvents: IllustrationPreparationEvent[]
  isolationChanges: { timeMs: number; settings: Isolation }[]
  geometrySamples: ({ timeMs: number; path: string; reason: string; transitionStartMs?: number; measurementJsMs: number } & ReturnType<typeof dimensions>)[]
}

function summarize(intervals: number[], hz: number) {
  const ordered = [...intervals].sort((a, b) => a - b)
  const percentile = (fraction: number) => ordered[Math.ceil(ordered.length * fraction) - 1] ?? null
  const budgetMs = 1000 / hz
  return {
    samples: ordered.length, budgetMs, timerToleranceMs,
    averageCallbackHz: ordered.length ? 1000 * ordered.length / ordered.reduce((total, ms) => total + ms, 0) : null,
    medianMs: ordered.length ? (ordered[Math.floor((ordered.length - 1) / 2)] + ordered[Math.floor(ordered.length / 2)]) / 2 : null, p95Ms: percentile(.95), p99Ms: percentile(.99), maxMs: ordered.at(-1) ?? null,
    overBudget: ordered.filter(interval => interval > budgetMs + timerToleranceMs).length,
    overTwiceBudget: ordered.filter(interval => interval > 2 * budgetMs + timerToleranceMs).length,
  }
}

export function bindNavigationPerformance(host: HTMLElement, apply: (settings: Isolation) => void,
  observeAssets: (listener?: (event: IllustrationPreparationEvent) => void) => void,
  observeCadence: (listener?: MapCadenceObserver) => void, setExperiment: (next?: IllustrationExperiment) => void) {
  const panel = document.createElement('section')
  panel.className = 'map-navigation-performance'
  panel.setAttribute('aria-label', 'Navigation performance')
  panel.hidden = true
  const heading = document.createElement('strong')
  heading.textContent = 'Navigation performance'
  panel.append(heading)
  const controls = document.createElement('fieldset')
  const legend = document.createElement('legend')
  legend.textContent = 'Rendering isolation'
  controls.append(legend)
  const display = document.createElement('select')
  for (const [value, label] of [['visible', 'Visible'], ['hidden', 'Hidden, geometry retained'], ['no-box', 'No rendered box']]) {
    display.add(new Option(label, value))
  }
  const labeled = (text: string, input: HTMLElement) => {
    const label = document.createElement('label')
    label.append(input, ' ', text)
    return label
  }
  controls.append(labeled('Illustration presentation', display))
  const mode = document.createElement('select')
  const modes: [ArtworkMode, string][] = [
    ['r2-tinted', 'Use published pre-tinted artwork'],
    ['baseline', 'Baseline'], ['separated', 'Separate static artwork and animated wrapper'],
    ['viewport-clip', 'Clip at artwork viewport'], ['viewport-contain', 'Contain paint at artwork viewport'],
    ['reduced-overlap', 'Reduce crossfade overlap'], ['sequential-fade', 'Fade illustrations sequentially'],
    ['transition-resolution', 'Use decoded small variants during travel'], ['pre-tinted', 'Use local pre-tinted artwork'],
  ]
  for (const [value, label] of modes) mode.add(new Option(label, value))
  mode.onchange = () => update({ ...settings, artworkMode: mode.value as ArtworkMode })
  controls.append(labeled('Artwork rendering experiment', mode))
  const inputs = switches.map(([key, text]) => {
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.checked = true
    input.onchange = () => update({ ...settings, [key]: input.checked })
    controls.append(labeled(text, input))
    return { key, input }
  })
  const button = (text: string, action: () => void) => {
    const node = document.createElement('button')
    node.type = 'button'
    node.textContent = text
    node.onclick = action
    return node
  }
  controls.append(button('Restore defaults', () => update({ ...defaults })))
  display.onchange = () => update({ ...settings, illustrations: display.value as Isolation['illustrations'] })
  const experiments = document.createElement('details')
  const experimentHeading = document.createElement('summary')
  experimentHeading.textContent = 'Illustration experiments'
  const target = document.createElement('input')
  target.placeholder = '/brass/horn'
  const file = document.createElement('input')
  file.type = 'file'
  file.accept = 'image/webp'
  const probeStatus = document.createElement('p')
  probeStatus.setAttribute('role', 'status')
  const geometryPerRender = document.createElement('input')
  geometryPerRender.type = 'checkbox'
  let probeGeneration = 0
  let probeUrl: string | undefined

  function clearProbe() {
    probeGeneration++
    setExperiment()
    if (probeUrl) URL.revokeObjectURL(probeUrl)
    probeUrl = undefined
  }

  async function prepareProbe() {
    const path = target.value.trim()
    const source = file.files?.[0]
    if (!path.startsWith('/') || path === lastPath || !source) {
      probeStatus.textContent = 'Choose a WebP and enter the destination path while outside that group.'
      return
    }
    const generation = ++probeGeneration
    probeStatus.textContent = 'Decoding…'
    const image = new Image()
    const url = URL.createObjectURL(source)
    image.src = url
    try {
      await image.decode()
      if (generation !== probeGeneration) return
      if (probeUrl) URL.revokeObjectURL(probeUrl)
      probeUrl = url
      setExperiment({ path, name: source.name, image, preparedAtMs: performance.now() })
      probeStatus.textContent = `Armed for ${path} · ${source.name} · ${image.naturalWidth}×${image.naturalHeight} decoded`
    } catch {
      if (generation === probeGeneration) probeStatus.textContent = 'Decode failed. Any previously armed replacement remains set.'
    } finally {
      if (url !== probeUrl) URL.revokeObjectURL(url)
    }
  }

  experiments.append(experimentHeading, labeled('Destination path', target), labeled('Local WebP', file),
    button('Decode and arm', prepareProbe), button('Clear replacement', () => {
      clearProbe()
      file.value = ''
      probeStatus.textContent = 'Cleared for the next visit.'
    }), probeStatus, labeled('Capture geometry at every scene render (separate pass)', geometryPerRender))
  const rate = document.createElement('input')
  rate.type = 'number'
  rate.min = '24'
  rate.max = '360'
  rate.value = '60'
  const start = button('Start recording', () => begin())
  const stop = button('Stop recording', () => finish())
  const save = button('Export JSON', () => exportRecording())
  stop.disabled = save.disabled = true
  const output = document.createElement('pre')
  const status = document.createElement('p')
  status.setAttribute('role', 'status')
  panel.append(controls, experiments, labeled('Expected refresh rate (Hz)', rate), start, stop, save, status, output)
  host.append(panel)

  let settings = { ...defaults }
  let recording: Recording | undefined
  let completed: Recording | undefined
  let downloadUrl: string | undefined
  let transition: Transition | undefined
  const visited = new Set<string>()
  const seenInSession = new Set<string>()
  let lastPath = location.pathname
  let lastGeometry = -Infinity
  let previousTime: number | undefined
  let samplingFrame: number | undefined
  let sampling = false
  let lastTickerFrame = gsap.ticker.frame
  let tickerInWindow = 0
  let cadenceWindow = { cameraPoseChanges: 0, sceneRenders: 0, webglSubmissions: 0, illustrationTransforms: 0, drawCalls: 0 }
  let lastProgress = 1
  let artworkTotal = 0, captionTotal = 0, renderCallbacks = 0
  let latestGeometry: ReturnType<typeof dimensions> | undefined
  let lastDisplay = -Infinity
  let recent: number[] = []
  const refreshRate = () => Math.min(360, Math.max(24, Number(rate.value) || 60))

  function update(next: Isolation) {
    settings = next
    display.value = settings.illustrations
    mode.value = settings.artworkMode
    for (const { key, input } of inputs) input.checked = settings[key]
    recording?.isolationChanges.push({ timeMs: performance.now(), settings })
    apply(settings)
  }

  function checkpoint(reason: string) {
    if (!recording) return
    const timeMs = performance.now()
    const geometry = dimensions(host)
    latestGeometry = geometry
    recording.geometrySamples.push({ timeMs, path: lastPath, reason, transitionStartMs: transition?.startMs, measurementJsMs: performance.now() - timeMs, ...geometry })
    lastGeometry = timeMs
    return geometry
  }

  function endTransition(result: NonNullable<Transition['result']>, timeMs: number) {
    if (!recording || !transition) return
    transition.endMs = timeMs
    transition.result = result
    transition.endFrameExclusive = recording.frames.length
    transition = undefined
  }

  function begin() {
    completed = undefined
    visited.clear()
    visited.add(lastPath)
    previousTime = undefined
    recent = []
    artworkTotal = captionTotal = renderCallbacks = 0
    recording = { schemaVersion: 3, geometryPerRender: geometryPerRender.checked, timeOriginMs: performance.timeOrigin, startMs: performance.now(),
      expectedRefreshHz: refreshRate(), userAgent: navigator.userAgent, initialPath: lastPath, initialIsolation: settings,
      frames: [], cadenceEvents: [], transitions: [], assetEvents: [], isolationChanges: [], geometrySamples: [] }
    checkpoint('recording-start')
    observeAssets(event => recording?.assetEvents.push(event))
    start.disabled = rate.disabled = save.disabled = geometryPerRender.disabled = true
    stop.disabled = false
    status.textContent = 'Recording browser animation-frame callbacks.'
    syncSampling()
  }

  function finish(reason = 'Recording stopped.') {
    if (!recording) return
    endTransition('recording-stopped', performance.now())
    checkpoint('recording-end')
    recording.endMs = performance.now()
    completed = recording
    recording = undefined
    previousTime = undefined
    observeAssets()
    syncSampling()
    start.disabled = rate.disabled = save.disabled = geometryPerRender.disabled = false
    stop.disabled = true
    status.textContent = `${reason} ${completed.frames.length} samples ready to export.`
  }

  function exportRecording() {
    const trace = completed
    if (!trace) return
    const frames = trace.frames
    const stats = (segment: Frame[]) => summarize(segment.flatMap(frame => frame.intervalMs === null ? [] : [frame.intervalMs]), trace.expectedRefreshHz)
    const transitions = trace.transitions.map(item => {
      const segment = frames.slice(item.firstFrame, item.endFrameExclusive)
      const events = trace.cadenceEvents.filter(event => event.timeMs >= item.startMs && event.timeMs <= (item.endMs ?? item.startMs))
      const counts = {
        ...Object.fromEntries(cadenceKinds.map(kind => [kind, events.filter(event => event.kind === kind).length])),
        browserCallbacks: segment.length,
        gsapTickerUpdates: segment.reduce((n, frame) => n + frame.gsapTickerUpdates, 0),
        drawCalls: events.reduce((n, event) => n + (event.drawCalls ?? 0), 0),
      }
      const durationMs = (item.endMs ?? item.startMs) - item.startMs
      const perSecond = Object.fromEntries(Object.entries(counts).map(([key, count]) =>
        [key, durationMs > 0 ? count * 1000 / durationMs : null]))
      return { ...item, summary: stats(segment), cadence: { durationMs, ...counts, perSecond } }
    })
    const budget = 1000 / trace.expectedRefreshHz
    const assetEvents = trace.assetEvents
    const spikes = frames.flatMap((frame, frameIndex) => {
      if (frame.intervalMs === null || frame.intervalMs <= 2 * budget + timerToleranceMs) return []
      const start = frame.animationFrameTimeMs - frame.intervalMs
      const end = frame.animationFrameTimeMs
      const overlappingAssetEventIndices = assetEvents.flatMap((event, index) =>
        event.timeMs >= start && event.timeMs <= end ? [index] : [])
      return [{ frameIndex, overlappingAssetEventIndices }]
    })
    const file = new Blob([JSON.stringify({ ...trace, summary: stats(frames), transitions, spikes }, null, 2)], { type: 'application/json' })
    if (downloadUrl) URL.revokeObjectURL(downloadUrl)
    downloadUrl = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = downloadUrl
    link.download = `atlas-navigation-${new Date().toISOString().replaceAll(':', '-')}.json`
    panel.append(link)
    link.click()
    link.remove()
  }

  function updateDisplay(path: string, progress: number, time: number, elapsed: number | null,
    artworkJsMs: number, captionJsMs: number) {
    if (panel.hidden) return
    if (elapsed !== null) {
      recent.push(elapsed)
      if (recent.length > 120) recent.shift()
    }
    if (time - lastDisplay < 250) return
    const windowSeconds = Number.isFinite(lastDisplay) ? (time - lastDisplay) / 1000 : 0
    const rate = (count: number) => windowSeconds > 0 ? (count / windowSeconds).toFixed(1) : '–'
    const cadence = `GSAP ${rate(tickerInWindow)} · camera pose ${rate(cadenceWindow.cameraPoseChanges)} · scene ${rate(cadenceWindow.sceneRenders)} · WebGL batches ${rate(cadenceWindow.webglSubmissions)} · draw calls ${rate(cadenceWindow.drawCalls)} · illustration transforms ${rate(cadenceWindow.illustrationTransforms)} /s`
    lastDisplay = time
    tickerInWindow = 0
    for (const key of [...cadenceKinds, 'drawCalls'] as const) cadenceWindow[key] = 0
    const stats = summarize(recent, refreshRate())
    const geometry = recording ? latestGeometry ?? dimensions(host) : dimensions(host)
    const graph = recent.slice(-35).map(ms => '▁▂▃▄▅▆▇█'[Math.min(7, Math.floor(ms / 8))]).join('')
    const show = (value: number | null) => value?.toFixed(1) ?? '–'
    output.textContent = [
      `Browser rAF · ${path} · p50/95/99 ${show(stats.medianMs)}/${show(stats.p95Ms)}/${show(stats.p99Ms)} ms · max ${show(stats.maxMs)} ms`,
      `${show(stats.averageCallbackHz)} callbacks/s · latest ${show(recent.at(-1) ?? null)} ms · ${stats.overBudget} over budget · ${stats.overTwiceBudget} over twice budget`,
      graph,
      cadence,
      `Camera: ${progress === 1 ? 'settled' : 'zooming'} · DPR ${geometry.devicePixelRatio} · mounted illustrations ${geometry.images.length}`,
      ...geometry.images.map(image => `${image.intrinsicCssPixels.width}×${image.intrinsicCssPixels.height} intrinsic · ${Math.round(image.projectedCssPixels.width)}×${Math.round(image.projectedCssPixels.height)} projected CSS px · ${image.estimatedFullDevicePixels.toLocaleString()} estimated device px · ${(image.estimatedDecodedRgbaBytes / 1048576).toFixed(1)} MiB estimated RGBA`),
      `JS callbacks · artwork ${artworkJsMs.toFixed(2)} ms · caption ${captionJsMs.toFixed(2)} ms`,
    ].join('\n')
  }

  function countCadence(kind: CadenceKind, drawCalls?: number) {
    cadenceWindow[kind]++
    cadenceWindow.drawCalls += drawCalls ?? 0
    recording?.cadenceEvents.push({ kind, timeMs: performance.now(), drawCalls })
  }

  function syncSampling() {
    const enabled = !panel.hidden || recording !== undefined
    if (sampling === enabled) return
    sampling = enabled
    observeCadence(enabled ? countCadence : undefined)
    if (enabled) {
      previousTime = undefined
      lastTickerFrame = gsap.ticker.frame
      tickerInWindow = 0
      cadenceWindow = { cameraPoseChanges: 0, sceneRenders: 0, webglSubmissions: 0, illustrationTransforms: 0, drawCalls: 0 }
      samplingFrame = requestAnimationFrame(sampleFrame)
    } else if (samplingFrame !== undefined) {
      cancelAnimationFrame(samplingFrame)
      samplingFrame = undefined
    }
  }

  function sampleFrame(frameTime: number) {
    if (!sampling) return
    const timeMs = performance.now()
    const intervalMs = previousTime === undefined ? null : frameTime - previousTime
    previousTime = frameTime
    const gsapTickerUpdates = gsap.ticker.frame - lastTickerFrame
    lastTickerFrame = gsap.ticker.frame
    tickerInWindow += gsapTickerUpdates
    if (recording) {
      recording.frames.push({ timeMs, animationFrameTimeMs: frameTime, intervalMs, path: lastPath,
        progress: lastProgress, artworkJsMs: artworkTotal, captionJsMs: captionTotal, mapRenderCallbacks: renderCallbacks, gsapTickerUpdates })
      if (!recording.geometryPerRender && timeMs - lastGeometry >= 250) checkpoint('periodic')
    }
    updateDisplay(lastPath, lastProgress, timeMs, intervalMs, artworkTotal, captionTotal)
    artworkTotal = captionTotal = renderCallbacks = 0
    if (recording && recording.frames.length >= 36000) finish('Recording reached the 36,000-frame limit.')
    if (sampling) samplingFrame = requestAnimationFrame(sampleFrame)
  }

  return {
    get enabled() { return !panel.hidden || recording !== undefined },
    get recording() { return recording !== undefined },
    toggle() {
      panel.hidden = !panel.hidden
      if (!recording) previousTime = undefined
      recent = []
      lastDisplay = -Infinity
      syncSampling()
    },
    navigate(source: string, destination: string, readiness: Readiness) {
      lastPath = destination
      seenInSession.add(source)
      const firstVisitInSession = !seenInSession.has(destination)
      seenInSession.add(destination)
      if (!recording) return
      const now = performance.now()
      endTransition('interrupted', now)
      transition = { source, destination, startMs: now, firstVisitInRecording: !visited.has(destination), firstVisitInSession,
        readinessAtStart: readiness, isolation: settings, devicePixelRatio, firstFrame: recording.frames.length }
      visited.add(destination)
      recording.transitions.push(transition)
    },
    record(path: string, progress: number, time: number, artworkJsMs: number, captionJsMs: number) {
      lastPath = path
      lastProgress = progress
      artworkTotal += artworkJsMs
      captionTotal += captionJsMs
      renderCallbacks++
      if (recording?.geometryPerRender && transition) checkpoint('scene-render')
    if (recording && progress === 1 && transition?.destination === path) {
        endTransition('settled', time)
        if (!recording.geometryPerRender) checkpoint('transition-settled')
      }
    },
    dispose() {
      clearProbe()
      if (samplingFrame !== undefined) cancelAnimationFrame(samplingFrame)
      observeCadence()
      observeAssets()
      if (downloadUrl) URL.revokeObjectURL(downloadUrl)
      panel.remove()
    },
  }
}
