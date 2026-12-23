import type { HitCell } from '../utils/hit-region-cells'
import type { ShapePoint } from '../utils/light-shape'

type Edge = { from: ShapePoint; to: ShapePoint; command: string }
const fullTurn = 2 * Math.PI
const epsilon = 1e-8

// Each cell is a disk intersected with half planes. Trace the surviving
// circular arcs and shared edges directly, omitting seams inside a group.
function exposedEdges(cell: HitCell): Edge[] {
  const { center, radius, planes } = cell
  const edges: Edge[] = []
  const angles = [0, Math.PI, fullTurn]
  const world = (x: number, y: number) => ({ x: center.x + x, y: center.y + y })
  for (const plane of planes) {
    const angle = Math.atan2(plane.y, plane.x)
    const span = Math.acos(plane.offset / radius)
    angles.push((angle - span + fullTurn) % fullTurn, (angle + span + fullTurn) % fullTurn)

    if (plane.neighbour === center.group) continue
    const x = plane.x * plane.offset, y = plane.y * plane.offset
    const tx = -plane.y, ty = plane.x
    const extent = Math.sqrt(Math.max(0, radius ** 2 - plane.offset ** 2))
    let start = -extent, end = extent
    for (const clip of planes) {
      if (clip === plane) continue
      const rate = clip.x * tx + clip.y * ty
      const available = clip.offset - clip.x * x - clip.y * y
      if (rate > epsilon) end = Math.min(end, available / rate)
      else if (rate < -epsilon) start = Math.max(start, available / rate)
      else if (available < -epsilon) { end = start; break }
    }
    if (end - start <= epsilon) continue
    const from = world(x + tx * start, y + ty * start)
    const to = world(x + tx * end, y + ty * end)
    edges.push({ from, to, command: `L${to.x},${to.y}` })
  }

  angles.sort((a, b) => a - b)
  for (let i = 1; i < angles.length; i++) {
    const start = angles[i - 1], end = angles[i]
    if (end - start <= epsilon) continue
    const middle = (start + end) / 2
    const x = radius * Math.cos(middle), y = radius * Math.sin(middle)
    if (planes.some(plane => plane.x * x + plane.y * y > plane.offset + epsilon)) continue
    const from = world(radius * Math.cos(start), radius * Math.sin(start))
    const to = world(radius * Math.cos(end), radius * Math.sin(end))
    edges.push({ from, to, command: `A${radius},${radius} 0 0 1 ${to.x},${to.y}` })
  }
  return edges
}

const samePoint = (a: ShapePoint, b: ShapePoint) => Math.hypot(a.x - b.x, a.y - b.y) <= epsilon

export function hitRegionOutline(cells: readonly HitCell[]) {
  const edges = cells.flatMap(exposedEdges)
  const paths: string[] = []
  while (edges.length) {
    const first = edges.pop()!
    paths.push(`M${first.from.x},${first.from.y}`, first.command)
    let end = first.to
    while (!samePoint(first.from, end)) {
      const index = edges.findIndex(edge => samePoint(edge.from, end))
      if (index < 0) break
      const [edge] = edges.splice(index, 1)
      paths.push(edge.command)
      end = edge.to
    }
    if (samePoint(first.from, end)) paths.push('Z')
  }
  return paths.join(' ')
}
