import { MathUtils, type Quaternion, Vector3 } from 'three'
import type { CssPixelRect } from '../../../domain/orchestra'
import type { CameraPreset } from '../content/anatomy-camera'
import type { CaptionAnchor, ModelPosition } from './definitions'

export function rotateCameraPose(pose: CameraPreset, rotation: Quaternion): CameraPreset {
  return {
    ...pose,
    position: new Vector3(...pose.position).applyQuaternion(rotation).toArray(),
    target: new Vector3(...pose.target).applyQuaternion(rotation).toArray(),
  }
}

export function placeHotspot(frame: CssPixelRect, anchor: { x: number; y: number } | undefined, position?: ModelPosition) {
  const preferred = { x: (position?.[0] ?? 0) * frame.width, y: (position?.[1] ?? 0) * frame.height }
  if (!anchor) return { preferred, resolved: preferred }
  return {
    preferred,
    resolved: {
      x: MathUtils.clamp(anchor.x + preferred.x, frame.left, frame.left + frame.width) - anchor.x,
      y: MathUtils.clamp(anchor.y + preferred.y, frame.top, frame.top + frame.height) - anchor.y,
    },
  }
}

export function placeHotspotDescription(frame: CssPixelRect, size: { width: number; height: number }, position: CaptionAnchor) {
  const preferred = { x: frame.left + position[0] * frame.width, y: frame.top + position[1] * frame.height }
  const resolved = {
    x: MathUtils.clamp(preferred.x, frame.left, frame.left + Math.max(0, frame.width - size.width)),
    y: MathUtils.clamp(preferred.y, frame.top, frame.top + Math.max(0, frame.height - size.height)),
  }
  return { preferred, resolved }
}
