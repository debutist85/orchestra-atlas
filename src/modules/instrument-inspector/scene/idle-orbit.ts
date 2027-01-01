import * as THREE from 'three'

import { instrumentExplorerConfig } from '../config'
import type { InstrumentStage } from './instrument-stage'

type IdleOrbitSettings = typeof instrumentExplorerConfig.idleOrbit

function rampWeight(elapsed: number, settings: IdleOrbitSettings) {
  const ramp = settings.rampSeconds > 0 ? Math.min(1, Math.max(0, elapsed / settings.rampSeconds)) : 1
  return ramp * ramp * (3 - 2 * ramp)
}

function phase(elapsed: number, settings: IdleOrbitSettings) {
  return elapsed / settings.periodSeconds * Math.PI * 2
}

// Sways the camera around the orbit target at a fixed distance. The stage
// redraws the model and projects the markers from the sampled camera pose.
// Stopping holds the pose so a drag takes over from what is on screen.
export function createIdleOrbit(stage: Pick<InstrumentStage, 'camera' | 'controls' | 'setFrameMotion'>, settings: IdleOrbitSettings = instrumentExplorerConfig.idleOrbit) {
  const { camera, controls } = stage
  const spherical = new THREE.Spherical()
  const offset = new THREE.Vector3()
  const lastPosition = new THREE.Vector3()
  const lastTarget = new THREE.Vector3()
  let active = false
  let hasBase = false
  let baseYaw = 0
  let basePolar = 0
  let radius = 0
  let polarAmplitude = 0
  let phaseSeconds = 0
  let phaseAtStart = 0
  let yaw = 0
  let polar = 0
  let yawAtStart = 0
  let polarAtStart = 0
  let startedAt: number | undefined
  let nextSample = 0
  const interval = 1000 / settings.framesPerSecond
  const yawAmplitude = THREE.MathUtils.degToRad(settings.amplitudeDeg)

  const tick = (now: number) => {
    startedAt ??= now
    if (now < nextSample) return false
    const elapsed = (now - startedAt) / 1000
    nextSample = startedAt + (Math.floor((now - startedAt + 1e-6) / interval) + 1) * interval
    phaseSeconds = (phaseAtStart + elapsed) % settings.periodSeconds
    const angle = phase(phaseSeconds, settings)
    const weight = rampWeight(elapsed, settings)
    // On a passive resume, blend out of the held offset into the same
    // ellipse. Repeated hover or panel pauses cannot move its center.
    yaw = THREE.MathUtils.lerp(yawAtStart, yawAmplitude * Math.sin(angle), weight)
    polar = THREE.MathUtils.lerp(polarAtStart, -polarAmplitude * Math.cos(angle), weight)
    spherical.set(radius, basePolar + polar, baseYaw + yaw).makeSafe()
    offset.setFromSpherical(spherical)
    camera.position.copy(controls.target).add(offset)
    lastPosition.copy(camera.position)
    return true
  }

  return {
    running: () => active,
    start() {
      if (active || !settings.enabled) return
      const tolerance = 1e-12 * radius * radius
      if (!hasBase || camera.position.distanceToSquared(lastPosition) > tolerance
        || controls.target.distanceToSquared(lastTarget) > tolerance) {
        spherical.setFromVector3(offset.copy(camera.position).sub(controls.target))
        baseYaw = spherical.theta
        basePolar = spherical.phi
        radius = spherical.radius
        lastTarget.copy(controls.target)
        // Keep the ellipse centered by reducing vertical travel uniformly
        // near either OrbitControls polar limit.
        polarAmplitude = Math.max(0, Math.min(THREE.MathUtils.degToRad(settings.verticalAmplitudeDeg),
          basePolar - controls.minPolarAngle, controls.maxPolarAngle - basePolar))
        yaw = polar = phaseSeconds = 0
        hasBase = true
      }
      phaseAtStart = phaseSeconds
      yawAtStart = yaw
      polarAtStart = polar
      startedAt = undefined
      nextSample = 0
      active = true
      stage.setFrameMotion(tick)
    },
    stop(resetBase = false) {
      if (resetBase) hasBase = false
      if (!active) return
      active = false
      stage.setFrameMotion()
    },
  }
}
