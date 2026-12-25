import assert from 'node:assert/strict'
import * as THREE from 'three'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false, mode: 'test',
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom',
})
const load = name => server.ssrLoadModule('/src/modules/instrument-inspector/composition/' + name + '.ts')
try {
  const { defaultInspectorComposition, inspectorCompositionFor, readInspectorComposition, readInspectorCompositions } = await load('definitions')
  const { fitOverview, framingFill, inspectorFrame, overviewVertices, resolveModelPosition } = await load('overview-fit')
  const { createInspectorOverview } = await load('overview')
  const { createModelFraming } = await server.ssrLoadModule('/src/modules/instrument-inspector/scene/model-framing.ts')
  const { createInstrumentViewSignal } = await server.ssrLoadModule('/src/modules/instrument-inspector/instrument-view.ts')

  assert.deepEqual(inspectorCompositionFor('unknown', 'landscape'), defaultInspectorComposition)
  assert.deepEqual(inspectorCompositionFor('trumpet', 'portrait'), defaultInspectorComposition)
  assert.notDeepEqual(inspectorCompositionFor('trombone', 'portrait'), inspectorCompositionFor('trombone', 'landscape'))
  assert.deepEqual(readInspectorComposition({
    model: { rotation: [Infinity, 0, 0], position: [.1, 2], scale: 5 }, caption: { position: [-1, 0.3] },
  }), defaultInspectorComposition)
  assert.equal(readInspectorComposition({ model: { scale: -1 } }).model.scale, 0.1)
  const anchors = { trombone: { portrait: { model: { scale: .8, rotation: [0, 12, 45], position: [.1, -.2] }, caption: { position: [.26, .8] } } } }
  assert.deepEqual(readInspectorCompositions(JSON.parse(JSON.stringify(anchors))), anchors)
  const workspace = await server.ssrLoadModule('/src/dev/composition-editor/workspace.ts')
  const local = new Map()
  globalThis.localStorage = { getItem: key => local.get(key), setItem: (key, value) => local.set(key, value) }
  const navigation = { draft: { default: { portrait: { title: { x: .6 } } } } }
  workspace.saveWorkspace(workspace.navigationStorageKey, navigation)
  workspace.saveWorkspace(workspace.inspectorStorageKey, { draft: anchors })
  assert.deepEqual(workspace.loadWorkspace(workspace.navigationStorageKey), navigation)
  assert.deepEqual(workspace.loadWorkspace(workspace.inspectorStorageKey).draft, anchors)
  delete globalThis.localStorage

  const { inspectorModelFrame } = await load('frame')
  assert.deepEqual(inspectorModelFrame(390, 844, { left: 8, right: 12, top: 24, bottom: 34 }, 72),
    { left: 12, top: 72, width: 366, height: 700 })
  assert.deepEqual(inspectorModelFrame(844, 390, { left: 20, right: 5, top: 60, bottom: 34 }, 52),
    { left: 20, top: 60, width: 804, height: 270 })
  assert.equal(inspectorModelFrame(390, 50, undefined, 60).height, 1)
  const frame = inspectorFrame(390, 844, { left: 8, right: 12, top: 24, bottom: 34 }, 72)
  assert.deepEqual(frame, { left: 8, top: 24, width: 370, height: 748 })
  const widthLimited = { left: 28, top: 200, width: 340, height: 300 }
  assert.deepEqual(resolveModelPosition(frame, widthLimited, [.2, -.12]), {
    preferred: { x: 74, y: -.12 * frame.height }, resolved: { x: 15, y: -.12 * frame.height }, freedom: { x: 15, y: 224 },
  })
  assert.deepEqual(resolveModelPosition(frame, { ...widthLimited, width: 120, height: 740 }, [.2, -.12]).resolved,
    { x: 74, y: -4 })
  const focal = 900
  const fixture = new THREE.Group()
  const main = new THREE.Mesh(new THREE.BoxGeometry(8, .2, .5))
  fixture.add(main)
  const accessory = new THREE.Mesh(new THREE.BoxGeometry(.2, .2, .5))
  accessory.position.set(4.5, .15, .55)
  fixture.add(accessory)
  const hidden = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10))
  hidden.visible = false
  hidden.position.x = 100
  fixture.add(hidden)
  const points = overviewVertices(fixture)
  assert.equal(points.length, 3 * (main.geometry.attributes.position.count + accessory.geometry.attributes.position.count))
  const fit = fitOverview(points, frame, focal, .01, 1)
  const centered = value => {
    const { bounds } = value
    assert.ok(Math.abs((bounds.left + bounds.width / 2) - (frame.left + frame.width / 2)) < 1e-8)
    assert.ok(Math.abs((bounds.top + bounds.height / 2) - (frame.top + frame.height / 2)) < 1e-8)
    assert.ok(bounds.width <= frame.width * framingFill && bounds.height <= frame.height * framingFill)
  }
  centered(fit)
  assert.ok(Math.abs(fit.bounds.width - frame.width * framingFill) < .02)
  const quarterTurn = points.slice()
  for (let i = 0; i < quarterTurn.length; i += 3) {
    quarterTurn[i] = -points[i + 1]
    quarterTurn[i + 1] = points[i]
  }
  const vertical = fitOverview(quarterTurn, frame, focal, .01, 1)
  centered(vertical)
  assert.ok(vertical.distance < fit.distance * .6)
  assert.ok(vertical.bounds.height > frame.height * .93)
  const reduced = fitOverview(quarterTurn, frame, focal, .01, .7)
  assert.ok(Math.abs(reduced.bounds.height / vertical.bounds.height - .7) < .001)

  // A far-out foreground vertex that falls between sample strides still fits.
  const dense = new Float32Array(150_000 * 3)
  for (let i = 0; i < dense.length; i += points.length) dense.set(points.subarray(0, Math.min(points.length, dense.length - i)), i)
  dense.set([12, 3, 5], 3)
  const verified = fitOverview(dense, frame, focal, .01, 1)
  centered(verified)
  const x = 12 * focal / (verified.distance - 5) + verified.offset.x
  assert.ok(x <= frame.left + frame.width)
  assert.ok(verified.distance > fit.distance)

  let size = { width: 1440, height: 900 }
  const camera = new THREE.PerspectiveCamera(28, size.width / size.height, .01, 1000)
  const controls = { target: new THREE.Vector3(), enableDamping: true, getDistance() { return camera.position.distanceTo(this.target) }, update() { camera.lookAt(this.target) } }
  const stage = { camera, controls, size: () => size, orientation: () => size.width < size.height ? 'portrait' : 'landscape', requestRender() {} }
  const framing = createModelFraming(stage, createInstrumentViewSignal(), () => false, { portrait: 1, landscape: 1 })
  const overview = createInspectorOverview(stage, fixture, 'trombone')
  const landscape = overview.resolve({}, 55)
  assert.equal(landscape.result.profile, 'landscape')
  size = { width: 390, height: 844 }
  const portrait = overview.resolve({}, 55)
  assert.equal(portrait.result.profile, 'portrait')
  framing.applyOverview(portrait.position, portrait.shift)
  camera.updateMatrixWorld()
  const project = mesh => new THREE.Box3().setFromObject(mesh).getCenter(new THREE.Vector3()).project(camera)
  assert.ok(Math.abs(project(main).x) < 1, 'Real Three.js projection follows the fitted camera')
  const beforeProjection = [main, accessory].map(project)
  const beforePose = camera.quaternion.clone()
  const position = [.16, -.25]
  const moved = overview.resolve({ compositionPreview: { profile: 'portrait',
    composition: { ...portrait.result.composition, model: { ...portrait.result.composition.model, position } } } }, 55)
  assert.equal(moved.result.distance, portrait.result.distance)
  assert.equal(moved.result.bounds.width, portrait.result.bounds.width)
  assert.equal(moved.result.bounds.height, portrait.result.bounds.height)
  framing.applyOverview(moved.position, moved.shift)
  camera.updateMatrixWorld()
  assert.ok(beforePose.angleTo(camera.quaternion) < 1e-8)
  for (const [index, mesh] of [main, accessory].entries()) {
    const next = project(mesh), before = beforeProjection[index]
    assert.ok(Math.abs((next.x - before.x) * size.width / 2 - moved.result.placement.resolved.x) < 1e-8)
    assert.ok(Math.abs((before.y - next.y) * size.height / 2 - moved.result.placement.resolved.y) < 1e-8)
  }
  assert.deepEqual(overview.modelFromOrbit(moved.result, false).position, position)
  framing.applyOverview(portrait.position, portrait.shift)
  const distance = camera.position.length()
  camera.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), 1.1)
  controls.update()
  assert.ok(Math.abs(camera.position.length() - distance) < 1e-8)
  const visiblePose = camera.quaternion.clone().invert().multiply(fixture.quaternion)
  const [pitch, yaw, roll] = overview.modelFromOrbit(portrait.result, false).rotation.map(THREE.MathUtils.degToRad)
  const savedPose = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'XYZ'))
  assert.ok(visiblePose.angleTo(savedPose) < 0.00005, 'Saving orbit preserves the visible model orientation')
  const openingPose = fixture.quaternion.clone()
  framing.applyOverview(portrait.position, portrait.shift)
  assert.deepEqual(camera.position.toArray(), portrait.position.toArray())
  assert.deepEqual(fixture.quaternion.toArray(), openingPose.toArray())
  assert.deepEqual(controls.target.toArray(), [0, 0, 0])
  camera.position.multiplyScalar(2)
  controls.update()
  const zoomedPosition = camera.position.toArray()
  const zoomedModel = overview.modelFromOrbit(portrait.result, true)
  assert.ok(zoomedModel.scale < .6 && zoomedModel.scale > .35, 'Native dolly records a smaller framing scale')
  assert.deepEqual(camera.position.toArray(), zoomedPosition, 'Capturing framing does not adjust the camera')
  const deepFixture = new THREE.Mesh(new THREE.BoxGeometry(.4, .6, 8))
  const deepOverview = createInspectorOverview(stage, deepFixture, 'trumpet')
  const endOn = deepOverview.resolve({}, 55)
  framing.applyOverview(endOn.position, endOn.shift)
  const dolly = camera.position.length()
  camera.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2)
  controls.update()
  camera.updateMatrixWorld()
  assert.ok(Math.abs(camera.position.length() - dolly) < 1e-8)
  const projection = new THREE.Vector3(0, 0, 4).project(camera)
  assert.ok(Math.abs(projection.x) > 1, 'Interactive orbit can extend outside the viewport')
  framing.applyOverview(endOn.position, endOn.shift)
  assert.deepEqual(camera.position.toArray(), endOn.position.toArray())
  const sizes = [[1440,900], [1024,768], [844,390], [1920,1080], [390,844],
    [375,667], [430,932], [768,1024], [820,1180]]
  for (const [width, height] of sizes) {
    size = { width, height }
    const profile = stage.orientation()
    const composition = { ...portrait.result.composition, model: { ...portrait.result.composition.model, position } }
    const preview = { profile, composition, reset: 0 }
    const moved = overview.resolve({ compositionPreview: preview }, 55).result
    const centered = overview.resolve({ compositionPreview: { ...preview,
      composition: { ...composition, model: { ...composition.model, position: [0, 0] } } } }, 55).result
    assert.deepEqual(moved.composition.model.position, position)
    assert.equal(moved.distance, centered.distance)
    assert.equal(moved.bounds.width, centered.bounds.width)
    assert.equal(moved.bounds.height, centered.bounds.height)
    assert.ok(moved.bounds.left >= moved.frame.left - .01 && moved.bounds.top >= moved.frame.top - .01)
    assert.ok(moved.bounds.left + moved.bounds.width <= moved.frame.left + moved.frame.width + .01)
    assert.ok(moved.bounds.top + moved.bounds.height <= moved.frame.top + moved.frame.height + .01)
  }
  console.log('Inspector composition schema, storage isolation, vertex coverage, perspective fit, centering, profiles and overview reset passed.')
} finally {
  await server.close()
}
