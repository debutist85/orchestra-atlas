import { mapSelection, type EnsembleController } from '../../modules/orchestra-map'
import { useListeningLockStore } from './listening-lock-store'
import { instrumentCatalog, type OrchestraInstrument } from '../../domain/orchestra'
import { audioSelection, type AudioSelection } from '../../modules/audio-engine'

const orchestra = audioSelection({ level: 'orchestra' })

export function effectiveAudioSelection(members: readonly OrchestraInstrument[] = []): AudioSelection {
  if (useListeningLockStore.getState().lockFullOrchestra) return orchestra
  if (members.length === instrumentCatalog.length) return orchestra
  if (members.length) {
    const selected = new Set(members)
    return {
      selectedInstrumentIds: instrumentCatalog.map(group => group.instrument).filter(id => selected.has(id)),
      effectiveListeningMode: 'ensemble',
    }
  }
  return audioSelection(mapSelection.getSnapshot())
}

type EnsembleMembership = Pick<EnsembleController, 'subscribe' | 'getSelectedInstrumentIds'>

export function connectListeningEngine(
  engine: { applySelection: (selection: AudioSelection) => void; load?: () => Promise<void> },
  ensemble?: EnsembleMembership,
) {
  let previous: AudioSelection | undefined
  const apply = () => {
    const next = effectiveAudioSelection(ensemble?.getSelectedInstrumentIds())
    if (previous?.effectiveListeningMode === next.effectiveListeningMode
      && previous.selectedFamilyId === next.selectedFamilyId
      && previous.selectedInstrumentIds.length === next.selectedInstrumentIds.length
      && previous.selectedInstrumentIds.every((id, index) => id === next.selectedInstrumentIds[index])) return
    previous = next
    engine.applySelection(next)
  }
  const stopNavigation = mapSelection.subscribe(() => {
    if (!ensemble?.getSelectedInstrumentIds().length) apply()
  })
  const stopLock = useListeningLockStore.subscribe(apply)
  const stopEnsemble = ensemble?.subscribe(apply)
  apply()
  void engine.load?.()
  return () => { stopNavigation(); stopLock(); stopEnsemble?.() }
}
