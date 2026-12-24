import { familyInstrumentIds } from '../../domain/orchestra'
import { orchestraSceneConfig } from './config'
import { familyIds, familyInstruments, type FamilyId } from './navigation/navigation'
import type { OrchestraInstrument } from './config'

export const instrumentCatalog = familyIds.flatMap(familyId =>
  familyInstruments(orchestraSceneConfig, familyId).map(group => ({ ...group, familyId })),
)
export type FamilySelection = 'none' | 'partial' | 'all'
export function familySelection(id: FamilyId, selected: readonly OrchestraInstrument[]): FamilySelection {
  const ids = familyInstrumentIds(id)
  const count = ids.filter(instrument => selected.includes(instrument)).length
  return count === 0 ? 'none' : count === ids.length ? 'all' : 'partial'
}

export { familyInstrumentIds, highlightedInstrumentIds } from '../../domain/orchestra'
