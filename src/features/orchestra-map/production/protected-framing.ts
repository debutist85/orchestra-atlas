import { compositionCamera } from '../art-direction/space'
import { anchorPoint, rectUnion } from '../art-direction/typography'
import type { Rect } from '../utils/composition'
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

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(min, max), Math.max(min, value))

export function fitProtectedComposition(frame: MapFrame) {
  if (!frame.captionSize) return
  const [x, y, z] = frame.position
  const { depth } = frame.selected
  const { safe } = frame
  if (frame.captionSize.width >= safe.width || frame.captionSize.height >= safe.height) {
    frame.fitConstraint = 'Caption exceeds the safe area at its readable size'
    return
  }
  const centerX = frame.viewport.width / 2, centerY = frame.viewport.height / 2
  const projectedCaption = contentProjection(frame, { x, y, z })
  const { nodes: authoredNodes, caption: authoredCaption } = protectedRects(frame, { x, y, z }, projectedCaption)
  if (!authoredCaption) return
  const atScale = (factor: number) => {
    const nodes = {
      x: centerX + (authoredNodes.x - centerX) * factor,
      y: centerY + (authoredNodes.y - centerY) * factor,
      width: authoredNodes.width * factor,
      height: authoredNodes.height * factor,
    }
    const caption = {
      ...authoredCaption,
      x: authoredCaption.x + (projectedCaption.x - centerX) * (factor - 1),
      y: authoredCaption.y + (projectedCaption.y - centerY) * (factor - 1),
    }
    return { nodes, caption, bounds: rectUnion([nodes, caption]) }
  }
  let factor = 1
  let layout = atScale(factor)
  if (inside(layout.bounds, safe) && !overlaps(layout.nodes, layout.caption)) return

  if (layout.bounds.width > safe.width || layout.bounds.height > safe.height) {
    // At zero scale the node bounds collapse into the caption anchor. The
    // envelope grows convexly from there, so bisection finds the largest fit.
    let low = 0, high = 1
    for (let step = 0; step < 20; step++) {
      const probe = (low + high) / 2
      const { bounds } = atScale(probe)
      if (bounds.width <= safe.width && bounds.height <= safe.height) low = probe
      else high = probe
    }
    factor = Math.max(low, 1e-6)
    layout = atScale(factor)
  }

  if (overlaps(layout.nodes, layout.caption)) {
    // Keep authored anchoring when it can separate the two boxes. Where it
    // cannot, choose the closest adjacent slot at the largest usable scale.
    const nodes = authoredNodes, caption = authoredCaption
    const gap = 4
    const vertical = Math.min(1, (safe.height - caption.height - gap) / nodes.height, safe.width / nodes.width)
    const horizontal = Math.min(1, (safe.width - caption.width - gap) / nodes.width, safe.height / nodes.height)
    if (Math.max(vertical, horizontal) <= 0) {
      frame.fitConstraint = 'Safe area cannot separate the caption from the active nodes'
      return
    }
    const useVertical = vertical >= horizontal
    factor = Math.max(1e-6, useVertical ? vertical : horizontal)
    layout = atScale(factor)
    const { nodes: n, caption: c } = layout
    const before = useVertical ? c.y + c.height / 2 < n.y + n.height / 2 : c.x + c.width / 2 < n.x + n.width / 2
    const dx = useVertical
      ? clamp(c.x, n.x + n.width - safe.width, n.x + safe.width - c.width) - c.x
      : before ? n.x - c.width - gap - c.x : n.x + n.width + gap - c.x
    const dy = useVertical
      ? before ? n.y - c.height - gap - c.y : n.y + n.height + gap - c.y
      : clamp(c.y, n.y + n.height - safe.height, n.y + safe.height - c.height) - c.y
    frame.captionOffset = { x: dx, y: dy }
    layout.bounds = rectUnion([n, { ...c, x: c.x + dx, y: c.y + dy }])
  }

  const scale = compositionCamera(frame.viewport, frame.renderFov, { x, y, z }, depth).scale * factor
  const { bounds } = layout
  const dx = clamp(0, safe.x - bounds.x, safe.x + safe.width - bounds.x - bounds.width)
  const dy = clamp(0, safe.y - bounds.y, safe.y + safe.height - bounds.y - bounds.height)
  frame.position = [x - dx / scale, y + dy / scale, depth + (z - depth) / factor]
  frame.center = [frame.position[0], frame.position[1], depth]
}
