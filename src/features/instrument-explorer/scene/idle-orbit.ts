import * as THREE from 'three'

import { instrumentExplorerConfig } from '../config'
import type { InstrumentStage } from './instrument-stage'

type IdleOrbitSettings = typeof instrumentExplorerConfig.idleOrbit

// Discovery is the visitor's, not an instrument's: once they have turned
// any instrument they know every one can be turned, so the affordance (sway
// and hint) retires on all of them for the rest of the session.
let discovered = false
export const rotationDiscovered = () => discovered
export const markRotationDiscovered = () => { discovered = true }

function rampWeight(elapsed: number, settings: IdleOrbitSettings) {
  const ramp = settings.rampSeconds > 0 ? Math.min(1, Math.max(0, elapsed / settings.rampSeconds)) : 1
  return ramp * ramp * (3 - 2 * ramp)
}

// Sweep the upper half of an ellipse in angular space, then retrace it.
// Oscillating the arc angle slows both axes to a stop at either end, avoiding
// the sharp vertical reversal that an absolute-value sine would introduce.
function arcAngle(elapsed: number, settings: IdleOrbitSettings) {
  return Math.PI / 2 * Math.sin(elapsed / Math.max(0.001, settings.periodSeconds) * Math.PI * 2)
}

export function idleOrbitOffset(elapsed: number, settings: IdleOrbitSettings) {
  return rampWeight(elapsed, settings) * THREE.MathUtils.degToRad(settings.amplitudeDeg) * Math.sin(arcAngle(elapsed, settings))
}

export function idleOrbitPolarOffset(elapsed: number, settings: IdleOrbitSettings) {
  // Smaller polar angles lift the camera; the arc stays above its base pose.
  return -rampWeight(elapsed, settings) * THREE.MathUtils.degToRad(settings.verticalAmplitudeDeg) * Math.cos(arcAngle(elapsed, settings))
}

// Sways the camera (OrbitControls orbits the camera, not the model) around
// its target along an upward arc, keeping its distance, through
// the stage's own render loop: hotspots, labels and parallax follow as they
// do for a drag. Stopping holds the current pose, so a drag takes over from
// exactly what is on screen.
export function createIdleOrbit(stage: InstrumentStage, settings: IdleOrbitSettings = instrumentExplorerConfig.idleOrbit) {
  const { camera, controls } = stage
  const spherical = new THREE.Spherical()
  const offset = new THREE.Vector3()
  let frame = 0
  let base = 0
  let basePolar = 0
  let startedAt = 0

  const tick = (now: number) => {
    offset.copy(camera.position).sub(controls.target)
    spherical.setFromVector3(offset)
    const elapsed = (now - startedAt) / 1000
    spherical.theta = base + idleOrbitOffset(elapsed, settings)
    spherical.phi = THREE.MathUtils.clamp(basePolar + idleOrbitPolarOffset(elapsed, settings), controls.minPolarAngle, controls.maxPolarAngle)
    spherical.makeSafe()
    offset.setFromSpherical(spherical)
    camera.position.copy(controls.target).add(offset)
    camera.lookAt(controls.target)
    stage.requestRender()
    frame = requestAnimationFrame(tick)
  }

  return {
    running: () => frame !== 0,
    start() {
      if (frame) return
      offset.copy(camera.position).sub(controls.target)
      base = spherical.setFromVector3(offset).theta
      basePolar = spherical.phi
      startedAt = performance.now()
      frame = requestAnimationFrame(tick)
    },
    stop() {
      cancelAnimationFrame(frame)
      frame = 0
    },
  }
}
