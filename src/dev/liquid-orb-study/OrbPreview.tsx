import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { coreTint, filledBloomEmission, focusedCoreLiftScale, liquidOrbConfig, musicalBloomLift, musicalCoreLift, type FilledNodeSettings, type BrightnessResponseSettings, type OrbHoverSettings, type OrbSize } from '../../modules/orchestra-map/activity-visualization/config'
import { configureOrbBloom } from '../../modules/orchestra-map/activity-visualization/bloom'
import { orbSizeScale } from '../../modules/orchestra-map/activity-visualization/size-presets'
import { createLiquidMaterial, referenceSettings, type OrbSettings } from '../../modules/orchestra-map/activity-visualization/shader'
import { advanceBrightnessEnvelope, brightnessSignal, sampleBrightnessActivity } from '../../modules/orchestra-map/activity-visualization/brightness-response'
import { risingAttack } from '../../modules/orchestra-map/activity-visualization/attack-response'
import type { ActivityProfile } from '../../modules/audio-engine/activity/activity-profile'
import { listeningEngine } from '../../modules/audio-engine/listening-engine'
import { usePlaybackStore } from '../../components/playback-controls/playback-store'
import type { OrchestraInstrument } from '../../modules/orchestra-map/config'
import { applyOrbState, demoIntensity, orbStates, type OrbState } from '../../modules/orchestra-map/activity-visualization/orb-states'

export type IntensitySource = 'music' | 'automatic' | 'manual'
export type ActivityTrack = 'orchestra' | OrchestraInstrument

export type PreviewSettings = {
  hover: OrbHoverSettings
  hovered: boolean
  legacyHover: boolean
  profile: ActivityProfile | null
  response: BrightnessResponseSettings
  filled: FilledNodeSettings
  settings: OrbSettings
  paused: boolean
  source: IntensitySource
  track: ActivityTrack
  intensity: number
  state: OrbState
  zoom: number
  size: OrbSize
  reset: number
}

