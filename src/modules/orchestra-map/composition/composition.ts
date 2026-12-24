import type { LandscapeSizing } from '../art-direction/landscape-sizing'
import { rectUnion, typographyLayout, type CompositionElement, type TextElement, type TextMeasurement } from '../art-direction/typography'
import type { MaskGuide } from '../art-direction/render'
import { numeric, type ResolvedComposition } from '../art-direction/model'
import { placeCaption, type CaptionAlign, type CaptionEdge } from './caption-placement'
import { familySections, type NavigationState } from '../navigation/navigation'
import type { OrchestraPosition } from '../rendering/seating'

export type GroupReference = Exclude<NavigationState, { level: 'orchestra' }>
export type ExplorationTarget = NavigationState | { level: 'multiple'; groups: readonly GroupReference[] }
export type Rect = { x: number; y: number; width: number; height: number }
type FocusPlacement = { x: number; y: number; limits: Rect }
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
  ensembleExtent?: number
  preferredAspect?: number
  screenSizing?: LandscapeSizing
  art?: ResolvedComposition
  groups?: readonly GroupReference[]
  onFrame?: (frame: FocusDiagnostics) => void
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export function compositionRects(width: number, height: number, composition: CompositionFrame, authored = composition.art?.sections.focus) {
  const { insets, portrait, reserved, settings } = composition
  const stage = { x: 0, y: 0, width, height }
  const safe = {
    x: insets.left, y: insets.top,
    width: Math.max(1, width - insets.left - insets.right),
    height: Math.max(1, height - insets.top - insets.bottom),
  }
  const defaultEnsembleSize = portrait
    ? clamp(safe.height * settings.ensembleHeight, 66, safe.height * 0.27)
    : clamp(safe.width * settings.landscapeEnsemble, settings.ensembleMinWidth, Math.min(settings.ensembleMaxWidth, safe.width * 0.25))
  const ensembleSize = Math.max(defaultEnsembleSize,
    Math.min(composition.ensembleExtent ?? 0, portrait ? safe.height * .27 : safe.width * .25))
  const ensembleZone = portrait
    ? { ...safe, height: ensembleSize }
    : { ...safe, x: safe.x + safe.width - ensembleSize, width: ensembleSize }
  const focus = !reserved ? safe : portrait
    ? { ...safe, y: safe.y + ensembleSize, height: safe.height - ensembleSize }
    : { ...safe, x: safe.x + ensembleSize, width: safe.width - 2 * ensembleSize }
  const area = authored ? {
    width: Math.min(focus.width, Math.max(Math.min(185, focus.width), focus.width * numeric(authored, 'width'))),
    height: Math.min(focus.height, Math.max(Math.min(245, focus.height), focus.height * numeric(authored, 'height'))),
  } : focus
  const x = authored ? numeric(authored, 'x') : .5
  const y = authored ? numeric(authored, 'y') : .5
  const fitted = { ...area, x: focus.x + (focus.width - area.width) * x,
    y: focus.y + (focus.height - area.height) * y }
  const pad = (authored?.padding as number | undefined) ?? (portrait ? settings.portraitPadding : settings.landscapePadding)
  const inset = (rect: Rect) => ({ x: rect.x + rect.width * pad, y: rect.y + rect.height * pad,
    width: rect.width * (1 - 2 * pad), height: rect.height * (1 - 2 * pad) })
  // Focus width and height set the zoom budget. Place the actual fitted
  // composition in the remaining safe space, even with a full-size budget.
  const placement = authored && { x, y, limits: inset(focus) }
  return { stage, safe, available: focus, ensemble: ensembleZone, focus: fitted, padded: inset(fitted), placement }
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
  offsetUnit?: number
  screenSized?: boolean
  actions?: { diameter: number; visibleDiameter?: number; spacing: number; count: number; vertical: boolean; besideTitle?: boolean }
  flow?: { elements: readonly { id: TextElement; rect: Rect }[]; align?: 'start' | 'center' | 'end' }
  size: Pick<Rect, 'width' | 'height'>
}

export type FocusDiagnostics = { bounds: Rect; label?: Rect; combined: Rect; position: [number, number, number]; zoom: number
  diagnostics?: {
    group: NonNullable<ReturnType<typeof groupBounds>>
    unit: number
    profile: string
    interpolation: number
    illustration?: Rect
    typography?: Rect
    masks: MaskGuide[]
    camera: { scale: number; translation: { x: number; y: number } }
    illustrationToGroup?: number
    typographyToGroup?: number
  }
}

export function compositionCaptionPosition(bounds: Rect, caption: CompositionCaption) {
  const position = placeCaption(bounds, caption.size, caption.edge, caption.align, caption.gap)
  return { x: position.x + (caption.offsetX ?? 0), y: position.y + (caption.offsetY ?? 0) }
}

const parentTitleGap = 6
export const titleActionGap = 8
const familyPinGap = 32
export const minimumActionTarget = 44
export const actionViewportPercent = 8
export const actionButtonDiameter = (width: number, height: number) =>
  Math.max(minimumActionTarget, Math.min(width, height) * actionViewportPercent / 100)

