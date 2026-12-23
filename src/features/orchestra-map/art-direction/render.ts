import { anchorPoint, rectUnion, type CompositionElement, type TextElement } from './typography'
import type { CSSProperties } from 'react'
import { numeric, type ResolvedComposition } from './model'
import { designUnit } from './space'
import type { Rect } from '../utils/composition'

export function artworkStyle(art: ResolvedComposition, tintId: string): CSSProperties {
  return intrinsicArtworkStyle(art.sections, tintId)
}

export function intrinsicArtworkStyle(
  { treatment, illustration, gradient }: Pick<ResolvedComposition['sections'], 'treatment' | 'illustration' | 'gradient'>,
  tintId: string,
): CSSProperties {
  const x = numeric(illustration, 'x') * designUnit
  const y = numeric(illustration, 'y') * designUnit
  const groupX = numeric(illustration, 'groupX')
  const groupY = numeric(illustration, 'groupY')
  const s = numeric(illustration, 'scale')
  const flags = illustration.flipX || illustration.flipY
  const originX = numeric(illustration, 'originX') * 100
  const originY = numeric(illustration, 'originY') * 100
  const start = numeric(gradient, 'start')
  const end = Math.max(start + .001, numeric(gradient, 'end'))
  const softness = numeric(gradient, 'softness')
  const stops = gradient.mode === 'custom' ? Array.from({ length: 9 }, (_, i) => {
    const t = i / 8
    const easing = t * t * (3 - 2 * t)
    const fade = t + (easing - t) * softness
    return `rgb(0 0 0 / ${gradient.invert ? fade : 1 - fade}) ${(start + (end - start) * t) * 100}%`
  }) : []
  const filters = [treatment.brightness !== 1 ? `brightness(${treatment.brightness})` : '',
    treatment.contrast !== 1 ? `contrast(${treatment.contrast})` : '', treatment.tint ? `url(#${tintId})` : ''].filter(Boolean)
  return {
    visibility: treatment.visible ? undefined : 'hidden',
    transform: flags || x || y || groupX || groupY || s !== 1 || illustration.rotation ?
      `translate(-50%, -50%) translate(calc(var(--figure-x, 0px) + ${x}px + var(--composition-group-unit, 0px) * ${groupX}), calc(var(--figure-y, 0px) + ${y}px + var(--composition-group-unit, 0px) * ${groupY})) rotate(calc(var(--figure-rotation, 0deg) + ${illustration.rotation}deg)) scale(calc(var(--figure-scale, 1) * ${s * (illustration.flipX ? -1 : 1)}), calc(var(--figure-scale, 1) * ${s * (illustration.flipY ? -1 : 1)}))` : undefined,
    transformOrigin: `${originX}% ${originY}%`,
    maskImage: gradient.mode === 'off' ? 'none' : gradient.mode === 'custom' ?
      `linear-gradient(${gradient.angle}deg, ${stops.join(', ')})` : undefined,
    filter: filters.length ? filters.join(' ') : undefined,
    opacity: treatment.opacity as number | undefined,
  }
}

export function tintMatrix(hex: string, strength: number) {
  const channels = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
  return [...channels.map((channel, i) => [
    ...[.2126, .7152, .0722].map((luma, j) => luma * (.6 + .4 * channel) * strength + (i === j ? 1 - strength : 0)),
    0, 0,
  ].join(' ')), '0 0 0 1 0'].join(' ')
}

export type ArtworkFrame = {
  x: number; y: number; width: number; height: number
  a: number; b: number; c: number; d: number
}

export function measureArtwork(image: HTMLImageElement | null, origin: { x: number; y: number }): ArtworkFrame | undefined {
  if (!image?.naturalWidth || !image.offsetWidth || !image.offsetHeight) return
  const style = image.ownerDocument.defaultView!.getComputedStyle(image)
  if (style.visibility === 'hidden' || Number(style.opacity) === 0) return
  const box = image.getBoundingClientRect()
  const matrix = new DOMMatrix(style.transform === 'none' ? undefined : style.transform)
  const layer = image.closest('.map-identity-content')
  const cameraScale = layer ? Number.parseFloat(image.ownerDocument.defaultView!.getComputedStyle(layer).getPropertyValue('--composition-camera-scale')) || 1 : 1
  return { x: box.x + box.width / 2 - origin.x, y: box.y + box.height / 2 - origin.y,
    width: image.offsetWidth, height: image.offsetHeight, a: matrix.a * cameraScale, b: matrix.b * cameraScale, c: matrix.c * cameraScale, d: matrix.d * cameraScale }
}

export type MaskReferences = { group: Rect; artwork?: ArtworkFrame; text: Partial<Record<CompositionElement | TextElement, Rect>> }
export type MaskGuide = { x: number; y: number; width: number; height: number; rotation: number; softness: number; strength: number }

