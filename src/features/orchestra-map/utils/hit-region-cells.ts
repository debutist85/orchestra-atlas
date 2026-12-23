import type { ShapePoint } from './light-shape'

export type HitSite = ShapePoint & { group: string; coreRadius: number }
export type HitPlane = { x: number; y: number; offset: number; neighbour: string }
export type HitCell = { center: HitSite; radius: number; planes: HitPlane[] }

const distanceSquared = (a: ShapePoint, b: ShapePoint) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2

export const hitRegionGeometry = {
  paddingToSpacing: .36,
  maximumLinkToSpacing: 1.65,
  maximumLinkToLocalSpacing: 1.55,
  linkSampleToRadius: .65,
}

export function typicalNodeSpacing(nodes: readonly HitSite[]) {
  const nearest = nodes.map(node => Math.sqrt(Math.min(...nodes.map(other =>
    other === node ? Infinity : distanceSquared(node, other)))))
    .filter(distance => distance > 0 && Number.isFinite(distance)).sort((a, b) => a - b)
  return nearest[Math.floor(nearest.length / 2)] ?? 2 * (nodes[0]?.coreRadius ?? 1)
}

export function buildHitCells(nodes: readonly HitSite[], spacing: number) {
  if (!nodes.length) return []
  const radii = nodes.map(node => node.coreRadius).sort((a, b) => a - b)
  const typicalRadius = radii[Math.floor(radii.length / 2)]
  const padding = spacing * hitRegionGeometry.paddingToSpacing
  // Adding the same amount to every site's squared radius keeps ownership
  // independent of padding and gives real node cores priority over links.
  const expansion = padding * (2 * typicalRadius + padding)
  const sites = [...nodes]
  const nearest = nodes.map(node => Math.sqrt(Math.min(...nodes.map(other =>
    other === node ? Infinity : distanceSquared(node, other)))))
  for (const [i, a] of nodes.entries()) {
    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j]
      if (a.group !== b.group) continue
      const length = Math.sqrt(distanceSquared(a, b))
      const reach = Math.min(spacing * hitRegionGeometry.maximumLinkToSpacing,
        Math.min(nearest[i], nearest[j]) * hitRegionGeometry.maximumLinkToLocalSpacing)
      if (length === 0 || length > reach) continue
      const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      // A closer seat between the endpoints makes this a shortcut across
      // the arrangement, including when that seat belongs to another group.
      if (nodes.some(node => node !== a && node !== b && distanceSquared(middle, node) < length ** 2 / 4 - 1e-10)) continue
      const steps = Math.ceil(length / (Math.sqrt(expansion) * hitRegionGeometry.linkSampleToRadius))
      for (let step = 1; step < steps; step++) {
        const t = step / steps
        sites.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, group: a.group, coreRadius: 0 })
      }
    }
  }

  return sites.flatMap((center, index): HitCell[] => {
    const radius = Math.sqrt(center.coreRadius ** 2 + expansion)
    const planes: HitPlane[] = []
    for (const [otherIndex, other] of sites.entries()) {
      if (otherIndex === index) continue
      const dx = other.x - center.x, dy = other.y - center.y
      const distance2 = dx * dx + dy * dy
      const weight = center.coreRadius ** 2 - other.coreRadius ** 2
      if (distance2 < 1e-20) {
        if (weight < 0 || (weight === 0 && otherIndex < index)) return []
        continue
      }
      const distance = Math.sqrt(distance2)
      const offset = (distance2 + weight) / (2 * distance)
      if (offset <= -radius) return []
      if (offset < radius) planes.push({ x: dx / distance, y: dy / distance, offset, neighbour: other.group })
    }
    return [{ center, radius, planes }]
  })
}

export function cellContains(cell: HitCell, point: ShapePoint) {
  const x = point.x - cell.center.x, y = point.y - cell.center.y
  return x * x + y * y <= cell.radius ** 2 + 1e-10
    && cell.planes.every(plane => x * plane.x + y * plane.y <= plane.offset + 1e-10)
}
