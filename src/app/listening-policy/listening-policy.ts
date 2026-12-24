import { mapSelection } from '../../modules/orchestra-map'
import { useListeningLockStore } from './listening-lock-store'
import { audioSelection, type AudioSelection } from '../../modules/audio-engine'

export function effectiveAudioSelection(): AudioSelection {
  const locked = useListeningLockStore.getState().lockFullOrchestra
  return audioSelection(locked ? { level: 'orchestra' } : mapSelection.getSnapshot())
}

export function connectListeningEngine(engine: { applySelection: (selection: AudioSelection) => void; load?: () => Promise<void> }) {
  const apply = () => engine.applySelection(effectiveAudioSelection())
  apply()
  const stopNavigation = mapSelection.subscribe(apply)
  const stopLock = useListeningLockStore.subscribe(apply)
  void engine.load?.()
  return () => { stopNavigation(); stopLock() }
}