export function suppressionEllipses(art: ResolvedComposition | undefined, references: MaskReferences): MaskGuide[] {
  const { group, artwork, text } = references
  const unit = Math.max(group.width, group.height, 1)
  const local = (rect: Rect) => ({ x: (rect.x - group.x) / unit, y: (rect.y - group.y) / unit,
    width: rect.width / unit, height: rect.height / unit })
  const texts = Object.values(text)
  const block = texts.length ? rectUnion(texts) : undefined
  return [art?.sections.illustrationMask, art?.sections.typographyMask].flatMap(values => {
    if (!values?.enabled) return []
    const imageTarget = values.anchor === 'illustration'
    const textTarget = values.anchor === 'typography' ? block : text[values.anchor as CompositionElement | TextElement]
    if (imageTarget && !artwork) return []
    let target: { x: number; y: number }
    let angle = numeric(values, 'rotation')
    let sx = 1, sy = 1
    if (imageTarget && artwork) {
      // Anchor points follow the displayed illustration, including flips.
      const point = anchorPoint({ x: -artwork.width / 2, y: -artwork.height / 2, width: artwork.width, height: artwork.height }, String(values.targetPoint))
      target = { x: (artwork.x - group.x + artwork.a * point.x + artwork.c * point.y) / unit,
        y: (artwork.y - group.y + artwork.b * point.x + artwork.d * point.y) / unit }
      if (values.inheritScale) sx = sy = Number(art?.sections.illustration.scale) || 1
      if (values.inheritRotation) {
        const imageRotation = Math.atan2(artwork.b, artwork.a) * 180 / Math.PI
        angle += imageRotation
      }
    } else {
      target = anchorPoint(local(textTarget ?? group), String(values.targetPoint))
    }
    const sizing = values.autoSize && textTarget ? local(textTarget) : undefined
    const pad = numeric(values, 'padding') * 2
    const width = sizing ? sizing.width + pad : numeric(values, 'width') * sx
    const height = sizing ? sizing.height + pad : numeric(values, 'height') * sy
    const point = anchorPoint({ x: -width / 2, y: -height / 2, width, height }, String(values.maskPoint))
    const radians = angle * Math.PI / 180
    return [{ x: group.x + unit * (target.x + numeric(values, 'offsetX') - point.x * Math.cos(radians) + point.y * Math.sin(radians)),
      y: group.y + unit * (target.y + numeric(values, 'offsetY') - point.x * Math.sin(radians) - point.y * Math.cos(radians)),
      width: width * unit, height: height * unit, rotation: angle,
      softness: numeric(values, 'softness'), strength: numeric(values, 'strength') }]
  })
}

// Sample the old geometry once in the authoring reference viewport. Store
// an equivalent group-centered definition so later resizes do not stretch it.
export function migrateMask(values: Record<string, string | boolean | number>, group: Rect, area: Rect, artwork?: ArtworkFrame) {
  const unit = Math.max(group.width, group.height, 1)
  const image = values.anchor === 'illustration' ? artwork : undefined
  const pivot = anchorPoint(group, 'center')
  const x = Number(values.x ?? .5), y = Number(values.y ?? .5)
  const dx = (x - .5) * (image?.width ?? area.width), dy = (y - .5) * (image?.height ?? area.height)
  return {
    ...Object.fromEntries(Object.entries(values).filter(([key]) => key !== 'x' && key !== 'y')),
    anchor: 'group', targetPoint: 'center', maskPoint: 'center', inheritScale: false, inheritRotation: false, autoSize: false,
    offsetX: ((image ? image.x + image.a * dx + image.c * dy : area.x + x * area.width) - pivot.x) / unit,
    offsetY: ((image ? image.y + image.b * dx + image.d * dy : area.y + y * area.height) - pivot.y) / unit,
    width: Number(values.width ?? .5) * (image ? image.width * Math.hypot(image.a, image.b) : area.width) / unit,
    height: Number(values.height ?? .5) * (image ? image.height * Math.hypot(image.c, image.d) : area.height) / unit,
    rotation: ((Number(values.rotation ?? 0) + (image ? Math.atan2(image.b, image.a) * 180 / Math.PI : 0) + 540) % 360) - 180,
  }
}

// The image matrix is local to the composition layer. Its gradient is sized
// against the same intrinsic-ratio box and inherits the same projection.
export function localArtwork(image: HTMLImageElement | null, anchor: { x: number; y: number }): ArtworkFrame | undefined {
  if (!image?.complete || !image.naturalWidth || !image.offsetWidth || !image.offsetHeight) return
  const style = image.ownerDocument.defaultView!.getComputedStyle(image)
  if (style.visibility === 'hidden' || Number(style.opacity) === 0) return
  const width = image.offsetWidth, height = image.offsetHeight
  const [ox, oy] = style.transformOrigin.split(' ').map(parseFloat)
  const matrix = new DOMMatrix(style.transform === 'none' ? undefined : style.transform)
  const center = matrix.transformPoint({ x: width / 2 - ox, y: height / 2 - oy })
  return { x: anchor.x + ox + center.x, y: anchor.y + oy + center.y,
    width, height, a: matrix.a, b: matrix.b, c: matrix.c, d: matrix.d }
}