export function OrbPreview(props: PreviewSettings) {
  const host = useRef<HTMLDivElement>(null)
  const live = useRef(props)
  const meter = useRef<HTMLOutputElement>(null)
  const [error, setError] = useState('')
  useEffect(() => { live.current = props }, [props])

  useEffect(() => {
    const container = host.current!
    let renderer: THREE.WebGLRenderer
    try { renderer = new THREE.WebGLRenderer({ antialias: false }) }
    catch {
      // An external graphics failure must be exposed in the semantic interface.
      // oxlint-disable-next-line react/set-state-in-effect
      setError('WebGL is unavailable. Enable WebGL to view this material study.')
      return
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.setClearColor(0x000000)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    const canvas = renderer.domElement
    Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' })
    canvas.setAttribute('aria-hidden', 'true')
    container.prepend(canvas)
    const geometry = new THREE.PlaneGeometry(2, 2)
    const camera = new THREE.Camera()
    const material = createLiquidMaterial()
    material.defines.PROTOTYPE_FILLED = 1
    material.defines.ORB_BLOOM_SOURCE = 1
    material.uniforms.orbPixelRatio.value = renderer.getPixelRatio()
    const scene = new THREE.Scene()
    scene.add(new THREE.Mesh(geometry, material))
    const discMaterial = material.clone()
    delete discMaterial.defines.ORB_BLOOM_SOURCE
    discMaterial.defines.ORB_HOVER_OUTLINE = 1
    discMaterial.uniforms = material.uniforms
    discMaterial.transparent = true
    discMaterial.premultipliedAlpha = true
    const discScene = new THREE.Scene()
    discScene.add(new THREE.Mesh(geometry, discMaterial))
    const discPass = new RenderPass(discScene, camera)
    discPass.clear = false
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })
    const composer = new EffectComposer(renderer, target)
    const renderPass = new RenderPass(scene, camera)
    const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), .8, .55, .8)
    configureOrbBloom(bloom)
    bloom.materialHighPassFilter.fragmentShader = bloom.materialHighPassFilter.fragmentShader.replace(
      'float v = luminance( texel.xyz );', 'float v = max( texel.r, max( texel.g, texel.b ) );',
    )
    const output = new OutputPass()
    composer.addPass(renderPass); composer.addPass(bloom)
    // Bloom is symmetric; the foreground disc must occlude its inward spill.
    composer.addPass(discPass); composer.addPass(output)
    const settings = { ...referenceSettings }
    let size = 0
    let dirty = true
    const unsubscribePlayback = usePlaybackStore.subscribe(() => { dirty = true })
    const resize = new ResizeObserver(() => {
      const outer = container.getBoundingClientRect()
      renderer.setSize(outer.width, outer.height, false)
      composer.setSize(outer.width, outer.height)
      size = outer.width
      dirty = true
    })
    resize.observe(container)
    let previous = performance.now()
    let seconds = 0
    const envelope = { intensity: 0, pulse: 0 }
    let highlight = 0
    let lastProps = live.current
    let lastHighlight = false
    let lastMeter = ''
    let lastEpoch = usePlaybackStore.getState().epoch
    const contextLost = (event: Event) => {
      event.preventDefault()
      setError('The graphics context was lost. Reload the page to resume.')
      renderer.setAnimationLoop(null)
    }
    canvas.addEventListener('webglcontextlost', contextLost)
    renderer.setAnimationLoop(now => {
      const elapsed = (now - previous) / 1000
      const delta = Math.min(elapsed, .05)
      previous = now
      if (document.hidden || size <= 0) return
      const current = live.current
      const reset = lastProps.reset !== current.reset
      const sourceChanged = lastProps.profile !== current.profile || lastProps.source !== current.source || lastProps.track !== current.track
      const resumed = lastProps.paused && !current.paused
      const stateChanged = lastProps.state !== current.state
      const intensityChanged = lastProps.source !== current.source || lastProps.track !== current.track || lastProps.intensity !== current.intensity
      if (reset) {
        seconds = 0; envelope.intensity = 0; envelope.pulse = 0; highlight = 0
      }
      const targetHighlight = current.hovered || current.state === 'highlighted'
      dirty ||= lastProps !== current || lastHighlight !== targetHighlight || !current.paused
      lastProps = current
      lastHighlight = targetHighlight
      if (!dirty) return
      if (!current.paused) seconds += delta
      const epoch = usePlaybackStore.getState().epoch
      let targetIntensity = current.source === 'automatic' ? demoIntensity(seconds) : current.intensity
      let targetAttack = 0
      if (current.source === 'music') {
        const sample = sampleBrightnessActivity(current.profile, current.track,
          listeningEngine.activityPosition(), usePlaybackStore.getState().status === 'playing', current.response)
        targetIntensity = sample.intensity
        targetAttack = sample.attack
      } else if (current.source === 'automatic') {
        targetAttack = risingAttack(targetIntensity, demoIntensity(Math.max(0, seconds - current.response.lookbackMs / 1000)))
      }
      const seeked = current.source === 'music' && epoch !== lastEpoch
      lastEpoch = epoch
      const discontinuity = reset || sourceChanged || seeked || resumed || stateChanged || elapsed > .25
      if (discontinuity) envelope.pulse = 0
      if (seeked || sourceChanged) envelope.intensity = targetIntensity
      // Pause holds both dynamics and accents; controls can still inspect a static level.
      if (!current.paused) {
        advanceBrightnessEnvelope(envelope, targetIntensity, discontinuity ? 0 : targetAttack, delta, current.response)
      } else if (reset || intensityChanged) {
        envelope.intensity = targetIntensity
        envelope.pulse = 0
      }
      const intensity = envelope.intensity
      const step = current.paused || current.hover.durationMs <= 0 ? 1 : delta * 1000 / current.hover.durationMs
      highlight = targetHighlight ? Math.min(1, highlight + step) : Math.max(0, highlight - step)
      const reading = `${Math.round(intensity * 100)}%`
      if (meter.current && reading !== lastMeter) { meter.current.value = reading; lastMeter = reading }
      applyOrbState(settings, current.settings, current.state, highlight, intensity)
      for (const key in settings) {
        const name = key as keyof OrbSettings
        if (name === 'color') (material.uniforms.color.value as THREE.Color).set(settings.color)
        else material.uniforms[name].value = settings[name]
      }
      const filled = current.filled
      const musical = current.state === 'playing' || current.state === 'selected' || current.state === 'dimmed'
        ? brightnessSignal(envelope, current.response) : 0
      const selection = current.state === 'selected' ? liquidOrbConfig.states.selected.brightnessMultiplier : 1
      material.uniforms.hoverAmount.value = highlight
      material.uniforms.hoverWidth.value = current.hover.width
      material.uniforms.hoverOpacity.value = current.hover.opacity
      const base = filled.brightness * selection
      const lift = musicalCoreLift(musical, filled) * (selection > 1 ? focusedCoreLiftScale : 1)
      // The reference is the previous settled overview hover, with no music.
      material.uniforms.fillBrightness.value = current.legacyHover ? 1.8 : base * (1 + lift)
      material.uniforms.fillTint.value = current.legacyHover ? 0 : coreTint(lift)
      material.uniforms.bloomEmission.value = current.legacyHover
        ? 3.24 : filledBloomEmission(base, musicalBloomLift(musical, filled), filled)
      // Scale the projected quad while keeping the bloom stage fixed.
      material.uniforms.halfExtent.value = liquidOrbConfig.prototype.viewExtent / (orbSizeScale(current.size) * current.zoom)
      bloom.strength = .1
      bloom.radius = current.legacyHover ? .2 : filled.bloomRadius
      bloom.threshold = current.legacyHover ? .8 : filled.bloomThreshold
      composer.render(0)
      dirty = false
    })
    return () => {
      renderer.setAnimationLoop(null)
      resize.disconnect()
      unsubscribePlayback()
      canvas.removeEventListener('webglcontextlost', contextLost)
      bloom.dispose(); discPass.dispose(); output.dispose(); renderPass.dispose(); composer.dispose()
      discMaterial.dispose(); material.dispose()
      geometry.dispose(); renderer.dispose(); canvas.remove()
    }
  }, [])

  const state = orbStates.find(state => state.id === props.state)!
  return <>
    <div ref={host} aria-label={`${liquidOrbConfig.prototype.sizes[props.size].label}, ${state.label} orb preview`} className="relative mx-auto aspect-square w-full max-w-[520px]" />
    <h2 className="mt-2 text-center text-sm">{state.label}</h2>
    <p className="mx-auto mt-2 max-w-72 text-center text-xs leading-relaxed text-slate-400">{props.state === 'highlighted' ? 'A white outline marks hover.' : state.description}</p>
    <p className="mt-6 text-center text-xs text-slate-400">Intensity: <output ref={meter} aria-live="off" className="tabular-nums">0%</output> · {props.paused ? 'Paused' : 'Running'} · {props.source === 'music' ? 'Music activity profile' : props.source === 'automatic' ? 'Automatic demo envelope' : 'Manual control'}</p>
    {error && <p role="alert" className="mt-4 text-sm text-amber-200">{error}</p>}
  </>
}
