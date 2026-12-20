import { rectUnion, typographyLayout, type TextMeasurement } from '../art-direction/typography'
import { numeric, type ResolvedComposition } from '../art-direction/model'
import { placeCaption, type CaptionAlign, type CaptionEdge } from './caption-placement'
import { familySections, type NavigationState } from './navigation'
import type { OrchestraPosition } from '../three/seating'

export type GroupReference = Exclude<NavigationState, { level: 'orchestra' }>
export type ExplorationTarget = NavigationState | { level: 'multiple'; groups: readonly GroupReference[] }
export type Rect = { x: number; y: number; width: number; height: number }
export type Insets = { top: number; right: number; bottom: number; left: number }

export const compositionDefaults = {
  landscapeEnsemble: 0.12, ensembleMinWidth: 88, ensembleMaxWidth: 192,
  ensembleHeight: 0.12,
  landscapePadding: 0.06, portraitPadding: 0.06,
  selectionScale: 0.8, maxZoom: 4.5, cameraDuration: 0.76, inactiveOpacity: 1,
  transitionDuration: 0.25,
}
export type CompositionSettings = typeof compositionDefaults
export type CompositionFrame = {
  settings: CompositionSettings
  insets: Insets
  portrait: boolean
  reserved: boolean
  art?: ResolvedComposition
  groups?: readonly GroupReference[]
  onFrame?: (frame: FocusDiagnostics) => void
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export function compositionRects(width: number, height: number, composition: CompositionFrame) {
  const { insets, portrait, reserved, settings } = composition
  const stage = { x: 0, y: 0, width, height }
  const safe = {
    x: insets.left, y: insets.top,
    width: Math.max(1, width - insets.left - insets.right),
    height: Math.max(1, height - insets.top - insets.bottom),
  }
  const ensembleSize = portrait
    ? clamp(safe.height * settings.ensembleHeight, 66, safe.height * 0.27)
    : clamp(safe.width * settings.landscapeEnsemble, settings.ensembleMinWidth, Math.min(settings.ensembleMaxWidth, safe.width * 0.25))
  const ensembleZone = portrait
    ? { ...safe, height: ensembleSize }
    : { ...safe, x: safe.x + safe.width - ensembleSize, width: ensembleSize }
  const focus = !reserved ? safe : portrait
    ? { ...safe, y: safe.y + ensembleSize, height: safe.height - ensembleSize }
    : { ...safe, x: safe.x + ensembleSize, width: safe.width - 2 * ensembleSize }
  const authored = composition.art?.sections.focus
  const area = authored ? {
    width: Math.min(focus.width, Math.max(Math.min(185, focus.width), focus.width * numeric(authored, 'width'))),
    height: Math.min(focus.height, Math.max(Math.min(245, focus.height), focus.height * numeric(authored, 'height'))),
  } : focus
  const fitted = authored ? {
    ...area,
    x: focus.x + clamp(focus.width * numeric(authored, 'x') - area.width / 2, 0, focus.width - area.width),
    y: focus.y + clamp(focus.height * numeric(authored, 'y') - area.height / 2, 0, focus.height - area.height),
  } : focus
  const pad = (authored?.padding as number | undefined) ?? (portrait ? settings.portraitPadding : settings.landscapePadding)
  const padded = { x: fitted.x + fitted.width * pad, y: fitted.y + fitted.height * pad,
    width: fitted.width * (1 - 2 * pad), height: fitted.height * (1 - 2 * pad) }
  return { stage, safe, available: focus, ensemble: ensembleZone, focus: fitted, padded }
}

export function nodesForTarget(nodes: readonly OrchestraPosition[], target: ExplorationTarget) {
  const groups = target.level === 'multiple' ? target.groups : target.level === 'orchestra' ? [] : [target]
  return nodes.filter(node => node.visible !== false && (!groups.length || groups.some(group =>
    familySections(group.familyId).includes(node.sectionId)
      && (group.level === 'family' || group.instrumentId === node.instrument))))
}

export function groupBounds(nodes: readonly OrchestraPosition[], radiusScale = 1) {
  if (!nodes.length) return null
  let left = Infinity, bottom = Infinity, right = -Infinity, top = -Infinity, depth = -Infinity
  for (const { position: [x, y, z], radius } of nodes) {
    const r = radius * radiusScale
    left = Math.min(left, x - r)
    right = Math.max(right, x + r)
    bottom = Math.min(bottom, y - r)
    top = Math.max(top, y + r)
    depth = Math.max(depth, z)
  }
  return { left, bottom, right, top, depth }
}

export type CompositionCaption = {
  edge: Exclude<CaptionEdge, 'center'>
  align: CaptionAlign
  gap: number
  text?: TextMeasurement[]
  offsetX?: number
  offsetY?: number
  size: Pick<Rect, 'width' | 'height'>
}

export type FocusDiagnostics = { bounds: Rect; label?: Rect; combined: Rect; position: [number, number, number]; zoom: number }

export function compositionCaptionPosition(bounds: Rect, caption: CompositionCaption) {
  const position = placeCaption(bounds, caption.size, caption.edge, caption.align, caption.gap)
  return { x: position.x + (caption.offsetX ?? 0), y: position.y + (caption.offsetY ?? 0) }
}

// The map lies in XY. Translate position and look-at by the same amount
// so aiming at an offset screen rectangle never rotates the constellation.
export function fitComposition(
  world: NonNullable<ReturnType<typeof groupBounds>>, stage: Rect, focus: Rect,
  fov: number, overviewDistance: number, maxZoom: number, scale = 1, caption?: CompositionCaption,
) {
  const midX = (world.left + world.right) / 2
  const midY = (world.bottom + world.top) / 2
  const width = world.right - world.left
  const height = world.top - world.bottom
  const focalPixels = stage.height / (2 * Math.tan(fov * Math.PI / 360))
  const inline = caption?.edge === 'left' || caption?.edge === 'right'
  const xOffset = Math.abs(caption?.offsetX ?? 0)
  const yOffset = Math.abs(caption?.offsetY ?? 0)
  const nodeWidth = focus.width - (caption && inline ? caption.size.width + caption.gap : 0) - xOffset
  const nodeHeight = focus.height - (caption && !inline ? caption.size.height + caption.gap : 0) - yOffset
  let distance = Math.max(width * focalPixels / Math.max(1, nodeWidth),
    height * focalPixels / Math.max(1, nodeHeight), overviewDistance / maxZoom, 0.2) / scale
  const atDistance = (distance: number) => {
    const pixelsPerUnit = focalPixels / distance
    const projected = { x: 0, y: 0, width: width * pixelsPerUnit, height: height * pixelsPerUnit }
    const block = caption && { ...compositionCaptionPosition(projected, caption), ...caption.size }
    const text = caption?.text && block ? typographyLayout(projected, block, caption.text, caption.offsetX, caption.offsetY) : undefined
    const label = text ? (text.size ? rectUnion([...text.values()]) : undefined) : block
    return { projected, label, combined: label ? rectUnion([projected, label]) : projected, pixelsPerUnit }
  }
  if (caption?.text) {
    distance = Math.max(width * focalPixels / focus.width, height * focalPixels / focus.height, overviewDistance / maxZoom, .2) / scale
    // At each candidate zoom, account for the actual measured screen-space text.
    let low = distance, high = distance * 64
    for (let i = 0; i < 20; i++) {
      const probe = (low + high) / 2
      const { combined } = atDistance(probe)
      if (combined.width <= focus.width && combined.height <= focus.height) high = probe
      else low = probe
    }
    distance = high
  }
  const fitted = atDistance(distance)
  const { pixelsPerUnit, projected, label } = fitted
  const combined = { ...fitted.combined, x: focus.x + (focus.width - fitted.combined.width) / 2,
    y: focus.y + (focus.height - fitted.combined.height) / 2 }
  const bounds = { ...projected, x: combined.x - fitted.combined.x, y: combined.y - fitted.combined.y }
  const center: [number, number, number] = [
    midX - (bounds.x + bounds.width / 2 - stage.width / 2) / pixelsPerUnit,
    midY + (bounds.y + bounds.height / 2 - stage.height / 2) / pixelsPerUnit,
    world.depth,
  ]
  const position: [number, number, number] = [center[0], center[1], center[2] + distance]
  return { center, position, zoom: overviewDistance / distance, bounds, combined,
    label: label && { ...label, x: label.x + bounds.x, y: label.y + bounds.y } }
}