export function compositionCaptionLayout(group: Rect, caption: CompositionCaption) {
  const scale = caption.offsetUnit ? Math.max(group.width, group.height) / caption.offsetUnit : 1
  const offsetX = (caption.offsetX ?? 0) * scale
  const offsetY = (caption.offsetY ?? 0) * scale
  const title = caption.flow?.elements.find(item => item.id === 'title')?.rect
  const titleScale = caption.screenSized ? 1 : scale
  const titleHeightDelta = title ? title.height * (titleScale - 1) : 0
  const size = title && caption.flow ? {
    width: Math.max(...caption.flow.elements.map(item => item.rect.width * (item.id === 'title' ? titleScale : 1))),
    height: caption.size.height + titleHeightDelta,
  } : caption.size
  const block = { ...compositionCaptionPosition(group, { ...caption, size, offsetX, offsetY }), ...size }
  const measurements = caption.text?.map(item => item.id === 'title'
    ? { ...item, width: item.width * titleScale, height: item.height * titleScale }
    : item)
  const align = caption.flow?.align === 'center' ? .5 : caption.flow?.align === 'end' ? 1 : 0
  const text: Map<CompositionElement | TextElement, Rect> | undefined = measurements
    ? typographyLayout(group, block, measurements, offsetX, offsetY)
    : caption.flow && new Map(caption.flow.elements.map(({ id, rect }) => {
    const itemScale = id === 'title' ? titleScale : 1
    const width = rect.width * itemScale, height = rect.height * itemScale
    const y = rect.y + (title && rect.y > title.y ? titleHeightDelta : 0)
    return [id, { x: block.x + (size.width - width) * align, y: block.y + y, width, height }]
  }))
  const heading = text?.get('title')
  const parent = caption.flow?.elements.find(item => item.id === 'parent')?.rect
  if (text && parent) {
    if (heading) text.set('parent', { ...parent, x: heading.x, y: heading.y - parent.height - parentTitleGap })
    else if (!text.has('parent')) text.set('parent', { ...parent, x: block.x + parent.x, y: block.y + parent.y })
  }
  if (caption.actions && text) {
    const { diameter, visibleDiameter = diameter, spacing, count, vertical, besideTitle } = caption.actions
    const unit = Math.max(group.width, group.height)
    const length = diameter * count + spacing * (caption.screenSized ? 1 : unit) * (count - 1)
    const width = vertical ? diameter : length
    const height = vertical ? length : diameter
    const reference = heading ?? block
    const hitInset = (diameter - visibleDiameter) / 2
    const position = besideTitle
      ? { x: reference.x + reference.width + familyPinGap - hitInset, y: reference.y - hitInset }
      : { x: reference.x + reference.width - width + hitInset, y: reference.y + reference.height + titleActionGap - hitInset }
    text.set('actions', { ...position, width, height })
  }
  // Move the entire arrangement if a title-anchored control crosses into the lights.
  const overlappingControls = text && ['parent', 'actions'].flatMap(id => {
    const rect = text.get(id as CompositionElement)
    return rect && rect.x < group.x + group.width && rect.x + rect.width > group.x &&
      rect.y < group.y + group.height && rect.y + rect.height > group.y ? [rect] : []
  })
  if (text && overlappingControls?.length) {
    const placed = rectUnion(overlappingControls)
    const dx = caption.edge === 'left' ? group.x - placed.x - placed.width - caption.gap
      : caption.edge === 'right' ? group.x + group.width - placed.x + caption.gap : 0
    const dy = caption.edge === 'top' ? group.y - placed.y - placed.height - caption.gap
      : caption.edge === 'bottom' ? group.y + group.height - placed.y + caption.gap : 0
    block.x += dx
    block.y += dy
    for (const item of text.values()) { item.x += dx; item.y += dy }
  }
  return { block, text }
}

// The map lies in XY. Translate position and look-at by the same amount
// so aiming at an offset screen rectangle never rotates the constellation.
export function fitComposition(
  world: NonNullable<ReturnType<typeof groupBounds>>, stage: Rect, focus: Rect,
  fov: number, overviewDistance: number, maxZoom: number, scale = 1, caption?: CompositionCaption, canonical?: { group: Rect; framing: Rect; desiredDistance?: number },
  placement?: FocusPlacement, desiredDistance?: number,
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
    if (canonical) {
      const factor = projected.width / canonical.group.width
      const { framing } = canonical
      const label = { x: framing.x * factor, y: framing.y * factor,
        width: framing.width * factor, height: framing.height * factor }
      return { projected, label, combined: rectUnion([projected, label]), pixelsPerUnit }
    }
    const { block, text } = caption ? compositionCaptionLayout(projected, caption) : {}
    const label = text ? (text.size ? rectUnion([...text.values()]) : undefined) : block
    return { projected, label, combined: label ? rectUnion([projected, label]) : projected, pixelsPerUnit }
  }
  if (canonical) {
    const combined = rectUnion([canonical.group, canonical.framing])
    const factor = width / canonical.group.width
    distance = Math.max(combined.width * factor * focalPixels / focus.width,
      combined.height * factor * focalPixels / focus.height, canonical.desiredDistance ?? overviewDistance / maxZoom, .2) / scale
  } else if (caption?.text || caption?.offsetUnit) {
    distance = desiredDistance ?? Math.max(width * focalPixels / focus.width, height * focalPixels / focus.height, overviewDistance / maxZoom, .2) / scale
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
  if (!caption && !canonical && desiredDistance !== undefined) {
    distance = Math.max(desiredDistance, width * focalPixels / focus.width, height * focalPixels / focus.height, .2)
  }
  const fitted = atDistance(distance)
  const { pixelsPerUnit, projected, label } = fitted
  const limits = placement?.limits ?? focus
  const combined = { ...fitted.combined,
    x: limits.x + (limits.width - fitted.combined.width) * (placement?.x ?? .5),
    y: limits.y + (limits.height - fitted.combined.height) * (placement?.y ?? .5) }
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
