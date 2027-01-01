import type { CssPixelRect } from '../../domain/orchestra'

export const descriptionMotion = {
  openDuration: .65,
  closeDuration: .45,
  contentRevealStart: .35,
  bookScale: 1.25,
  nudgeRatio: .08,
  backgroundOpacity: .85,
  titlePerimeters: [-1, 1],
  titleStrokePadding: 12,
  titleStrokeVerticalPadding: 4,
  preferredRadius: 140,
  outlineWidth: 1,
  ease: 'power3.out',
}

type Point = { x: number; y: number }
type Size = { width: number; height: number }
const right = (r: CssPixelRect) => r.left + r.width
const bottom = (r: CssPixelRect) => r.top + r.height
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n))
const intersects = (a: CssPixelRect, b: CssPixelRect) =>
  a.left < right(b) && right(a) > b.left && a.top < bottom(b) && bottom(a) > b.top

export function placeDescriptionCircle(area: CssPixelRect, preferred: Point, size: Size, titleSize: Size,
  bookSize: number, obstacles: readonly CssPixelRect[], miniature?: CssPixelRect) {
  const minimum = Math.max(Math.hypot(size.width, size.height) / 2 + Math.max(22, bookSize / 2 + 5),
    (size.height + titleSize.height) / 2 + 12)
  const preferredRadius = Math.max(minimum, descriptionMotion.preferredRadius)
  for (const perimeter of descriptionMotion.titlePerimeters) {
    for (const radius of new Set([preferredRadius, minimum])) {
      const result = placeOnPerimeter(area, preferred, size, titleSize, bookSize, obstacles, miniature, radius, perimeter)
      if (result) return result
    }
  }
}

function placeOnPerimeter(area: CssPixelRect, preferred: Point, size: Size, titleSize: Size, bookSize: number,
  obstacles: readonly CssPixelRect[], miniature: CssPixelRect | undefined, radius: number, perimeter: number) {
  const halfWidth = size.width / 2
  const halfHeight = size.height / 2
  const halfTitleWidth = titleSize.width / 2
  const halfTitleHeight = titleSize.height / 2
  const halfBook = bookSize / 2
  const titleY = perimeter * radius
  let result: { center: Point; book: Point; title: Point; radius: number } | undefined
  let best = Infinity
  for (let i = 0; i < 32; i++) {
    const angle = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 16
    const dx = radius * Math.cos(angle), dy = radius * Math.sin(angle)
    const minX = area.left + Math.max(halfWidth, halfTitleWidth, halfBook - dx)
    const maxX = right(area) - Math.max(halfWidth, halfTitleWidth, halfBook + dx)
    const minY = area.top + Math.max(halfHeight, halfTitleHeight - titleY, halfBook - dy)
    const maxY = bottom(area) - Math.max(halfHeight, halfTitleHeight + titleY, halfBook + dy)
    if (minX > maxX || minY > maxY) continue
    const xs = [preferred.x], ys = [preferred.y]
    for (const obstacle of obstacles) {
      xs.push(obstacle.left - halfWidth, right(obstacle) + halfWidth,
        obstacle.left - dx - halfBook, right(obstacle) - dx + halfBook,
        obstacle.left - halfTitleWidth, right(obstacle) + halfTitleWidth)
      ys.push(obstacle.top - halfHeight, bottom(obstacle) + halfHeight,
        obstacle.top - dy - halfBook, bottom(obstacle) - dy + halfBook,
        obstacle.top - titleY - halfTitleHeight, bottom(obstacle) - titleY + halfTitleHeight)
    }
    if (miniature) {
      xs.push(miniature.left - radius, right(miniature) + radius)
      ys.push(miniature.top - radius, bottom(miniature) + radius)
    }
    for (const rawX of xs) for (const rawY of ys) {
      const x = clamp(rawX, minX, maxX), y = clamp(rawY, minY, maxY)
      // Prefer three o'clock when it fits with little extra displacement.
      const miniatureOverlap = miniature
        ? Math.max(0, radius - Math.hypot(x - clamp(x, miniature.left, right(miniature)), y - clamp(y, miniature.top, bottom(miniature))))
        : 0
      const cost = Math.hypot(x - preferred.x, y - preferred.y) + Math.abs(angle) * 24 + miniatureOverlap * 3
      if (cost >= best) continue
      const content = { left: x - halfWidth, top: y - halfHeight, ...size }
      const book = { left: x + dx - halfBook, top: y + dy - halfBook, width: bookSize, height: bookSize }
      const title = { left: x - halfTitleWidth, top: y + titleY - halfTitleHeight, ...titleSize }
      if (intersects(title, book) || obstacles.some(obstacle =>
        intersects(content, obstacle) || intersects(book, obstacle) || intersects(title, obstacle))) continue
      best = cost
      result = { center: { x, y }, book: { x: x + dx, y: y + dy }, title: { x, y: y + titleY }, radius }
    }
  }
  return result
}

