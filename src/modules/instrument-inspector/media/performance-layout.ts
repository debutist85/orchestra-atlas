import type { CssPixelRect as ViewportRect } from '../../../domain/orchestra'

// Reserve a side gutter for an overlapping miniature in landscape.
// Portrait clearance is handled by the player’s vertical bounds.
export function minimapClearance(panel: ViewportRect, minimap: ViewportRect | null, gap: number) {
  if (!minimap || panel.width < panel.height) return 0
  const overlaps = minimap.left < panel.left + panel.width && minimap.left + minimap.width > panel.left
    && minimap.top < panel.top + panel.height && minimap.top + minimap.height > panel.top
  return overlaps ? minimap.left + minimap.width - panel.left + gap : 0
}

export function performanceFullscreen() {
  const doc = document as Document & { webkitFullscreenElement?: Element | null }
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement)
}
