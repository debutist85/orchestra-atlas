import { useListeningLockStore } from '../../app/listening-policy/listening-lock-store'
import { TuttiSwitch } from '../TuttiSwitch'

export function FullOrchestraLock() {
  const locked = useListeningLockStore(state => state.lockFullOrchestra)
  const toggle = useListeningLockStore(state => state.toggleLockFullOrchestra)
  return <TuttiSwitch checked={locked} onToggle={toggle} />
}