export function descriptionNudge(center: Point, subject: CssPixelRect | undefined, viewport: Size) {
  const amount = Math.min(viewport.width, viewport.height) * descriptionMotion.nudgeRatio
  if (!subject) return { x: amount, y: 0 }
  const x = subject.left + subject.width / 2 - center.x, y = subject.top + subject.height / 2 - center.y
  const length = Math.hypot(x, y)
  return length < 1 ? { x: amount, y: 0 } : { x: x / length * amount, y: y / length * amount }
}

export const descriptionLayering = {
  maxDiameterFraction: .25,
  preferredOverlapFraction: .225,
  distantCenterApproachFraction: .12,
  widthRange: [700, 1250],
  heightRange: [400, 680],
  landscapeSurplusRange: [0, 300],
} as const

type DescriptionPlacement = NonNullable<ReturnType<typeof placeDescriptionCircle>>

function smoothRange(value: number, [start, end]: readonly [number, number]) {
  const phase = clamp((value - start) / (end - start), 0, 1)
  return phase * phase * (3 - 2 * phase)
}

function rayEntry(origin: Point, direction: Point, rect: CssPixelRect) {
  function axis(value: number, step: number, start: number, end: number) {
    if (step > 0) return [(start - value) / step, (end - value) / step]
    if (step < 0) return [(end - value) / step, (start - value) / step]
    return value > start && value < end ? [-Infinity, Infinity] : [Infinity, -Infinity]
  }
  const [xStart, xEnd] = axis(origin.x, direction.x, rect.left, right(rect))
  const [yStart, yEnd] = axis(origin.y, direction.y, rect.top, bottom(rect))
  const entry = Math.max(0, xStart, yStart)
  return entry < Math.min(xEnd, yEnd) ? entry : Infinity
}

export function layerDescriptionCircle(placement: DescriptionPlacement, area: CssPixelRect, size: Size, titleSize: Size,
  bookSize: number, obstacles: readonly CssPixelRect[], subject: CssPixelRect | undefined, nudge: Point) {
  if (!subject) return placement
  const { center, radius, book, title } = placement
  const { widthRange, heightRange, landscapeSurplusRange, maxDiameterFraction, preferredOverlapFraction,
    distantCenterApproachFraction } = descriptionLayering
  const weight = smoothRange(area.width, widthRange) * smoothRange(area.height, heightRange)
    * smoothRange(area.width - area.height, landscapeSurplusRange)
  if (weight === 0) return placement

  const displaced = { ...subject, left: subject.left + nudge.x, top: subject.top + nudge.y }
  const x = displaced.left + displaced.width / 2 - center.x, y = displaced.top + displaced.height / 2 - center.y
  const length = Math.hypot(x, y)
  if (length < 1) return placement
  const direction = { x: x / length, y: y / length }
  const diameter = radius * 2
  const edge = rayEntry(center, direction, displaced)
  // Projected rectangles can overstate how much of a curved silhouette the
  // circle covers. Retain a modest pull when the centers are still far apart.
  const approach = diameter * distantCenterApproachFraction * clamp((length - radius) / radius, 0, 1)
  const overlap = edge - radius + diameter * preferredOverlapFraction
  let distance = weight * Math.min(length, diameter * maxDiameterFraction, Math.max(approach, overlap))

  // Sweep only the protected rectangles once. The circumference may extend
  // outside the viewport or overlap the subject.
  const protectedBoxes = [
    { point: center, ...size },
    { point: title, ...titleSize },
    { point: book, width: bookSize, height: bookSize },
  ]
  for (const { point, width, height } of protectedBoxes) {
    const halfWidth = width / 2, halfHeight = height / 2
    const horizontal = direction.x > 0 ? right(area) - point.x - halfWidth : point.x - halfWidth - area.left
    const vertical = direction.y > 0 ? bottom(area) - point.y - halfHeight : point.y - halfHeight - area.top
    if (direction.x) distance = Math.min(distance, horizontal / Math.abs(direction.x))
    if (direction.y) distance = Math.min(distance, vertical / Math.abs(direction.y))
    for (const obstacle of obstacles) {
      distance = Math.min(distance, rayEntry(point, direction, {
        left: obstacle.left - halfWidth, top: obstacle.top - halfHeight,
        width: obstacle.width + width, height: obstacle.height + height,
      }))
    }
  }
  if (distance <= 0) return placement
  const move = (point: Point) => ({ x: point.x + direction.x * distance, y: point.y + direction.y * distance })
  return { radius, center: move(center), book: move(book), title: move(title) }
}
