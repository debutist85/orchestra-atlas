import type { Rect } from '../composition/composition'

export const textElements = ['title', 'parent', 'pin', 'description'] as const
export type TextElement = typeof textElements[number]
export const compositionElements = ['title', 'parent', 'description', 'actions'] as const
export type CompositionElement = typeof compositionElements[number]
export const anchorPoints = ['top-left', 'top', 'top-right', 'left', 'center', 'right', 'bottom-left', 'bottom', 'bottom-right']
export const anchorPoint = (rect: Rect, point: string) => ({
  x: rect.x + rect.width * (point.includes('left') ? 0 : point.includes('right') ? 1 : .5),
  y: rect.y + rect.height * (point.includes('top') ? 0 : point.includes('bottom') ? 1 : .5),
})
export type TextMeasurement = {
  id: TextElement; width: number; height: number
  target: string; targetPoint: string; elementPoint: string; x: number; y: number
}

export function typographyLayout(group: Rect, block: Rect, items: TextMeasurement[], offsetX = 0, offsetY = 0) {
  const resolved = new Map<TextElement, Rect>()
  const pending = new Set<TextElement>()
  const unit = Math.max(group.width, group.height, 1)
  function resolve(item: TextMeasurement): Rect {
    const known = resolved.get(item.id)
    if (known) return known
    pending.add(item.id)
    const peer = items.find(other => other.id === item.target)
    const target = item.target === 'group' ? { ...group, x: group.x + offsetX, y: group.y + offsetY } : peer && !pending.has(peer.id) ? resolve(peer) : block
    const a = anchorPoint(target, item.targetPoint)
    const b = anchorPoint({ x: 0, y: 0, width: item.width, height: item.height }, item.elementPoint)
    const rect = { x: a.x - b.x + item.x * unit, y: a.y - b.y + item.y * unit, width: item.width, height: item.height }
    for (const placed of resolved.values()) {
      if (rect.x < placed.x + placed.width && rect.x + rect.width > placed.x &&
          rect.y < placed.y + placed.height && rect.y + rect.height > placed.y) {
        rect.y = rect.y < placed.y ? placed.y - rect.height - 2 : placed.y + placed.height + 2
      }
    }
    pending.delete(item.id)
    resolved.set(item.id, rect)
    return rect
  }
  for (const id of textElements) {
    const item = items.find(value => value.id === id)
    if (item) resolve(item)
  }
  // Keep the hierarchy intact when correcting a placement. Translate the
  // arrangement together along the closest outside edge of the lit group.
  const rects = [...resolved.values()]
  if (!rects.length) return resolved
  const bundle = rectUnion(rects)
  if (bundle.x < group.x + group.width && bundle.x + bundle.width > group.x &&
      bundle.y < group.y + group.height && bundle.y + bundle.height > group.y) {
    const shifts = [
      { x: 0, y: group.y - bundle.y - bundle.height - 4 },
      { x: 0, y: group.y + group.height - bundle.y + 4 },
      { x: group.x - bundle.x - bundle.width - 4, y: 0 },
      { x: group.x + group.width - bundle.x + 4, y: 0 },
    ]
    const anchor = items.find(item => item.id === 'title' && item.target === 'group')?.targetPoint ?? ''
    const shift = anchor.includes('top') ? shifts[0] : anchor.includes('bottom') ? shifts[1]
      : anchor.includes('left') ? shifts[2] : anchor.includes('right') ? shifts[3]
        : shifts.sort((a, b) => Math.abs(a.x) + Math.abs(a.y) - Math.abs(b.x) - Math.abs(b.y))[0]
    for (const rect of rects) { rect.x += shift.x; rect.y += shift.y }
  }
  return resolved
}

export function rectUnion(rects: Rect[]): Rect {
  const x = Math.min(...rects.map(rect => rect.x)), y = Math.min(...rects.map(rect => rect.y))
  return { x, y, width: Math.max(...rects.map(rect => rect.x + rect.width)) - x,
    height: Math.max(...rects.map(rect => rect.y + rect.height)) - y }
}
