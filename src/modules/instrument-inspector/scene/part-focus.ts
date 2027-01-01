import * as THREE from 'three'
import gsap from 'gsap'

import type { CameraPreset } from '../content/anatomy-camera'
import { anatomySpotlightDefaults, instrumentExplorerConfig } from '../config'
import type { CameraRig } from '../typography/label-travel'
import type { CssPixelRect } from '../../../domain/orchestra'
import type { HotspotComposition } from '../composition/hotspot-compositions'
import { placeHotspot } from '../composition/hotspot-placement'
import { projectToScreen } from './anchor-projection'
import type { InstrumentStage, Orientation } from './instrument-stage'
import type { Marker, Markers } from './markers'
import type { ModelFraming } from './model-framing'

type OverviewPose = {
  position: THREE.Vector3
  target: THREE.Vector3
  shift: { x: number; y: number }
}

type Options = {
  stage: InstrumentStage
  framing: ModelFraming
  markers: Markers
  rig: CameraRig
  // The vignette that darkens everything but the focused part.
  spotlight: HTMLElement | null
  // Debug mode keeps orbit/zoom live while focused, so a previewed hotspot
  // view can be fine-tuned and re-captured in place.
  orbitWhileFocused: boolean
  compositionFor: (marker: Marker, orientation: Orientation) => HotspotComposition
  toRuntimeCamera: (pose: CameraPreset) => CameraPreset
  toCanonicalCamera: (pose: CameraPreset) => CameraPreset
  referenceFrame: () => CssPixelRect
  orientation: () => Orientation
  placeDescription: (position: HotspotComposition['description']) => void
  captureOverviewReturn: (pose: OverviewPose) => () => OverviewPose
  onOverviewReturn?: () => void
  onFocusStart: (partId: string) => void
  onPresentation: (progress: number) => void
}

// No authored preset for a part falls back to an automatic close-up: keep
// the direction the visitor is already viewing from and move closer.
const FOCUS_DISTANCE_FRACTION = 0.22

