import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import * as THREE from 'three'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false, mode: 'test',
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom',
})
const load = name => server.ssrLoadModule('/src/modules/instrument-inspector/' + name + '.ts')
const near = (a, b, tolerance = 1e-8) => assert.ok(Math.abs(a - b) <= tolerance, `${a} vs ${b}`)
const sameVector = (a, b) => a.forEach((value, index) => near(value, b[index]))
try {
  const { hotspotCompositionFor, resolveHotspotComposition, readHotspotComposition } = await load('composition/hotspot-compositions')
  const { createInspectorOverview } = await load('composition/overview')
  const { inspectorModelFrame } = await load('composition/frame')
  const { placeHotspotDescription } = await load('composition/hotspot-placement')
  const { createPartFocus } = await load('scene/part-focus')
  const directory = new URL('../src/modules/instrument-inspector/content/hotspots/', import.meta.url)
  let migrated = 0
  let automatic = 0
  for (const name of await readdir(directory)) {
    if (!name.endsWith('.json')) continue
    const id = name.slice(0, -5)
    const { hotspots } = JSON.parse(await readFile(new URL(name, directory), 'utf8'))
    for (const hotspot of hotspots) {
      for (const profile of ['landscape', 'portrait']) {
        const expected = hotspot.view?.[profile] ?? hotspot.view?.landscape ?? hotspot.view?.portrait
        assert.deepEqual(hotspotCompositionFor(id, hotspot.id, profile, () => ({})).camera, expected)
      }
      if (hotspot.view) migrated++
      else automatic++
    }
  }
  assert.equal(migrated, 40)
  assert.equal(automatic, 0)
  const camera = { position: [1, 0, 3], target: [0, 0, 0], duration: .6 }
  const portrait = { position: [0, 1, 4], target: [0, .2, 0], duration: .8 }
  const landscapeEntry = { camera, position: [.2, -.3], description: { position: [.75, .85] } }
  assert.deepEqual(resolveHotspotComposition({ landscape: landscapeEntry }, 'portrait', () => ({ exact: portrait })),
    { camera: portrait, position: undefined, description: undefined })
  assert.equal(resolveHotspotComposition({ landscape: landscapeEntry }, 'portrait', () => ({})).camera, camera)
  assert.equal(resolveHotspotComposition({}, 'portrait', () => ({ fallback: portrait })).camera, portrait)
  assert.equal(resolveHotspotComposition({}, 'portrait', () => ({})).camera, undefined)
  assert.deepEqual(resolveHotspotComposition({ landscape: landscapeEntry }, 'landscape', () => ({}), { position: [-.5, 0] }),
    { ...landscapeEntry, position: [-.5, 0] })
  assert.deepEqual(readHotspotComposition({ camera: { target: [0, 0, 0], position: [0, 0, 0] }, position: [2, .5], description: { position: [0, 2] } }), {})

  let size = { width: 1440, height: 900 }
  let playback = 56
  const sceneCamera = new THREE.PerspectiveCamera(26, size.width / size.height, .01, 1000)
  sceneCamera.position.set(0, 0, 6)
  const controls = { target: new THREE.Vector3(), update() { sceneCamera.lookAt(this.target); sceneCamera.updateMatrixWorld() } }
  const stage = { camera: sceneCamera, controls, size: () => size, requestRender() {}, orientation: () => size.width < size.height ? 'portrait' : 'landscape' }
  const box = new THREE.Mesh(new THREE.BoxGeometry(1, 4, .5))
  const safe = { left: 8, right: 12, top: 24, bottom: 34 }
  const overview = createInspectorOverview(stage, box, 'violin', camera)
  const basisTestPose = { position: [1, .7, 3], target: [.3, -.8, -.2], duration: .6 }
  let roundTripError = 0
  for (const rotation of [[0, 0, 0], [25, 30, -40], [0, 0, 3]]) {
    let runtime
    for (const scale of [1, .6]) {
      overview.resolve({ compositionPreview: { profile: 'landscape', composition: { model: { rotation, scale, position: [scale / 4, -.15] } } } }, playback, safe)
      const actual = overview.toRuntimeCamera(basisTestPose)
      if (runtime) assert.deepEqual(actual, runtime)
      runtime = actual
      let recovered = basisTestPose
      for (let i = 0; i < 100; i++) recovered = overview.toCanonicalCamera(overview.toRuntimeCamera(recovered))
      for (const key of ['position', 'target']) recovered[key].forEach((value, i) => {
        roundTripError = Math.max(roundTripError, Math.abs(value - basisTestPose[key][i]))
        near(value, basisTestPose[key][i], 1e-12)
      })
    }
  }

  const motionPreference = { matches: true }
  globalThis.window = { matchMedia: () => motionPreference }
  const viewShift = { x: 0, y: 0 }
  const framing = {
    viewShift,
    applyViewShift() { sceneCamera.setViewOffset(size.width, size.height, viewShift.x, viewShift.y, size.width, size.height) },
    frameShift: () => ({ x: 0, y: 0 }),
    flushPendingReframe() {},
  }
  const marker = { id: 'existing', object: new THREE.Object3D() }
  marker.object.position.set(.1, -.2, 0)
  let entries = { landscape: { camera }, portrait: { camera: portrait } }
  const style = {}
  let description
  const focus = createPartFocus({
    stage, framing, markers: { find: () => marker }, rig: {}, spotlight: { style }, orbitWhileFocused: false,
    compositionFor: (_, profile) => resolveHotspotComposition(entries, profile, () => ({})),
    toRuntimeCamera: pose => overview.toRuntimeCamera(pose),
    toCanonicalCamera: pose => overview.toCanonicalCamera(pose),
    orientation: stage.orientation,
    referenceFrame: () => inspectorModelFrame(size.width, size.height, safe, playback),
    placeDescription: note => { description = note },
    captureOverviewReturn: pose => () => pose,
    onFocusStart() {}, onPresentation() {},
  })
  const geometry = () => { focus.writeSpotlight(); return focus.geometry() }
  const widthProjected = () => new THREE.Vector3(.2, 0, 0).project(sceneCamera).x - new THREE.Vector3(-.2, 0, 0).project(sceneCamera).x
  focus.apply(marker.id, false, .15)
  const original = geometry()
  const originalWidth = widthProjected()
  const expectedCamera = overview.toRuntimeCamera(camera)
  sameVector(original.runtimeCamera.position, expectedCamera.position)
  sameVector(original.runtimeCamera.target, expectedCamera.target)
  assert.deepEqual(original.offset.resolved, { x: 0, y: 0 })
  entries.landscape = { ...entries.landscape, position: [.14, -.1] }
  focus.reframe(true)
  const translated = geometry()
  assert.deepEqual(translated.runtimeCamera, original.runtimeCamera)
  near(widthProjected(), originalWidth)
  near(translated.projectedAnchor.x - original.projectedAnchor.x, translated.offset.resolved.x)
  near(translated.projectedAnchor.y - original.projectedAnchor.y, translated.offset.resolved.y)
  near(translated.spotlight.radius, original.spotlight.radius)
  entries.landscape.description = landscapeEntry.description
  focus.reframe(true)
  assert.deepEqual(geometry().spotlight, translated.spotlight)
  assert.deepEqual(description, landscapeEntry.description)
  const placed = placeHotspotDescription(original.frame, { width: 410, height: 175 }, description.position)
  assert.notDeepEqual(placed.preferred, placed.resolved)
  assert.ok(placed.resolved.x + 410 <= original.frame.left + original.frame.width)
  assert.ok(placed.resolved.y + 175 <= original.frame.top + original.frame.height)

  for (const [width, height] of [[1920,1080], [1440,900], [1280,800], [1024,768], [844,390], [640,480],
    [820,1180], [768,1024], [430,932], [390,844], [390,740], [375,667], [360,640], [1440,900]]) {
    size = { width, height }
    playback = width < height ? 72 : 56
    focus.reframe()
    framing.applyViewShift()
    const result = geometry()
    const expected = width < height ? portrait : camera
    sameVector(result.canonicalCamera.position, expected.position)
    sameVector(result.canonicalCamera.target, expected.target)
    assert.ok(result.projectedAnchor.x >= result.frame.left - 1e-8 && result.projectedAnchor.x <= result.frame.left + result.frame.width + 1e-8)
    assert.ok(result.projectedAnchor.y >= result.frame.top - 1e-8 && result.projectedAnchor.y <= result.frame.top + result.frame.height + 1e-8)
    near(result.spotlight.radius, .62 * Math.min(width, height))
  }
  assert.deepEqual(geometry().spotlight, translated.spotlight)
  focus.apply(null, true)
  assert.deepEqual(sceneCamera.position.toArray(), [0, 0, 6])
  assert.equal(focus.geometry(), undefined)
  entries = {}
  focus.apply(marker.id, true)
  const automaticPose = geometry().runtimeCamera
  sameVector(automaticPose.target, [.1, -.2, 0])
  sameVector(automaticPose.position, [.1, -.2, 6 * .22])
  focus.apply(null, true)
  sceneCamera.position.set(1.5, .8, 4)
  controls.target.set(.1, -.2, .3)
  controls.update()
  Object.assign(viewShift, { x: 37, y: -26 })
  const interactive = {
    position: sceneCamera.position.toArray(), target: controls.target.toArray(),
    quaternion: sceneCamera.quaternion.toArray(), shift: { ...viewShift },
  }
  focus.apply(marker.id, true)
  focus.apply(marker.id, true)
  focus.apply(null, true)
  assert.deepEqual(sceneCamera.position.toArray(), interactive.position)
  assert.deepEqual(controls.target.toArray(), interactive.target)
  assert.deepEqual(sceneCamera.quaternion.toArray(), interactive.quaternion)
  assert.deepEqual(viewShift, interactive.shift)
  motionPreference.matches = false
  focus.apply(marker.id, false, .15)
  assert.equal(focus.focusedPartId(), marker.id, 'selection is acknowledged before camera movement')
  assert.deepEqual(sceneCamera.position.toArray(), interactive.position)
  focus.cancelPendingEntry()
  assert.equal(focus.ownsCamera(), false)
  assert.deepEqual(sceneCamera.position.toArray(), interactive.position)
  assert.deepEqual(viewShift, interactive.shift)
  focus.dispose()
  console.log(`Verified ${migrated} migrated hotspots, precedence, independent positions, resize and restoration. Maximum matrix round-trip error ${roundTripError}.`)
} finally {
  delete globalThis.window
  await server.close()
}
