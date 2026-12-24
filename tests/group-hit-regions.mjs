import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' })
try {
  const { orchestraSceneConfig } = await server.ssrLoadModule('/src/modules/orchestra-map/config.ts')
  const { createOrchestraPositions } = await server.ssrLoadModule('/src/modules/orchestra-map/rendering/seating.ts')
  const { createGroupHitRegions, eligibleGroupHitRegions, resolveGroupHit } =
    await server.ssrLoadModule('/src/modules/orchestra-map/navigation/group-hit-regions.ts')
  const { buildHitCells, cellContains } = await server.ssrLoadModule('/src/modules/orchestra-map/navigation/hit-region-cells.ts')
  const { hitRegionOutline } = await server.ssrLoadModule('/src/modules/orchestra-map/navigation/hit-region-outline.ts')
  const positions = createOrchestraPositions(orchestraSceneConfig)
  const regions = createGroupHitRegions(orchestraSceneConfig, positions)
  const orchestra = { level: 'orchestra' }
  const strings = { level: 'family', familyId: 'strings' }
  const stringsRegions = eligibleGroupHitRegions(regions, strings)
  const violin = stringsRegions.find(region => region.id === 'violin')
  const active = eligibleGroupHitRegions(regions, violin.target)
  assert.equal(active.length, 1)
  assert.deepEqual(active[0].target, violin.target)
  assert.equal(eligibleGroupHitRegions(regions, orchestra).length, 5)
  assert.equal(resolveGroupHit(stringsRegions, strings, violin.center).destination?.instrumentId, 'violin')
  assert.equal(resolveGroupHit(active, violin.target, violin.center).destination, undefined)
  assert.deepEqual(resolveGroupHit(active, violin.target, { x: 100, y: 100 }).destination, strings)
  assert.deepEqual(resolveGroupHit(stringsRegions, strings, { x: 100, y: 100 }).destination, orchestra)

  for (const [context, groups] of regions) {
    for (const group of groups) {
      for (const node of group.nodes) {
        const owners = groups.filter(candidate => candidate.cells.some(cell => cellContains(cell, node)))
        assert.deepEqual(owners.map(owner => owner.id), [group.id], `${context}: every visible node has one correct owner`)
      }
      const outline = hitRegionOutline(group.cells)
      assert.ok(outline.length > 0)
      assert.equal(outline.match(/M/g).length, outline.match(/Z/g).length, `${context}/${group.id}: outlines close`)
    }
  }

  const root = eligibleGroupHitRegions(regions, orchestra)
  const brass = root.find(group => group.id === 'brass')
  const woodwinds = root.find(group => group.id === 'woodwinds')
  assert.ok(woodwinds.nodes.every(node => !brass.cells.some(cell => cellContains(cell, node))))
  const nearestBrass = brass.nodes.flatMap((a, i) => brass.nodes.slice(i + 1).map(b =>
    ({ a, b, d: Math.hypot(a.x - b.x, a.y - b.y) }))).sort((a, b) => a.d - b.d)[0]
  assert.equal(resolveGroupHit(root, orchestra, { x: (nearestBrass.a.x + nearestBrass.b.x) / 2,
    y: (nearestBrass.a.y + nearestBrass.b.y) / 2 }).winner?.id, 'brass')

  const seat = (x, y, group = 'a', coreRadius = .24) => ({ x, y, group, coreRadius })
  const ownersAt = (cells, x, y) => [...new Set(cells.filter(cell => cellContains(cell, { x, y })).map(cell => cell.center.group))]
  const pair = buildHitCells([seat(0, 0), seat(1, 0)], 1)
  assert.deepEqual(ownersAt(pair, .5, 0), ['a'], 'nearby seats join')
  assert.deepEqual(ownersAt(pair, .5, .8), [], 'nearby seats do not create a wide rectangle')
  const distant = buildHitCells([seat(0, 0), seat(3, 0)], 1)
  assert.deepEqual(ownersAt(distant, 1.5, 0), [], 'large gaps stay empty')
  assert.equal(hitRegionOutline(distant).match(/M/g).length, 2)
  const curved = buildHitCells(Array.from({ length: 8 }, (_, i) =>
    seat(1.4 * Math.cos(i * Math.PI / 4), 1.4 * Math.sin(i * Math.PI / 4))), 1.1)
  assert.deepEqual(ownersAt(curved, 0, 0), [], 'a curved ring retains its interior hole')
  assert.equal(hitRegionOutline(curved).match(/M/g).length, 2)
  const overlap = buildHitCells([seat(0, 0, 'a', .25), seat(.55, 0, 'b', .1)], 1)
  assert.deepEqual(ownersAt(overlap, .22, 0), ['a'], 'direct hits remain in the node core')
  assert.deepEqual(ownersAt(overlap, .56, 0), ['b'])
  for (let x = .015; x < .55; x += .015) assert.ok(ownersAt(overlap, x, .01).length <= 1)
  console.log('Passed local connections, disconnected regions, holes, direct hits, group ownership, and back navigation.')
} finally {
  await server.close()
}