// Camera focus on one part (anatomy anchor or hotspot) and the return to
// the general view — a sibling mechanism to experience-motion.ts's
// map<->explore DOM choreography, not an extension of it (that class only
// knows the two top-level stage modes). Killing any in-flight tween before
// starting a new one handles rapid re-selection and Back-during-transition
// without stacked timelines or inconsistent state.
export function createPartFocus({ stage, framing, markers, rig, spotlight, orbitWhileFocused, compositionFor, toRuntimeCamera, toCanonicalCamera, referenceFrame, orientation, placeDescription, captureOverviewReturn, onOverviewReturn, onFocusStart, onPresentation }: Options) {
  const { camera, controls } = stage
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const worldPosition = new THREE.Vector3()
  // resize/re-frame read this to know whether the general framing owns the
  // camera right now or a focused part does.
  let focusedPartId: string | null = null
  let focusTimeline: gsap.core.Timeline | undefined
  let cameraStart = 0
  let overviewSnapshot: { pose: OverviewPose; destination: () => OverviewPose } | undefined
  // Retain the last anchor during the return tween so the light follows it
  // all the way out, independent of marker occlusion and React mounting.
  let spotlightPartId: string | null = null
  const spotlightState = { opacity: 0 }
  const probe = camera.clone()
  const probeDirection = new THREE.Vector3()
  const shift = { x: 0, y: 0 }
  let active: {
    marker: Marker
    profile: Orientation
    composition: HotspotComposition
    position: THREE.Vector3
    target: THREE.Vector3
    frame: CssPixelRect
    offset?: ReturnType<typeof placeHotspot>
    duration?: number
  } | undefined
  let spotlightGeometry: { x: number; y: number; radius: number } | undefined

  const resolveOffset = (current: NonNullable<typeof active>) => {
    const { width, height } = stage.size()
    probe.position.copy(current.position)
    probe.lookAt(current.target)
    probe.zoom = camera.zoom
    probe.setViewOffset(width, height, 0, 0, width, height)
    probe.updateMatrixWorld()
    current.marker.object.getWorldPosition(worldPosition)
    probe.getWorldDirection(probeDirection)
    const depth = worldPosition.dot(probeDirection) - probe.position.dot(probeDirection)
    const point = depth > camera.near ? projectToScreen(worldPosition, probe, { width, height }) : undefined
    current.offset = placeHotspot(current.frame, point, current.composition.position)
    shift.x = -current.offset.resolved.x
    shift.y = -current.offset.resolved.y
  }
  const resolve = (marker: Marker) => {
    const profile = orientation()
    const composition = compositionFor(marker, profile)
    const pose = composition.camera && toRuntimeCamera(composition.camera)
    const previous = overviewSnapshot!.pose
    marker.object.getWorldPosition(worldPosition)
    const target = pose ? new THREE.Vector3(...pose.target) : worldPosition.clone()
    const position = pose ? new THREE.Vector3(...pose.position)
      : target.clone().addScaledVector(previous.position.clone().sub(previous.target), FOCUS_DISTANCE_FRACTION)
    active = { marker, profile, composition, position, target, frame: referenceFrame(), duration: pose?.duration }
    resolveOffset(active)
    placeDescription(composition.description)
    rig.focus = target.clone()
    return active
  }

  const writeSpotlight = () => {
    if (!spotlight || !spotlightPartId) return
    const anchor = markers.find(spotlightPartId)
    if (!anchor) return
    const { width, height } = stage.size()
    const size = Math.min(width, height)
    if (!size) return
    const config = anatomySpotlightDefaults
    anchor.object.getWorldPosition(worldPosition)
    const { x, y } = projectToScreen(worldPosition, camera, { width, height })
    const radius = Math.max(1, config.radius * size)
    const clear = (1 - THREE.MathUtils.clamp(config.softness, 0, 1)) * 100
    const darkness = THREE.MathUtils.clamp(config.darkness, 0, 1)
    spotlight.style.background = `radial-gradient(circle ${radius}px at ${x}px ${y}px, transparent ${clear}%, rgb(0 0 0 / ${darkness * 0.12}) ${clear + (100 - clear) * 0.35}%, rgb(0 0 0 / ${darkness * 0.5}) ${clear + (100 - clear) * 0.68}%, rgb(0 0 0 / ${darkness}) 100%)`
    spotlight.style.opacity = String(spotlightState.opacity)
    spotlightGeometry ??= { x, y, radius }
    spotlightGeometry.x = x
    spotlightGeometry.y = y
    spotlightGeometry.radius = radius
  }

  const tweenCamera = (
    position: THREE.Vector3,
    target: THREE.Vector3,
    shift: { x: number; y: number },
    instant: boolean,
    duration: number = instrumentExplorerConfig.focus.duration,
    onComplete?: () => void,
    delay = 0,
  ) => {
    focusTimeline?.kill()
    focusTimeline = undefined
    cameraStart = 0
    const landCamera = () => {
      const damping = controls.enableDamping
      controls.enableDamping = false
      controls.update()
      camera.position.copy(position)
      controls.target.copy(target)
      Object.assign(framing.viewShift, shift)
      framing.applyViewShift()
      controls.update()
      controls.enableDamping = damping
      camera.updateMatrixWorld()
    }
    if (instant || reducedMotion.matches) {
      landCamera()
      spotlightState.opacity = focusedPartId ? 1 : 0
      writeSpotlight()
      onPresentation(spotlightState.opacity)
      stage.requestRender()
      onComplete?.()
      return
    }
    const startShift = { ...framing.viewShift }
    const travel = { progress: 0 }
    // Place all tracks at the same offset so a delayed entry owns the
    // camera without advancing projection or the anatomical reveal.
    const timeline = gsap.timeline({
      onUpdate: () => {
        if (timeline.time() < delay) return
        framing.viewShift.x = THREE.MathUtils.lerp(startShift.x, shift.x, travel.progress)
        framing.viewShift.y = THREE.MathUtils.lerp(startShift.y, shift.y, travel.progress)
        framing.applyViewShift()
        controls.update()
        onPresentation(spotlightState.opacity)
        stage.requestRender()
      },
      onComplete: () => {
        landCamera()
        stage.requestRender()
        onComplete?.()
      },
    })
    timeline.to(camera.position, { x: position.x, y: position.y, z: position.z, duration, ease: 'power2.inOut' }, delay)
    timeline.to(controls.target, { x: target.x, y: target.y, z: target.z, duration, ease: 'power2.inOut' }, delay)
    timeline.to(spotlightState, { opacity: focusedPartId ? 1 : 0, duration, ease: 'power2.inOut' }, delay)
    timeline.to(travel, { progress: 1, duration, ease: 'power2.inOut' }, delay)
    focusTimeline = timeline
    cameraStart = delay
  }

  const entryDelayRemaining = () => focusTimeline ? Math.max(0, cameraStart - focusTimeline.time()) : 0

  const apply = (partId: string | null, instant: boolean, delay = 0) => {
    if (partId === null) {
      if (!overviewSnapshot) return
      focusedPartId = null
      active = undefined
      controls.enabled = false
      // Re-enable orbiting only once the zoom-out has actually finished —
      // not the instant Back is pressed — so the visitor can't start
      // dragging mid-animation.
      const landed = () => {
        // The return tween is over; drop it so the deferred re-frame below
        // isn't deferred again.
        focusTimeline = undefined
        overviewSnapshot = undefined
        controls.enabled = true
        spotlightState.opacity = 0
        writeSpotlight()
        onPresentation(0)
        spotlightPartId = null
        spotlightGeometry = undefined
        if (onOverviewReturn) onOverviewReturn()
        else framing.flushPendingReframe()
      }
      const { position, target, shift } = overviewSnapshot.destination()
      tweenCamera(position, target, shift, instant || entryDelayRemaining() > 0, undefined, landed)
      return
    }
    const anchor = markers.find(partId)
    if (!anchor) return
    focusedPartId = partId
    if (!overviewSnapshot) {
      const pose = { position: camera.position.clone(), target: controls.target.clone(), shift: { ...framing.viewShift } }
      overviewSnapshot = { pose, destination: captureOverviewReturn(pose) }
      // Clear any outstanding damping without advancing the captured pose.
      const damping = controls.enableDamping
      controls.enableDamping = false
      controls.update()
      camera.position.copy(pose.position)
      controls.target.copy(pose.target)
      controls.update()
      controls.enableDamping = damping
    }
    // Disabled from the moment the zoom-in starts (not just once framed) —
    // the curated composition isn't meant to be nudged mid-flight either.
    controls.enabled = orbitWhileFocused
    onFocusStart(partId)
    spotlightPartId = partId
    const current = resolve(anchor)
    tweenCamera(current.position, current.target, shift, instant, current.duration, undefined, delay)
  }

  const cameraMatches = (position: THREE.Vector3, target: THREE.Vector3) =>
    camera.position.distanceToSquared(position) < 1e-18 && controls.target.distanceToSquared(target) < 1e-18

  const reframe = (refreshComposition = false) => {
    if (!active) {
      if (!refreshComposition && overviewSnapshot) apply(null, false)
      return
    }
    if (refreshComposition || active.profile !== orientation()) {
      if (active.profile === orientation()) {
        const next = compositionFor(active.marker, active.profile)
        const previous = active.composition
        const camera = next.camera
        const before = previous.camera
        const sameCamera = camera === before || (camera && before && camera.duration === before.duration
          && camera.position.every((value, i) => value === before.position[i])
          && camera.target.every((value, i) => value === before.target[i]))
        const samePosition = (next.position?.[0] ?? 0) === (previous.position?.[0] ?? 0)
          && (next.position?.[1] ?? 0) === (previous.position?.[1] ?? 0)
        const cameraAtDestination = cameraMatches(active.position, active.target)
        if (sameCamera && samePosition && (cameraAtDestination || focusTimeline?.isActive() || entryDelayRemaining() > 0)) {
          active.composition = next
          placeDescription(next.description)
          return
        }
      }
      // Keep the entry fade in flight if the viewport rotates during entry.
      const remaining = entryDelayRemaining()
      const moving = remaining > 0 || (focusTimeline?.isActive() ?? false)
      const current = resolve(active.marker)
      tweenCamera(current.position, current.target, shift, !moving, current.duration, undefined, remaining)
    } else {
      active.frame = referenceFrame()
      resolveOffset(active)
      if (!focusTimeline?.isActive() && entryDelayRemaining() === 0) Object.assign(framing.viewShift, shift)
      placeDescription(active.composition.description)
    }
  }

  const geometry = () => {
    if (!active) return
    const runtimeCamera = { position: camera.position.toArray(), target: controls.target.toArray() }
    return {
      ready: !focusTimeline?.isActive() && spotlightState.opacity >= .999,
      id: active.marker.id,
      profile: active.profile,
      viewport: stage.size(),
      frame: active.frame,
      composition: active.composition,
      offset: active.offset!,
      runtimeCamera,
      canonicalCamera: toCanonicalCamera(runtimeCamera),
      projectedAnchor: spotlightGeometry && { x: spotlightGeometry.x, y: spotlightGeometry.y },
      spotlight: spotlightGeometry && { ...spotlightGeometry },
    }
  }

  return {
    apply,
    reframe,
    geometry,
    focusedPartId: () => focusedPartId,
    ownsCamera: () => overviewSnapshot !== undefined,
    writeSpotlight,
    cancelPendingEntry() {
      if (entryDelayRemaining() > 0) apply(null, true)
    },
    dispose() {
      focusTimeline?.kill()
      overviewSnapshot = undefined
      onPresentation(0)
    },
  }
}
