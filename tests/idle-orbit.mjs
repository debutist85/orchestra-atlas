import assert from 'node:assert/strict'

// The rotation affordance traces a shallow upper arc, eased in from rest.
export async function verifyIdleOrbit(server) {
  const { idleOrbitOffset, idleOrbitPolarOffset, createIdleOrbit, rotationDiscovered, markRotationDiscovered } = await server.ssrLoadModule('/src/modules/instrument-inspector/scene/idle-orbit.ts')
  const { instrumentExplorerConfig } = await server.ssrLoadModule('/src/modules/instrument-inspector/config.ts')
  const settings = instrumentExplorerConfig.idleOrbit
  const degrees = radians => radians * 180 / Math.PI

  assert.ok(settings.amplitudeDeg >= 3 && settings.amplitudeDeg <= 5, 'a few degrees either way')
  assert.ok(settings.periodSeconds >= 7 && settings.periodSeconds <= 10, 'a slow cycle')
  assert.equal(idleOrbitOffset(0, settings), 0, 'starts at the resting pose')
  // Eased in: the first step is far smaller than an un-eased sine's.
  const early = idleOrbitOffset(0.1, settings)
  const raw = settings.amplitudeDeg * Math.PI / 180 * Math.sin(0.1 / settings.periodSeconds * Math.PI * 2)
  assert.ok(Math.abs(early) < Math.abs(raw) * 0.05, 'no jolt at the start')
  // After the ramp, the full amplitude, never beyond it.
  let peak = 0
  for (let t = 0; t < settings.periodSeconds * 3; t += 0.01) peak = Math.max(peak, Math.abs(degrees(idleOrbitOffset(t, settings))))
  assert.ok(peak <= settings.amplitudeDeg + 1e-9 && peak > settings.amplitudeDeg * 0.99, 'reaches but never exceeds the amplitude')
  // Periodic once eased in.
  const t = settings.rampSeconds + 1.3
  assert.ok(Math.abs(idleOrbitOffset(t, settings) - idleOrbitOffset(t + settings.periodSeconds, settings)) < 1e-9)

  assert.equal(Math.abs(idleOrbitPolarOffset(0, settings)), 0, 'vertical motion also starts at rest')
  const horizontalRadius = settings.amplitudeDeg * Math.PI / 180
  const verticalRadius = settings.verticalAmplitudeDeg * Math.PI / 180
  for (let elapsed = settings.periodSeconds; elapsed < settings.periodSeconds * 2; elapsed += 0.05) {
    const horizontal = idleOrbitOffset(elapsed, settings)
    const vertical = idleOrbitPolarOffset(elapsed, settings)
    assert.ok(vertical <= 1e-12 && vertical >= -verticalRadius - 1e-12, 'camera traces only the upper arc')
    assert.ok(Math.abs((horizontal / horizontalRadius) ** 2 + (vertical / verticalRadius) ** 2 - 1) < 1e-9, 'both axes follow one ellipse')
  }
  assert.ok(Math.abs(idleOrbitPolarOffset(settings.periodSeconds, settings)) > verticalRadius * 0.99, 'passes above the centre')
  assert.ok(Math.abs(idleOrbitPolarOffset(settings.periodSeconds * 1.25, settings)) < 1e-9, 'returns to base elevation at the side')
  const endpoint = settings.periodSeconds * 1.25
  const step = 0.0001
  for (const sample of [idleOrbitOffset, idleOrbitPolarOffset]) {
    assert.ok(Math.abs(sample(endpoint + step, settings) - sample(endpoint, settings)) / step < 0.0001, 'both axes reverse smoothly')
  }

  // Exercise the actual frame callback: distance and target stay fixed, polar
  // limits are respected, and stop leaves the current pose for a drag to inherit.
  const THREE = await import('three')
  const camera = new THREE.PerspectiveCamera()
  camera.position.set(0, 0, 5)
  const target = new THREE.Vector3()
  const originalRequest = globalThis.requestAnimationFrame
  const originalCancel = globalThis.cancelAnimationFrame
  let callback
  let requests = 0
  let cancelled = false
  globalThis.requestAnimationFrame = frame => { callback = frame; return ++requests }
  globalThis.cancelAnimationFrame = () => { cancelled = true }
  try {
    const controls = { target, minPolarAngle: Math.PI / 2 - verticalRadius / 2, maxPolarAngle: Math.PI - 0.01 }
    const orbit = createIdleOrbit({ camera, controls, requestRender() {} }, settings)
    const start = performance.now()
    orbit.start()
    orbit.start()
    assert.equal(requests, 1, 'starting twice never creates duplicate loops')
    callback(start + settings.periodSeconds * 1000)
    const angle = new THREE.Spherical().setFromVector3(camera.position).phi
    assert.ok(angle >= controls.minPolarAngle - 1e-9, 'arc respects OrbitControls polar limits')
    assert.ok(Math.abs(camera.position.distanceTo(target) - 5) < 1e-9, 'radius stays fixed')
    const held = camera.position.clone()
    orbit.stop()
    assert.equal(orbit.running(), false)
    assert.ok(cancelled)
    assert.deepEqual(camera.position.toArray(), held.toArray(), 'stopping holds both angles')
    assert.deepEqual(target.toArray(), [0, 0, 0])
  } finally {
    globalThis.requestAnimationFrame = originalRequest
    globalThis.cancelAnimationFrame = originalCancel
  }

  assert.equal(rotationDiscovered(), false)
  markRotationDiscovered()
  assert.equal(rotationDiscovered(), true, 'one turn of any instrument retires the affordance on all of them for the session')
  markRotationDiscovered()
  assert.equal(rotationDiscovered(), true)
}
