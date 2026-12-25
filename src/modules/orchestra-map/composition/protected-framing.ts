import { compositionCamera } from '../art-direction/space'
import { anchorPoint } from '../art-direction/typography'
import type { Rect } from './composition'
import { mapComposition } from './compositions'
import type { MapFrame } from './framing'

type CameraPosition = { x: number; y: number; z: number }

export function contentProjection(frame: MapFrame, camera: CameraPosition) {
  const { selected: group } = frame
  const width = group.right - group.left, height = group.top - group.bottom
  const unit = Math.max(width, height)
  const { scale, translation } = compositionCamera(frame.viewport, frame.renderFov, camera, group.depth)
  const { content } = mapComposition(frame.navigation, frame.viewport.width > frame.viewport.height ? 'landscape' : 'portrait')
  const anchor = anchorPoint({ x: group.left, y: -group.top, width, height }, content.targetPoint)
  return {
    x: (anchor.x + content.x * unit) * scale + translation.x + (frame.captionOffset?.x ?? 0),
    y: (anchor.y + content.y * unit) * scale + translation.y + (frame.captionOffset?.y ?? 0),
    unitPixels: unit * scale, content,
  }
}

export function protectedRects(frame: MapFrame, camera: CameraPosition,
  projectedCaption?: ReturnType<typeof contentProjection>,
) {
  const group = frame.glowBounds
  const { scale, translation } = compositionCamera(frame.viewport, frame.renderFov, camera, group.depth)
  const nodes = { x: group.left * scale + translation.x, y: -group.top * scale + translation.y,
    width: (group.right - group.left) * scale, height: (group.top - group.bottom) * scale }
  if (!frame.captionSize) return { nodes, caption: undefined }
  const { x, y, content } = projectedCaption ?? contentProjection(frame, camera)
  const anchor = anchorPoint({ x: 0, y: 0, ...frame.captionSize }, content.elementPoint)
  return { nodes, caption: { ...frame.captionSize, x: x - anchor.x, y: y - anchor.y } }
}

export function inside(rect: Rect, area: Rect, tolerance = .1) {
  return rect.x >= area.x - tolerance && rect.y >= area.y - tolerance &&
    rect.x + rect.width <= area.x + area.width + tolerance && rect.y + rect.height <= area.y + area.height + tolerance
}

export function overlaps(a: Rect, b: Rect) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max))
const gap = 4

function placeIn(rect: Rect, area: Rect): Rect {
  return { ...rect, x: clamp(rect.x, area.x, area.x + area.width - rect.width),
    y: clamp(rect.y, area.y, area.y + area.height - rect.height) }
}

function captionBeside(caption: Rect, nodes: Rect, safe: Rect, clearance = gap) {
  const fitted = placeIn(caption, safe)
  if (!overlaps(fitted, nodes)) return fitted
  const bottom = nodes.y + nodes.height + clearance, right = nodes.x + nodes.width + clearance
  const slots = [
    { ...safe, height: nodes.y - clearance - safe.y },
    { ...safe, y: bottom, height: safe.y + safe.height - bottom },
    { ...safe, width: nodes.x - clearance - safe.x },
    { ...safe, x: right, width: safe.x + safe.width - right },
  ]
  let best: Rect | undefined
  let distance = Infinity
  for (const slot of slots) {
    if (caption.width > slot.width + 1e-8 || caption.height > slot.height + 1e-8) continue
    const candidate = placeIn(caption, slot)
    const shift = Math.hypot(candidate.x - caption.x, candidate.y - caption.y)
    if (shift < distance) {
      best = candidate
      distance = shift
    }
  }
  return best
}

function leastOverlap(caption: Rect, nodes: Rect, safe: Rect) {
  const preferred = placeIn(caption, safe)
  const overlapArea = (rect: Rect) =>
    Math.max(0, Math.min(rect.x + rect.width, nodes.x + nodes.width) - Math.max(rect.x, nodes.x)) *
    Math.max(0, Math.min(rect.y + rect.height, nodes.y + nodes.height) - Math.max(rect.y, nodes.y))
  let best = preferred
  let area = overlapArea(best)
  let distance = Math.hypot(best.x - caption.x, best.y - caption.y)
  for (const x of [safe.x, preferred.x, safe.x + safe.width - caption.width]) {
    for (const y of [safe.y, preferred.y, safe.y + safe.height - caption.height]) {
      const candidate = { ...caption, x, y }
      const next = overlapArea(candidate)
      const shift = Math.hypot(x - caption.x, y - caption.y)
      if (next < area || (next === area && shift < distance)) {
        best = candidate
        area = next
        distance = shift
      }
    }
  }
  return best
}

export function fitProtectedComposition(frame: MapFrame) {
  if (!frame.captionSize) return
  frame.captionOffset = undefined
  frame.fitConstraint = undefined
  const [x, y, z] = frame.position
  const { safe } = frame
  const { nodes, caption } = protectedRects(frame, { x, y, z })
  if (!caption) return
  const fits = caption.width <= safe.width && caption.height <= safe.height
  const overlap = overlaps(nodes, caption)
  const authoredFits = inside(caption, safe) && !overlap
  const resolved = !fits ? undefined : authoredFits ? caption
    : captionBeside(caption, nodes, safe) ?? captionBeside(caption, nodes, safe, 0)
  const destination = resolved || (fits ? leastOverlap(caption, nodes, safe) : placeIn(caption, safe))
  const valid = Boolean(resolved) && inside(nodes, safe)
  const reason = !fits ? 'Caption exceeds the safe area at its readable size'
    : !resolved ? 'Safe area cannot separate the caption from the active nodes'
    : !valid ? 'Active nodes exceed safe framing'
    : destination === caption ? 'Authored composition fits'
    : overlap ? 'Caption avoids active nodes' : 'Caption fits safe frame'
  if (destination.x !== caption.x || destination.y !== caption.y) {
    frame.captionOffset = { x: destination.x - caption.x, y: destination.y - caption.y }
  }
  if (!valid) frame.fitConstraint = reason
  if (import.meta.env.DEV) frame.adaptiveFraming = { preferred: caption, resolved: destination, nodes, reason, valid }
}
