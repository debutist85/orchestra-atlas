import { listeningEngine } from '../listening'
import { createMapActivitySource } from '../orchestra-map/activity-source'
import type { OrchestraScene } from '../orchestra-map/three/OrchestraScene'

export function connectMapActivity(scene: OrchestraScene) {
  const reader = listeningEngine.activity
  scene.setActivitySource(createMapActivitySource(reader.read))
  const unsubscribe = reader.subscribe(() => scene.refreshActivity())
  void reader.load()
  return () => { unsubscribe(); scene.setActivitySource(null) }
}
