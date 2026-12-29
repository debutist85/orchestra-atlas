import type { ModelObservation } from './observation'
import * as THREE from 'three'

// Let the browser paint the loading hint between uploads. One individual
// texture upload cannot be interrupted, but the whole model needn't occupy
// one frame. Resources stay in this renderer's GPU cache for its first draw.
const yieldToPaint = () => new Promise<void>(resolve => {
  requestAnimationFrame(() => { setTimeout(resolve, 0) })
})

export async function prepareModel(
  renderer: Pick<THREE.WebGLRenderer, 'initTexture' | 'compileAsync'>,
  model: THREE.Object3D,
  scene: THREE.Scene,
  camera: THREE.Camera,
  cancelled: () => boolean,
  yieldFrame = yieldToPaint,
  observe?: ModelObservation,
) {
  observe?.('textures:discover')
  const textures = new Set<THREE.Texture>()
  model.traverse(object => {
    const material = (object as THREE.Mesh).material
    for (const item of Array.isArray(material) ? material : material ? [material] : []) {
      for (const value of Object.values(item)) {
        if (value && (value as THREE.Texture).isTexture) textures.add(value as THREE.Texture)
      }
    }
  })
  observe?.('textures:start', { unique: textures.size })
  let yieldMs = 0, initMs = 0, calls = 0
  for (const texture of textures) {
    const beforeYield = observe ? performance.now() : 0
    await yieldFrame()
    if (cancelled()) return false
    const beforeInit = observe ? performance.now() : 0
    renderer.initTexture(texture)
    if (observe) {
      initMs += performance.now() - beforeInit
      yieldMs += beforeInit - beforeYield
      calls++
    }
  }
  observe?.('textures:end', { yieldMs, initMs, calls })
  const beforeCompileYield = observe ? performance.now() : 0
  await yieldFrame()
  if (cancelled()) return false
  observe?.('shader:start', { yieldMs: performance.now() - beforeCompileYield })
  await renderer.compileAsync(model, camera, scene)
  observe?.('shader:end')
  return !cancelled()
}
