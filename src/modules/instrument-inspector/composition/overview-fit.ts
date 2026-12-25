import { Matrix4, Mesh, Vector3, type Object3D } from 'three'
import { centeredModelPosition, type ModelPosition } from './definitions'
import type { CssPixelRect } from '../../../domain/orchestra'

export const framingFill = 0.94

export { inspectorFrame } from './frame'

/** Cache visible static vertices once in the established, centered model pose. */
export function overviewVertices(model: Object3D, basis?: Matrix4) {
  model.updateMatrixWorld(true)
  const parts: Mesh[] = []
  let count = 0
  model.traverseVisible(object => {
    const mesh = object as Mesh
    const positions = mesh.isMesh && mesh.geometry.getAttribute('position')
    if (!positions || (Array.isArray(mesh.material) ? !mesh.material.some(material => material.visible) : !mesh.material.visible)) return
    parts.push(mesh)
    count += positions.count
  })
  const points = new Float32Array(count * 3)
  const point = new Vector3()
  const transform = new Matrix4()
  let offset = 0
  for (const mesh of parts) {
    if (basis) transform.multiplyMatrices(basis, mesh.matrixWorld)
    else transform.copy(mesh.matrixWorld)
    const positions = mesh.geometry.getAttribute('position')
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(transform).toArray(points, offset)
      offset += 3
    }
  }
  return points
}

function perspectiveBounds(points: Float32Array, distance: number, focal: number, stride: number) {
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity
  for (let i = 0; i < points.length; i += stride) {
    const factor = focal / (distance - points[i + 2])
    const x = points[i] * factor
    const y = -points[i + 1] * factor
    if (x < left) left = x
    if (x > right) right = x
    if (y < top) top = y
    if (y > bottom) bottom = y
  }
  return { left, top, width: right - left, height: bottom - top }
}

/** Camera-basis vertices relative to the stable orbit pivot. Focal length is in CSS pixels. */
export function fitOverview(points: Float32Array, frame: CssPixelRect, focal: number, near: number, scale: number) {
  if (!points.length) return undefined
  let front = -Infinity
  let back = Infinity
  let extent = 0
  for (let i = 0; i < points.length; i += 3) {
    front = Math.max(front, points[i + 2])
    back = Math.min(back, points[i + 2])
    extent = Math.max(extent, Math.abs(points[i]), Math.abs(points[i + 1]))
  }
  const width = frame.width * framingFill * scale
  const height = frame.height * framingFill * scale
  const minimum = Math.max(near, front + near * 1.01)
  let low = minimum
  let high = minimum + 2 * extent * focal / Math.min(width, height)
  const stride = 3 * Math.max(1, Math.floor(points.length / (3 * 12000)))
  for (let step = 0; step < 19; step++) {
    const distance = (low + high) / 2
    const bounds = perspectiveBounds(points, distance, focal, stride)
    if (bounds.width <= width && bounds.height <= height) high = distance
    else low = distance
  }
  let distance = high
  let bounds = perspectiveBounds(points, distance, focal, 3)
  // A small accessory or extreme vertex can fall between samples. If it does,
  // tighten the bracket using all vertices before publishing the composition.
  if (bounds.width > width || bounds.height > height) {
    low = distance
    high = minimum + 2 * extent * focal / Math.min(width, height)
    if (bounds.left <= 0 && bounds.left + bounds.width >= 0
      && bounds.top <= 0 && bounds.top + bounds.height >= 0) {
      // If the pivot lies between the extremes on both axes, the farthest
      // vertex's shrink factor bounds how much extra distance we need.
      const excess = Math.max(bounds.width / width, bounds.height / height) - 1
      high = Math.min(high, distance + (distance - back) * excess * 1.001)
    }
    for (let step = 0; step < 19 && high - low > high * 0.00001; step++) {
      const probe = (low + high) / 2
      const measured = perspectiveBounds(points, probe, focal, 3)
      if (measured.width <= width && measured.height <= height) high = probe
      else low = probe
    }
    distance = high
    bounds = perspectiveBounds(points, distance, focal, 3)
  }
  const left = frame.left + (frame.width - bounds.width) / 2
  const top = frame.top + (frame.height - bounds.height) / 2
  return { distance, bounds: { ...bounds, left, top }, offset: { x: left - bounds.left, y: top - bounds.top } }
}

/** Resolve placement after fitting, so translation cannot affect perspective or size. */
export function resolveModelPosition(frame: CssPixelRect, bounds: CssPixelRect, position: ModelPosition = centeredModelPosition) {
  const preferred = { x: position[0] * frame.width, y: position[1] * frame.height }
  const freedom = { x: Math.max(0, (frame.width - bounds.width) / 2), y: Math.max(0, (frame.height - bounds.height) / 2) }
  const constrain = (value: number, limit: number) => Math.max(-limit, Math.min(value, limit))
  const resolved = { x: constrain(preferred.x, freedom.x), y: constrain(preferred.y, freedom.y) }
  return { preferred, resolved, freedom }
}
