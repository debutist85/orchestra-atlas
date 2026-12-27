import { mapComposition, type CameraComposition } from './compositions'
import { cinematicViewport, CINEMATIC_ASPECT_RATIO } from './cinematic-viewport'
import { cameraFocus } from '../rendering/camera-focus'
import type { OrchestraPosition } from '../rendering/seating'
import { compositionDefaults, compositionRects, fitComposition, groupBounds, type Insets, type Rect } from './composition'
import type { NavigationState } from '../navigation/navigation'

// Match the experimental transport's 3.3rem reservation at the default root size.
const playbackTouchTarget = 44
const playbackBottomMargin = 8.8
export const preferredPortraitAspectRatio = .7

export function frameMap(
  width: number, height: number, fov: number, occupancy: number, nodes: OrchestraPosition[],
  selected: NonNullable<ReturnType<typeof groupBounds>>, navigation: NavigationState, deviceInsets: Insets = { left: 0, right: 0, top: 0, bottom: 0 },
  glowBounds = selected, cameraOverride?: CameraComposition, ensembleExtent?: number, measuredPlaybackHeight?: number,
) {
  const viewport = { x: 0, y: 0, width, height }
  const portrait = width <= height
  const camera = { ...mapComposition(navigation, portrait ? 'portrait' : 'landscape').camera, ...cameraOverride }
  const root = navigation.level === 'orchestra'
  const playbackHeight = Math.min(height - 1, measuredPlaybackHeight ?? (playbackTouchTarget + playbackBottomMargin + deviceInsets.bottom))
  const playback = { x: 0, y: height - playbackHeight, width, height: playbackHeight }
  const landscapeX = Math.min((width - 1) / 2, Math.max(0, deviceInsets.left, deviceInsets.right))
  const landscapeY = Math.min((height - 1) / 2, Math.max(playbackHeight, deviceInsets.top, deviceInsets.bottom))
  const landscapeAvailable = { x: landscapeX, y: landscapeY, width: width - 2 * landscapeX, height: height - 2 * landscapeY }
  const fitViewport = cinematicViewport(landscapeAvailable.width, landscapeAvailable.height)
  const portraitAreas = portrait ? compositionRects(width, playback.y, {
    settings: compositionDefaults, portrait, reserved: true, ensembleExtent,
    insets: {
      left: Math.min(deviceInsets.left, (width - 1) / 2),
      right: Math.min(deviceInsets.right, (width - 1) / 2),
      top: Math.min(deviceInsets.top, playback.y - 1),
      bottom: 0,
    },
  }) : undefined
  const available = portraitAreas?.available
  const portraitWidth = available && Math.min(available.width, Math.max(1, available.height) * preferredPortraitAspectRatio)
  const portraitHeight = portraitWidth && portraitWidth / preferredPortraitAspectRatio
  const virtual = available && portraitWidth && portraitHeight ? {
    x: available.x + (available.width - portraitWidth) / 2,
    y: available.y + (available.height - portraitHeight) / 2,
    width: portraitWidth, height: portraitHeight,
  } : { ...fitViewport, x: landscapeAvailable.x + fitViewport.x, y: landscapeAvailable.y + fitViewport.y }
  const rects = (frameHeight: number) => {
    if (portrait) return compositionRects(virtual.width, frameHeight, {
      settings: compositionDefaults, portrait, reserved: false,
      insets: { left: 0, right: 0, top: 0, bottom: 0 },
    }, camera)
    // A compact frame can use smaller side reservations while keeping room for
    // a touch target and padding. Wider and taller frames use the shared panel minimum.
    const ensembleMinWidth = Math.min(compositionDefaults.ensembleMinWidth, Math.max(54, frameHeight * .165))
    const settings = { ...compositionDefaults, ensembleMinWidth }
    return compositionRects(virtual.width, frameHeight, {
      settings, portrait, reserved: true, ensembleExtent,
      insets: { left: 0, right: 0, top: 0, bottom: 0 },
    }, camera)
  }
  const { stage, padded, ensemble, placement, available: contentArea } = rects(virtual.height)
  const preferredHeight = portrait ? virtual.height : Math.min(virtual.height, virtual.width / CINEMATIC_ASPECT_RATIO)
  const preferred = preferredHeight === virtual.height ? { stage, padded, safe: stage } : rects(preferredHeight)
  const availableHeight = preferred.safe.height
  const overview = cameraFocus(nodes, { level: 'orchestra' }, virtual.width / availableHeight, fov,
    virtual.width, availableHeight, occupancy)
  const overviewDistance = (overview.position.z - overview.center.z) * preferredHeight / availableHeight
  const maxZoom = root ? 1 : camera.maxZoom ?? compositionDefaults.maxZoom
  const zoomBasis = root ? 1 : compositionDefaults.selectionScale
  const selectionScale = Math.min(1, zoomBasis * camera.zoom)
  const mayExpand = preferredHeight < virtual.height - .02
  const reference = (root || mayExpand) && fitComposition(glowBounds, preferred.stage, preferred.padded,
    fov, overviewDistance, maxZoom, root ? 1 : selectionScale)
  // Use extra height to zoom while retaining selected nodes inside the safe area.
  const referenceDistance = reference
    ? (reference.position[2] - glowBounds.depth) * virtual.height / preferredHeight * preferred.padded.height / padded.height
    : undefined
  // The orchestra's default fit is a zoom reference. Its actual zoom limit is
  // the available space for the whole seating formation.
  const desiredDistance = root && referenceDistance !== undefined ? referenceDistance / camera.zoom : referenceDistance
  const fit = fitComposition(glowBounds, stage, padded, fov, overviewDistance * virtual.height / preferredHeight,
    maxZoom, selectionScale, undefined, undefined, placement, desiredDistance)
  const shift = (rect: Rect) => ({ ...rect, x: rect.x + virtual.x, y: rect.y + virtual.y })
  // Translate the planar camera so the virtual center projects at its viewport position.
  const renderFov = 2 * Math.atan(Math.tan(fov * Math.PI / 360) * height / virtual.height) * 180 / Math.PI
  const pixelsPerWorldUnit = virtual.height / (2 * Math.tan(fov * Math.PI / 360) * (fit.position[2] - glowBounds.depth))
  const offsetX = (virtual.x + virtual.width / 2 - width / 2) / pixelsPerWorldUnit
  fit.position[0] -= offsetX
  fit.center[0] -= offsetX
  const offsetY = (virtual.y + virtual.height / 2 - height / 2) / pixelsPerWorldUnit
  fit.position[1] += offsetY
  fit.center[1] += offsetY
  const calibration = import.meta.env.DEV ? {
    camera, glowBounds, zoomBasis,
    distanceNumerator: root && referenceDistance !== undefined ? referenceDistance
      : (desiredDistance ?? fit.position[2] - glowBounds.depth) * selectionScale,
    minimumDistance: desiredDistance === undefined ? .2 : Math.max(.2,
      (glowBounds.right - glowBounds.left) * pixelsPerWorldUnit * (fit.position[2] - glowBounds.depth) / padded.width,
      (glowBounds.top - glowBounds.bottom) * pixelsPerWorldUnit * (fit.position[2] - glowBounds.depth) / padded.height),
  } : undefined
  return { captionSize: undefined as Pick<Rect, 'width' | 'height'> | undefined,
    captionOffset: undefined as { x: number; y: number } | undefined,
    adaptiveFraming: undefined as { preferred: Rect; resolved: Rect; nodes: Rect; reason: string; valid: boolean } | undefined,
    protectedFit: false, fitConstraint: undefined as string | undefined,
    glowBounds, calibration, viewport, virtual, portraitAvailable: available, landscapeAvailable: portrait ? undefined : landscapeAvailable, contentArea, safe: shift(placement?.limits ?? padded), selected, navigation, renderFov,
    ensemble: portraitAreas?.ensemble ?? shift(ensemble), playback,
    mirroredEnsemble: portrait ? null : { ...ensemble, x: width - virtual.x - ensemble.x - ensemble.width, y: virtual.y + ensemble.y },
    position: fit.position, center: fit.center, bounds: shift(fit.bounds) }
}

export type MapFrame = ReturnType<typeof frameMap>
