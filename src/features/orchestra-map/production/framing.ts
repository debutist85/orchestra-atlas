import { cinematicViewport, CINEMATIC_ASPECT_RATIO } from '../../atlas-composition/cinematic-viewport'
import { cameraFocus } from '../three/camera-focus'
import type { OrchestraPosition } from '../three/seating'
import { compositionDefaults, compositionRects, fitComposition, groupBounds, type Insets, type Rect } from '../utils/composition'
import type { NavigationState } from '../utils/navigation'

// Match the experimental transport's 3.3rem reservation at the default root size.
export const mapReservations: Insets = { left: 0, right: 0, top: 0, bottom: 52.8 }

export function frameMap(
  width: number, height: number, fov: number, occupancy: number, nodes: OrchestraPosition[],
  selected: NonNullable<ReturnType<typeof groupBounds>>, navigation: NavigationState, insets = mapReservations,
) {
  const viewport = { x: 0, y: 0, width, height }
  const virtual = cinematicViewport(width, height)
  const portrait = width <= height
  const root = navigation.level === 'orchestra'
  const composition = { settings: compositionDefaults, portrait, reserved: !root, insets }
  const { stage, padded, ensemble, safe } = compositionRects(virtual.width, virtual.height, composition)
  const preferredHeight = portrait ? virtual.height : Math.min(virtual.height, virtual.width / CINEMATIC_ASPECT_RATIO)
  const availableHeight = Math.max(1, preferredHeight - insets.bottom)
  const overview = cameraFocus(nodes, { level: 'orchestra' }, virtual.width / availableHeight, fov,
    virtual.width, availableHeight, occupancy)
  const overviewDistance = (overview.position.z - overview.center.z) * preferredHeight / availableHeight
  const maxZoom = root ? 1 : compositionDefaults.maxZoom
  const selectionScale = root ? 1 : compositionDefaults.selectionScale
  const mayExpand = preferredHeight < virtual.height - .02
  const preferred = mayExpand && compositionRects(virtual.width, preferredHeight, composition)
  const fixed = preferred && fitComposition(selected, preferred.stage, preferred.padded, fov, overviewDistance, maxZoom, selectionScale)
  // Use extra height to zoom while retaining selected nodes inside the safe area.
  const preferredDistance = fixed && preferred
    ? (fixed.position[2] - selected.depth) * virtual.height / preferredHeight * preferred.padded.height / padded.height
    : undefined
  const fit = fitComposition(selected, stage, padded, fov, overviewDistance * virtual.height / preferredHeight,
    maxZoom, selectionScale, undefined, undefined, undefined, preferredDistance)
  const shift = (rect: Rect) => ({ ...rect, x: rect.x + virtual.x, y: rect.y + virtual.y })
  // The actual projection uses the same focal pixels as the centered virtual frame.
  const renderFov = 2 * Math.atan(Math.tan(fov * Math.PI / 360) * height / virtual.height) * 180 / Math.PI
  return { viewport, virtual, safe: shift(padded), selected, navigation, renderFov,
    ensemble: shift(ensemble), playback: shift({ x: 0, y: safe.y + safe.height, width: stage.width, height: stage.height - safe.y - safe.height }),
    position: fit.position, center: fit.center, bounds: shift(fit.bounds) }
}

export type MapFrame = ReturnType<typeof frameMap>
