import type { ModelObservation } from './observation'
import type * as THREE from 'three'
import type { InspectionStage } from './inspection-stage'
import { releaseModelResources } from './gpu-resources'
import { instantiateModel } from './model-resource'
import { prepareModel } from './prepare-model'

export type ModelStatus = 'idle' | 'loading' | 'preparing' | 'ready' | 'error'
export type ModelState = { status: ModelStatus; error?: unknown }

// Separate from WebGL construction so cancellation and readiness can be
// verified without a GPU. An inspector owns scene instances, while decoded
// geometry/textures remain in the shared resource cache.
export function createModelSession(
  stage: InspectionStage,
  instantiate = instantiateModel,
  prepare = prepareModel,
  observe?: ModelObservation,
  prepareScene?: (stale: () => boolean) => Promise<void>,
) {
  let generation = 0
  let disposed = false
  let model: THREE.Object3D | undefined
  let state: ModelState = { status: 'idle' }
  const listeners = new Set<(state: ModelState) => void>()
  let finishPending: (() => void) | undefined
  const publish = (next: ModelState) => {
    state = next
    for (const listener of listeners) listener(next)
  }
  const detach = () => {
    generation++
    finishPending?.()
    finishPending = undefined
    if (model) {
      // Before the renderer goes: its GPU copies and listeners on the shared,
      // cached resources (gpu-resources.ts).
      releaseModelResources(model)
      model.removeFromParent()
    }
    model = undefined
  }
  return {
    getModel: () => model,
    getState: () => state,
    onState(listener: (state: ModelState) => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    async loadModel(url: string, configure?: (model: THREE.Object3D) => void): Promise<THREE.Object3D | undefined> {
      if (disposed) return undefined
      detach()
      const current = generation
      const stale = () => disposed || generation !== current
      stage.beginPreparation()
      publish({ status: 'loading' })
      try {
        observe?.('resource:request')
        const loaded = await instantiate(url, observe)
        if (stale()) return undefined
        model = loaded
        observe?.('attach:start')
        stage.scene.add(loaded)
        observe?.('attach:end')
        observe?.('configure:start')
        configure?.(loaded)
        observe?.('configure:end')
        if (stale()) return undefined
        publish({ status: 'preparing' })
        if (prepareScene) {
          await prepareScene(stale)
          if (stale()) return undefined
        }
        if (!await prepare(stage.renderer, loaded, stage.scene, stage.camera, stale, undefined, observe) || stale()) return undefined
        // Readiness means the first actual model frame, rather than merely
        // the completion of parsing or GPU preparation.
        return await new Promise<THREE.Object3D | undefined>((resolve, reject) => {
          const unsubscribeError = stage.onError(error => {
            unsubscribe()
            unsubscribeError()
            finishPending = undefined
            reject(error)
          })
          const unsubscribe = stage.onRender(() => {
            if (stale() || !stage.size().width || !stage.size().height) return
            finishPending = undefined
            unsubscribe()
            unsubscribeError()
            observe?.('frame:ready')
            publish({ status: 'ready' })
            resolve(loaded)
          })
          finishPending = () => { unsubscribe(); unsubscribeError(); resolve(undefined) }
          stage.finishPreparation(observe)
        })
      } catch (error) {
        if (stale()) return undefined
        detach()
        stage.finishPreparation()
        observe?.('model:error', { message: String(error) })
        publish({ status: 'error', error })
        throw error
      }
    },
    cancelModel() {
      if (disposed) return
      detach()
      stage.finishPreparation()
      publish({ status: 'idle' })
    },
    dispose() {
      if (disposed) return
      disposed = true
      detach()
      listeners.clear()
    },
  }
}
