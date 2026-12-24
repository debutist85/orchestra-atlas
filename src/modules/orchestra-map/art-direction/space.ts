import type { groupBounds, Rect } from '../composition/composition'
import type { Orientation } from './model'

// CSS lays out text in design pixels, then the whole composition projects
// through the camera. One design unit spans the longer side of the group.
export const designUnit = 400
export const referenceViewport = (orientation: Orientation) => orientation === 'portrait'
  ? { width: 390, height: 844 } : { width: 1440, height: 900 }

export function designLength(value: string, orientation: Orientation) {
  const { width, height } = referenceViewport(orientation)
  const units: Record<string, number> = { vw: width, vh: height, vmin: Math.min(width, height), vmax: Math.max(width, height) }
  return value.replace(/(-?[\d.]+)(vmin|vmax|vw|vh)\b/g, (_, amount, unit) => `${Number(amount) * units[unit] / 100}px`)
}

export function compositionSpace(world: NonNullable<ReturnType<typeof groupBounds>>) {
  const width = world.right - world.left, height = world.top - world.bottom
  const unit = Math.max(width, height)
  const worldPerPixel = unit / designUnit
  const group = { x: 0, y: 0, width: width / worldPerPixel, height: height / worldPerPixel }
  const toWorld = (rect: Rect) => ({
    x: world.left + rect.x * worldPerPixel, y: world.top - rect.y * worldPerPixel,
    width: rect.width * worldPerPixel, height: rect.height * worldPerPixel,
  })
  return { world, unit, worldPerPixel, group, toWorld }
}

export function compositionCamera(viewport: { width: number; height: number }, fov: number,
  position: { x: number; y: number; z: number }, depth: number) {
  const scale = viewport.height / (2 * Math.tan(fov * Math.PI / 360) * (position.z - depth))
  const translation = { x: viewport.width / 2 - position.x * scale, y: viewport.height / 2 + position.y * scale }
  return { scale, translation }
}
