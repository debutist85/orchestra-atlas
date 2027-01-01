import type { ModelObservation } from '../../../lib/model-inspector/observation'
import { Euler, Matrix4, Quaternion, Vector3, MathUtils, type Object3D } from 'three'
import type { CameraPreset } from '../content/anatomy-camera'
import type { InspectorLayout, InspectorOverview } from '../inspector-contract'
import type { InstrumentStage } from '../scene/instrument-stage'
import { modelRadius } from '../scene/model-extent'
import { fitOverview, framingFill, overviewVertices, resolveModelPosition } from './overview-fit'
import { rotateCameraPose } from './hotspot-placement'
import { inspectorModelFrame } from './frame'
import { inspectorCompositionFor, type InspectorProfile, type ModelPosition } from './definitions'
import type { OrchestraInstrument } from '../../../domain/orchestra'

export function createInspectorOverview(stage: InstrumentStage, model: Object3D, id: OrchestraInstrument, initialCamera?: CameraPreset, observe?: ModelObservation) {
  observe?.('overview:start')
  const { camera } = stage
  const started = import.meta.env.DEV ? performance.now() : 0
  const basePosition = model.position.clone()
  const baseRotation = model.quaternion.clone()
  const direction = initialCamera
    ? new Vector3(...initialCamera.position).sub(new Vector3(...initialCamera.target)).normalize()
    : new Vector3(0, 0, 1)
  if (direction.lengthSq() === 0) direction.z = 1
  const basis = camera.clone()
  basis.position.copy(direction)
  basis.lookAt(0, 0, 0)
  const inverse = basis.quaternion.clone().invert()
  const points = overviewVertices(model, new Matrix4().makeRotationFromQuaternion(inverse))
  const preparationMs = import.meta.env.DEV ? performance.now() - started : 0
  observe?.('overview:end')
  const orbitRadius = modelRadius(points)
  let cameraPoints = points
  let posedPoints: typeof points | undefined
  const delta = new Quaternion()
  const euler = new Euler()
  const point = new Vector3()
  let previousRotation: readonly number[] | undefined
  let revision = 0

  let lastFit: { key: string; fit: NonNullable<ReturnType<typeof fitOverview>> } | undefined
  const place = (frame: InspectorOverview['frame'], fit: NonNullable<ReturnType<typeof fitOverview>>,
    width: number, height: number, position?: ModelPosition) => {
    const placement = resolveModelPosition(frame, fit.bounds, position)
    const { x, y } = placement.resolved
    return {
      placement,
      bounds: { ...fit.bounds, left: fit.bounds.left + x, top: fit.bounds.top + y },
      shift: { x: width / 2 - fit.offset.x - x, y: height / 2 - fit.offset.y - y },
    }
  }

  const profileFor = (layout: InspectorLayout): InspectorProfile => (import.meta.env.DEV ? layout.compositionPreview?.profile : undefined) ?? stage.orientation()
  return {
    profileFor,
    orbitRadius,
    resolve(layout: InspectorLayout, playback: number, safe: InspectorLayout['safeArea'], preserveModelRotation = false) {
      const { width, height } = stage.size()
      if (!width || !height) return
      observe?.('fit:start')
      const started = import.meta.env.DEV ? performance.now() : 0
      const profile = profileFor(layout)
      const composition = (import.meta.env.DEV ? layout.compositionPreview?.composition : undefined) ?? inspectorCompositionFor(id, profile)
      const rotation = preserveModelRotation ? previousRotation ?? composition.model.rotation : composition.model.rotation
      if (!previousRotation || rotation.some((angle, axis) => angle !== previousRotation?.[axis])) {
        euler.set(MathUtils.degToRad(rotation[0]), MathUtils.degToRad(rotation[1]), MathUtils.degToRad(rotation[2]), 'XYZ')
        const pose = new Quaternion().setFromEuler(euler)
        delta.copy(basis.quaternion).multiply(pose).multiply(inverse)
        model.position.copy(basePosition).applyQuaternion(delta)
        model.quaternion.copy(delta).multiply(baseRotation)
        model.updateMatrixWorld(true)
        cameraPoints = points
        if (rotation.some(angle => angle !== 0)) {
          cameraPoints = posedPoints ??= new Float32Array(points.length)
          for (let i = 0; i < points.length; i += 3) {
            point.fromArray(points, i).applyQuaternion(pose).toArray(cameraPoints, i)
          }
        }
        previousRotation = rotation
      }
      const frame = inspectorModelFrame(width, height, safe, playback)
      const focal = height / (2 * Math.tan(MathUtils.degToRad(camera.fov / 2)))
      const key = JSON.stringify([frame, focal, camera.near, rotation, composition.model.scale])
      const fit = lastFit?.key === key ? lastFit.fit : fitOverview(cameraPoints, frame, focal, camera.near, composition.model.scale)
      if (!fit) {
        observe?.('fit:end', { fitted: false })
        return
      }
      lastFit = { key, fit }
      const { placement, bounds, shift } = place(frame, fit, width, height, composition.model.position)
      const result: InspectorOverview = {
        revision: ++revision, profile, composition, frame, bounds, placement, distance: fit.distance,
        playback, width, height, ...(import.meta.env.DEV && { preparationMs, fitMs: performance.now() - started }),
      }
      observe?.('fit:end', { fitted: true, revision })
      return {
        result, position: direction.clone().multiplyScalar(fit.distance),
        shift,
      }
    },
    modelFromOrbit(current: InspectorOverview, zoomed: boolean) {
      // Express the camera-relative pose in the authored overview basis.
      const orbit = camera.quaternion.clone().invert().multiply(delta).multiply(basis.quaternion)
      const angles = new Euler().setFromQuaternion(orbit, 'XYZ')
      const degrees = (radians: number) => Math.round(MathUtils.radToDeg(radians) * 1000) / 1000
      let scale = current.composition.model.scale
      if (zoomed && points.length) {
        const distance = stage.controls.getDistance()
        const focal = current.height / (2 * Math.tan(MathUtils.degToRad(camera.fov / 2)))
        let left = Infinity, bottom = Infinity, right = -Infinity, top = -Infinity
        // This is a draft scale estimate. Reviewed overview fitting still
        // checks the full geometry, and wheel events keep this pass bounded.
        const stride = 3 * Math.max(1, Math.ceil(points.length / (3 * 12000)))
        for (let i = 0; i < points.length; i += stride) {
          point.fromArray(points, i).applyQuaternion(orbit)
          const depth = Math.max(camera.near, distance - point.z)
          const x = point.x * focal / depth, y = point.y * focal / depth
          left = Math.min(left, x); right = Math.max(right, x)
          bottom = Math.min(bottom, y); top = Math.max(top, y)
        }
        // The stored opening must fit. Native zoom can still crop the live view.
        const fill = Math.max((right - left) / current.frame.width, (top - bottom) / current.frame.height) / framingFill
        scale = Math.round(MathUtils.clamp(fill, .1, 1) * 1000) / 1000
      }
      return { ...current.composition.model, rotation: [degrees(angles.x), degrees(angles.y), degrees(angles.z)] as const, scale }
    },
    toRuntimeCamera(pose: CameraPreset) {
      return rotateCameraPose(pose, delta)
    },
    toCanonicalCamera(pose: CameraPreset) {
      return rotateCameraPose(pose, delta.clone().invert())
    },
  }
}
