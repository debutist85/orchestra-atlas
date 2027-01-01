import type { ModelObservation } from './observation'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

export type InspectionStageOptions = {
  observe?: ModelObservation
  fov?: number
  maxPixelRatio?: number
  controls?: {
    dampingFactor?: number
    enableZoom?: boolean
    enablePan?: boolean
    minPolarAngle?: number
    maxPolarAngle?: number
    minDistance?: number
    maxDistance?: number
  }
  // Application lighting/environment setup returns its own cleanup.
  setup?: (renderer: THREE.WebGLRenderer, scene: THREE.Scene) => void | (() => void)
}

export type Orientation = 'portrait' | 'landscape'
export type InspectionStage = ReturnType<typeof createInspectionStage>

// Shared inspection runtime: renderer, camera, orbit
// controls and the on-demand render loop. Knows nothing about anatomy,
// hotspots or layout — those hang off onRender/onSettle.
export function createInspectionStage(host: HTMLElement, options: InspectionStageOptions = {}) {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(options.fov ?? 35, 1, 0.01, 100)
  const observe = options.observe
  observe?.('renderer:start')
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  observe?.('renderer:end', {
    parallelCompile: renderer.extensions.has('KHR_parallel_shader_compile'),
    gpuTimerQuery: renderer.extensions.has('EXT_disjoint_timer_query_webgl2'),
  })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.domElement.setAttribute('aria-hidden', 'true')
  // OrbitControls owns drag/pinch gestures on this element; without this the
  // browser's own touch scroll/zoom competes with it on touch devices.
  renderer.domElement.style.touchAction = 'none'
  host.append(renderer.domElement)
  let cleanupSetup: void | (() => void)
  try {
    cleanupSetup = options.setup?.(renderer, scene)
  } catch (error) {
    renderer.dispose()
    renderer.forceContextLoss()
    renderer.domElement.remove()
    throw error
  }

  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = options.controls?.dampingFactor ?? 0.08
  controls.enablePan = options.controls?.enablePan ?? false
  controls.enableZoom = options.controls?.enableZoom ?? true
  controls.minPolarAngle = options.controls?.minPolarAngle ?? 0
  controls.maxPolarAngle = options.controls?.maxPolarAngle ?? Math.PI

  controls.minDistance = options.controls?.minDistance ?? 0
  controls.maxDistance = options.controls?.maxDistance ?? Infinity

  // The loop sleeps while nothing changes and is woken by input
  // (OrbitControls start/change), camera tweens, re-frames, and resizes.
  // Damped OrbitControls keep reporting a change for a few frames after a
  // drag ends (the coast-to-stop); the loop runs until that settles, then
  // runs one settle pass (e.g. the exact hotspot occlusion pass) and sleeps.
  const renderListeners = new Set<() => void>()
  const errorListeners = new Set<(error: unknown) => void>()
  const settleListeners = new Set<() => void>()
  let disposed = false
  let preparing = true
  let observeRender: ModelObservation | undefined
  let paused = false
  let hasViewport = true
  let frame = 0
  let looping = false
  let forceRender = true
  let settlePending = false
  let frameMotion: ((now: number) => boolean) | undefined
  const tick = (now: number) => {
    if (disposed || preparing || paused || !hasViewport) { looping = false; return }
    const animated = frameMotion?.(now)
    // A held idle pose needs no controls update between animation samples.
    const moved = (!frameMotion || animated || forceRender) && controls.update()
    if (animated || moved || forceRender) {
      forceRender = false
      try {
        observeRender?.('render:start')
        renderer.render(scene, camera)
        observeRender?.('render:return')
        observeRender = undefined
      } catch (error) {
        looping = false
        for (const listener of errorListeners) listener(error)
        return
      }
      settlePending = true
      for (const listener of renderListeners) listener()
    } else if (!frameMotion && settlePending) {
      settlePending = false
      for (const listener of settleListeners) listener()
    } else if (!frameMotion) {
      looping = false
      return
    }
    frame = requestAnimationFrame(tick)
  }
  const wake = () => {
    if (disposed || looping || paused || !hasViewport) return
    looping = true
    frame = requestAnimationFrame(tick)
  }
  const requestRender = () => {
    forceRender = true
    wake()
  }
  controls.addEventListener('start', wake)
  // Pointer handlers can apply the full camera change before the frame runs.
  controls.addEventListener('change', requestRender)
  requestRender()

  let lastWidth = 0, lastHeight = 0, lastPixelRatio = 0
  // The host's size as of the last resize(). Per-frame consumers (render
  // and settle listeners) call size() after writing DOM styles; reading
  // clientWidth there would force a synchronous layout every frame. Read
  // live only until the first resize().
  let measured = false
  const size = () => measured ? { width: lastWidth, height: lastHeight } : { width: host.clientWidth, height: host.clientHeight }
  const listen = (set: Set<() => void>) => (listener: () => void) => {
    set.add(listener)
    return () => { set.delete(listener) }
  }

  return {
    host,
    scene,
    camera,
    renderer,
    controls,
    size,
    orientation: (): Orientation => {
      const { width, height } = size()
      return width < height ? 'portrait' : 'landscape'
    },
    // Matches the canvas and camera aspect to the host; false while the
    // host has no size yet (nothing to frame against).
    resize() {
      if (paused) return false
      const width = host.clientWidth, height = host.clientHeight
      measured = true
      hasViewport = width > 0 && height > 0
      if (!hasViewport) {
        // Hidden: report it, but keep the canvas until a real size returns.
        lastWidth = width; lastHeight = height
        return false
      }
      const pixelRatio = Math.min(window.devicePixelRatio, options.maxPixelRatio ?? 1.5)
      if (width === lastWidth && height === lastHeight && pixelRatio === lastPixelRatio) return true
      // setPixelRatio itself resizes the drawing buffer; avoid it when unchanged.
      if (pixelRatio !== lastPixelRatio) renderer.setPixelRatio(pixelRatio)
      if (width !== lastWidth || height !== lastHeight) renderer.setSize(width, height, false)
      lastWidth = width; lastHeight = height; lastPixelRatio = pixelRatio
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      return true
    },
    beginPreparation() { preparing = true; observeRender = undefined },
    finishPreparation(observer?: ModelObservation) { preparing = false; observeRender = observer; requestRender() },
    setPaused(value: boolean) {
      if (paused === value) return
      paused = value
      if (paused) {
        cancelAnimationFrame(frame)
        looping = false
      } else requestRender()
    },
    requestRender,
    // A consumer can update the camera before a frame and skip drawing on
    // ticks where nothing changed. Clearing it restores on-demand rendering.
    setFrameMotion(update?: (now: number) => boolean) {
      frameMotion = update
      if (update) wake()
    },
    // After each rendered frame / once after the camera has come to rest.
    onRender: listen(renderListeners),
    onSettle: listen(settleListeners),
    onError(listener: (error: unknown) => void) {
      errorListeners.add(listener)
      return () => { errorListeners.delete(listener) }
    },
    dispose() {
      if (disposed) return
      disposed = true
      cancelAnimationFrame(frame)
      looping = false
      frameMotion = undefined
      renderListeners.clear()
      settleListeners.clear()
      errorListeners.clear()
      controls.removeEventListener('start', wake)
      controls.removeEventListener('change', requestRender)
      controls.dispose()
      if (typeof cleanupSetup === 'function') cleanupSetup()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}
