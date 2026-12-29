import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false }, appType: 'custom' })
try {
  const { familyChanges, seatTrajectories } = await server.ssrLoadModule('/src/modules/orchestra-map/ensemble/ensemble-family-motion.ts')
  const { revealDestination } = await server.ssrLoadModule('/src/modules/orchestra-map/ensemble/ensemble-layout.ts')
  const separated = ['/brass/horn', '/strings/cello', '/brass/trumpet', '/woodwinds/flute', '/brass/trombone']
  const consolidated = ['/brass', '/strings/cello', '/woodwinds/flute']
  assert.deepEqual([...familyChanges(separated, consolidated).outgoing], ['/brass/horn', '/brass/trumpet', '/brass/trombone'])
  assert.deepEqual([...familyChanges(separated, consolidated).incoming], ['/brass'])
  assert.deepEqual([...familyChanges(consolidated, separated).incoming], ['/brass/horn', '/brass/trumpet', '/brass/trombone'])
  const seat = (id, x, radius) => ({ id, color: '#fc3', instrument: 'horn', x, y: 30, radius, opacity: 1 })
  const paths = seatTrajectories([seat('first', 10, 4), seat('second', -10, 5)],
    [seat('third', 130, 2), seat('first', 120, 2)], true, 50)
  assert.deepEqual(paths.map(path => [path.start.id, path.start.x, path.end.x, path.end.radius, path.entering, path.leaving]),
    [['first', 10, 70, 2, false, false], ['second', -10, -60, 5, false, true], ['third', 130, 80, 2, true, false]])

  const before = { entries: new Map(separated.map(path => [path, {}])) }
  const after = { entries: new Map([['/brass', { rect: { left: 260, right: 350 } }]]),
    viewport: { left: 100 }, horizontal: true, extent: 80, offset: 0, maximum: 200 }
  const brass = [{ group: { level: 'family', familyId: 'brass' } }]
  const members = ['horn', 'trumpet', 'trombone']
  assert.equal(revealDestination(before, after, brass, members, [...members, 'tuba']), 160)
  after.extent = 90
  after.entries.get('/brass').rect = { left: 105, right: 190 }
  assert.equal(revealDestination(before, after, brass, members, [...members, 'tuba']), 0)
  console.log('Passed stable seat correspondence, interrupted geometry, orientation, and oversized/no-op reveal policy.')
} finally {
  await server.close()
}
