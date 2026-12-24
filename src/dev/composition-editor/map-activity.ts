import { listeningEngine } from '../../modules/audio-engine'
import { createMapActivitySource } from '../../modules/orchestra-map'
import type { OrchestraScene } from '../../modules/orchestra-map/rendering/OrchestraScene'

export function connectMapActivity(scene: OrchestraScene) {
  const reader = listeningEngine.activity
  scene.setActivitySource(createMapActivitySource(reader.read))
  const unsubscribe = reader.subscribe(() => scene.refreshActivity())
  void reader.load()
  return () => { unsubscribe(); scene.setActivitySource(null) }
}
