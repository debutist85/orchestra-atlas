import type { OrchestraSceneConfig } from '../config'
import type { OrchestraPosition } from '../rendering/seating'
import { nodesForTarget } from '../composition/composition'
import type { ShapePoint } from './light-shape'
import { buildHitCells, cellContains, typicalNodeSpacing, type HitCell, type HitSite } from './hit-region-cells'
import { clickDestination, familyIds, familyInstruments, familyName, familySections, type NavigationState } from './navigation'

type Group = Exclude<NavigationState, { level: 'orchestra' }>
export type GroupHitRegion = {
  id: string
  target: Group
  name: string
  color: string
  nodes: readonly HitSite[]
  cells: HitCell[]
  center: ShapePoint
}

export function createGroupHitRegions(config: OrchestraSceneConfig, positions: readonly OrchestraPosition[]) {
  const regions = new Map<string, readonly GroupHitRegion[]>()
  const spacing = typicalNodeSpacing(positions.filter(node => node.visible !== false && node.sectionId !== 'conductor')
    .map(({ position: [x, y], radius }) => ({ x, y, coreRadius: radius, group: '' })))
  function cache(key: string, groups: readonly GroupHitRegion[]) {
    const cells = buildHitCells(groups.flatMap(group => group.nodes), spacing)
    for (const group of groups) group.cells = cells.filter(cell => cell.center.group === group.id)
    regions.set(key, groups)
  }
  function region(target: Group, id: string, name: string, color: string): GroupHitRegion | undefined {
    const nodes = nodesForTarget(positions, target)
      .map(({ position: [x, y], radius }) => ({ x, y, coreRadius: radius, group: id }))
    if (!nodes.length) return undefined
    const average = nodes.reduce((point, node) => ({ x: point.x + node.x / nodes.length, y: point.y + node.y / nodes.length }), { x: 0, y: 0 })
    const distance = (node: HitSite) => (node.x - average.x) ** 2 + (node.y - average.y) ** 2
    const center = nodes.reduce((nearest, node) => distance(node) < distance(nearest) ? node : nearest)
    return { id, target, name, color, nodes, center, cells: [] }
  }

  const families: GroupHitRegion[] = []
  for (const familyId of familyIds) {
    const family = region({ level: 'family', familyId }, familyId, familyName(config, familyId),
      config.sections[familySections(familyId)[0]].color)
    if (family) families.push(family)

    const instruments: GroupHitRegion[] = []
    for (const { instrument, name, color, sectionId } of familyInstruments(config, familyId)) {
      const instrumentRegion = region({ level: 'instrument', familyId, instrumentId: instrument },
        instrument, name, color ?? config.sections[sectionId].color)
      if (!instrumentRegion) continue
      instruments.push(instrumentRegion)
      cache(`${familyId}/${instrument}`, [{ ...instrumentRegion }])
    }
    cache(familyId, instruments)
  }
  cache('orchestra', families)
  return regions
}

const noRegions: readonly GroupHitRegion[] = []
export function eligibleGroupHitRegions(regions: ReturnType<typeof createGroupHitRegions>, navigation: NavigationState) {
  const key = navigation.level === 'orchestra' ? 'orchestra'
    : navigation.level === 'family' ? navigation.familyId : `${navigation.familyId}/${navigation.instrumentId}`
  return regions.get(key) ?? noRegions
}

export function resolveGroupHit(regions: readonly GroupHitRegion[], navigation: NavigationState, point: ShapePoint) {
  let winner: GroupHitRegion | undefined
  for (const region of regions) {
    // At a shared boundary both cells contain the point. Keep the tie stable.
    if ((!winner || region.id < winner.id) && region.cells.some(cell => cellContains(cell, point))) winner = region
  }
  return { winner, destination: clickDestination(navigation, winner?.target) }
}
