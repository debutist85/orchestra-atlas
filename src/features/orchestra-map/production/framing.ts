import { mapComposition, type CameraComposition } from './compositions'
import { cinematicViewport, CINEMATIC_ASPECT_RATIO } from '../../atlas-composition/cinematic-viewport'
import { cameraFocus } from '../three/camera-focus'
import type { OrchestraPosition } from '../three/seating'
import { compositionDefaults, compositionRects, fitComposition, groupBounds, type Insets, type Rect } from '../utils/composition'
import type { NavigationState } from '../utils/navigation'

// Match the experimental transport's 3.3rem reservation at the default root size.
const playbackTouchTarget = 44
const playbackBottomMargin = 8.8

export function frameMap(
  width: number, height: number, fov: number, occupancy: number, nodes: OrchestraPosition[],
  selected: NonNullable<ReturnType<typeof groupBounds>>, navigation: NavigationState, deviceInsets: Insets = { left: 0, right: 0, top: 0, bottom: 0 },
  glowBounds = selected, cameraOverride?: CameraComposition,
) {
  const viewport = { x: 0, y: 0, width, height }
  const portrait = width <= height
  const camera = { ...mapComposition(navigation, portrait ? 'portrait' : 'landscape').camera, ...cameraOverride }
  const root = navigation.level === 'orchestra'
  const playbackHeight = Math.min(height - 1, playbackTouchTarget + playbackBottomMargin + deviceInsets.bottom)
  const playback = { x: 0, y: height - playbackHeight, width, height: playbackHeight }
  const fitViewport = portrait ? cinematicViewport(width, height) : cinematicViewport(width, playback.y)
  const virtual = { ...fitViewport, height: Math.min(fitViewport.height, playback.y),
    y: playback.y - Math.min(fitViewport.height, playback.y) }
  const rects = (frameHeight: number) => {
    const top = playback.y - frameHeight
    const side = Math.min((virtual.width - 1) / 2,
      Math.max(0, Math.max(deviceInsets.left, deviceInsets.right) - virtual.x))
    const insets = {
      left: side, right: side,
      top: Math.min(frameHeight - 1, Math.max(0, deviceInsets.top - top)),
      bottom: 0,
    }
    insets.bottom = Math.min(insets.bottom, frameHeight - insets.top - 1)
    return compositionRects(virtual.width, frameHeight, { settings: compositionDefaults, portrait, reserved: true, insets }, camera)
  }
  const { stage, padded, ensemble, placement } = rects(virtual.height)
  const preferredHeight = portrait ? virtual.height : Math.min(virtual.height, virtual.width / CINEMATIC_ASPECT_RATIO)
  const preferred = rects(preferredHeight)
  const availableHeight = preferred.safe.height
  const overview = cameraFocus(nodes, { level: 'orchestra' }, virtual.width / availableHeight, fov,
    virtual.width, availableHeight, occupancy)
  const overviewDistance = (overview.position.z - overview.center.z) * preferredHeight / availableHeight
  const maxZoom = root ? 1 : camera.maxZoom ?? compositionDefaults.maxZoom
  const zoomBasis = root ? 1 : compositionDefaults.selectionScale
  const selectionScale = Math.min(1, zoomBasis * camera.zoom)
  const mayExpand = preferredHeight < virtual.height - .02
  const fixed = mayExpand && fitComposition(glowBounds, preferred.stage, preferred.padded, fov, overviewDistance, maxZoom, selectionScale)
  // Use extra height to zoom while retaining selected nodes inside the safe area.
  const preferredDistance = fixed
    ? (fixed.position[2] - selected.depth) * virtual.height / preferredHeight * preferred.padded.height / padded.height
    : undefined
  const fit = fitComposition(glowBounds, stage, padded, fov, overviewDistance * virtual.height / preferredHeight,
    maxZoom, selectionScale, undefined, undefined, placement, preferredDistance)
  const shift = (rect: Rect) => ({ ...rect, x: rect.x + virtual.x, y: rect.y + virtual.y })
  // Translate the planar camera so the virtual center projects at its viewport position.
  const renderFov = 2 * Math.atan(Math.tan(fov * Math.PI / 360) * height / virtual.height) * 180 / Math.PI
  const pixelsPerWorldUnit = virtual.height / (2 * Math.tan(fov * Math.PI / 360) * (fit.position[2] - glowBounds.depth))
  const offsetY = (virtual.y + virtual.height / 2 - height / 2) / pixelsPerWorldUnit
  fit.position[1] += offsetY
  fit.center[1] += offsetY
  const calibration = import.meta.env.DEV ? {
    camera, glowBounds, zoomBasis,
    distanceNumerator: (preferredDistance ?? fit.position[2] - glowBounds.depth) * selectionScale,
    minimumDistance: preferredDistance === undefined ? .2 : Math.max(.2,
      (glowBounds.right - glowBounds.left) * pixelsPerWorldUnit * (fit.position[2] - glowBounds.depth) / padded.width,
      (glowBounds.top - glowBounds.bottom) * pixelsPerWorldUnit * (fit.position[2] - glowBounds.depth) / padded.height),
  } : undefined
  return { calibration, viewport, virtual, safe: shift(placement?.limits ?? padded), selected, navigation, renderFov,
    ensemble: shift(ensemble), playback,
    mirroredEnsemble: portrait ? null : { ...ensemble, x: width - virtual.x - ensemble.x - ensemble.width, y: virtual.y + ensemble.y },
    position: fit.position, center: fit.center, bounds: shift(fit.bounds) }
}

export type MapFrame = ReturnType<typeof frameMap>
