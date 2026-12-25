import type { CssPixelRect } from '../../../domain/orchestra'
import type { InspectorLayout } from '../inspector-contract'

export function inspectorFrame(width: number, height: number, safe: InspectorLayout['safeArea'], playback: number): CssPixelRect {
  const left = Math.min(width - 1, Math.max(0, safe?.left ?? 0))
  const top = Math.min(height - 1, Math.max(0, safe?.top ?? 0))
  return {
    left, top,
    width: Math.max(1, width - left - (safe?.right ?? 0)),
    height: Math.max(1, height - top - Math.max(playback, safe?.bottom ?? 0)),
  }
}
