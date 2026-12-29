import { orchestraSceneConfig } from '../config'
import { createOrchestraPositions } from '../rendering/seating'
import { nodeBaseColor } from '../utils/node-color'
import { groupBounds, nodesForTarget, type GroupReference } from '../composition/composition'
import { familyIds, familyInstrumentIds, familyNames, instrumentMetadata, type FamilyId, type OrchestraInstrument } from '../../../domain/orchestra'
import { findRoutedInstrument, navigationPath } from '../navigation/navigation-path'

export type EnsembleEntry = Readonly<{ group: Readonly<GroupReference> }>
export type EnsembleSnapshot = readonly EnsembleEntry[]
export type FamilyMembership = 'none' | 'partial' | 'full'

const storageKey = 'orchestra-atlas.personal-ensemble'
const nodes = createOrchestraPositions(orchestraSceneConfig)

function validGroup(group: GroupReference | undefined): group is GroupReference {
  if (!group || !familyIds.includes(group.familyId)) return false
  return group.level === 'family' ||
    (group.level === 'instrument' && instrumentMetadata(group.instrumentId)?.familyId === group.familyId)
}

export function groupName(group: GroupReference) {
  const family = familyNames[group.familyId]
  return group.level === 'family' ? family : instrumentMetadata(group.instrumentId)?.name ?? family
}

function familyMembership(ids: readonly OrchestraInstrument[], members: readonly OrchestraInstrument[]): FamilyMembership {
  const count = members.filter(id => ids.includes(id)).length
  return count === 0 ? 'none' : count === members.length ? 'full' : 'partial'
}

// Keep a complete family's members together at its earliest represented slot.
// When one member is removed, the others are already in hierarchy order.
function groupFullFamily(ids: readonly OrchestraInstrument[], members: readonly OrchestraInstrument[]) {
  if (familyMembership(ids, members) !== 'full') return ids
  const first = ids.findIndex(id => members.includes(id))
  return [...ids.slice(0, first), ...members, ...ids.slice(first).filter(id => !members.includes(id))]
}

function projectEnsemble(ids: readonly OrchestraInstrument[], eligible: ReadonlyMap<FamilyId, readonly OrchestraInstrument[]>) {
  const memberships = new Map(familyIds.map(family => [family, familyMembership(ids, eligible.get(family)!)]))
  const shown = new Set<FamilyId>()
  const entries: EnsembleSnapshot = Object.freeze(ids.flatMap(instrumentId => {
    const { familyId } = instrumentMetadata(instrumentId)!
    if (memberships.get(familyId) !== 'full' || eligible.get(familyId)!.length === 1 && familyInstrumentIds(familyId).length > 1) return [entry({ level: 'instrument', instrumentId, familyId })]
    if (shown.has(familyId)) return []
    shown.add(familyId)
    return [entry({ level: 'family', familyId })]
  }))
  return { entries, memberships }
}

function entry(group: GroupReference): EnsembleEntry {
  return Object.freeze({ group: Object.freeze(group) })
}

const miniatures = new Map<string, ReturnType<typeof createMiniature>>()
function createMiniature(group: GroupReference) {
  const seats = nodesForTarget(nodes, group)
  const bounds = groupBounds(seats)
  if (!bounds) return null
  const pad = Math.max(bounds.right - bounds.left, bounds.top - bounds.bottom) * 0.1
  return {
    viewBox: [bounds.left - pad, -bounds.top - pad, bounds.right - bounds.left + pad * 2, bounds.top - bounds.bottom + pad * 2].join(' '),
    lights: seats.map(node => ({ id: node.id, instrument: node.instrument, x: node.position[0], y: -node.position[1], radius: node.radius,
      color: orchestraSceneConfig.polarGrid.monochromeGrid ? orchestraSceneConfig.sections.grid.color : nodeBaseColor(node, orchestraSceneConfig) })),
  }
}
export function miniatureFor(group: GroupReference) {
  const key = navigationPath(group)
  if (!miniatures.has(key)) miniatures.set(key, createMiniature(group))
  return miniatures.get(key)
}

function storedInstrument(value: unknown) {
  return typeof value === 'string' ? findRoutedInstrument(value) : undefined
}

function loadEnsemble(canPinInstrument: (id: OrchestraInstrument) => boolean, eligible: ReadonlyMap<FamilyId, readonly OrchestraInstrument[]>) {
  const ids = new Set<OrchestraInstrument>()
  let migrated = false
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    if (Array.isArray(saved)) {
      migrated = true
      for (const value of saved) {
        const group = value?.group
        if (!group || !familyIds.includes(group.familyId)) continue
        if (group.level === 'family') {
          for (const id of familyInstrumentIds(group.familyId)) ids.add(id)
        } else if (group.level === 'instrument') {
          const instrument = storedInstrument(group.instrumentId)
          if (instrument && instrument.familyId === group.familyId) ids.add(instrument.instrument)
        }
      }
    } else if (saved?.version === 2 && Array.isArray(saved.selectedInstrumentIds)) {
      for (const value of saved.selectedInstrumentIds) {
        const instrument = storedInstrument(value)
        if (instrument) ids.add(instrument.instrument)
      }
    }
  } catch { /* Missing or unusable storage starts an empty session. */ }
  const ordered = familyIds.reduce<readonly OrchestraInstrument[]>((ordered, family) =>
    groupFullFamily(ordered, eligible.get(family)!), [...ids].filter(canPinInstrument))
  return { ordered, migrated }
}

function saveEnsemble(selectedInstrumentIds: readonly OrchestraInstrument[]) {
  try { localStorage.setItem(storageKey, JSON.stringify({ version: 2, selectedInstrumentIds })) }
  catch { /* The in-memory ensemble remains usable when storage is disabled. */ }
}

export function createEnsembleController(canPinInstrument: (id: OrchestraInstrument) => boolean = () => true) {
  const eligible = new Map(familyIds.map(id => [id, familyInstrumentIds(id).filter(canPinInstrument)]))
  const { ordered, migrated } = loadEnsemble(canPinInstrument, eligible)
  let selected = Object.freeze(ordered)
  let projection = projectEnsemble(selected, eligible)
  const listeners = new Set<() => void>()
  if (migrated) saveEnsemble(selected)

  const replaceSelection = (ids: readonly OrchestraInstrument[]) => {
    selected = Object.freeze(ids)
    projection = projectEnsemble(selected, eligible)
    saveEnsemble(selected)
    for (const listener of listeners) listener()
  }

  const canPin = (group: GroupReference) => validGroup(group) && (group.level === 'family'
    ? eligible.get(group.familyId)!.length > 0 : canPinInstrument(group.instrumentId))

  const setPinned = (group: GroupReference, pinned: boolean) => {
    if (!canPin(group)) return
    const family = eligible.get(group.familyId)!
    const members = group.level === 'family' ? family : [group.instrumentId]
    const changed = members.filter(id => selected.includes(id) !== pinned)
    if (!changed.length) return
    replaceSelection(pinned
      ? groupFullFamily([...selected, ...changed], family)
      : selected.filter(id => !changed.includes(id)))
  }

  const getFamilyMembership = (familyId: FamilyId) => projection.memberships.get(familyId) ?? 'none'
  const isInstrumentSelected = (id: OrchestraInstrument) => selected.includes(id)
  const toggle = (group: GroupReference) => setPinned(group, group.level === 'family'
    ? getFamilyMembership(group.familyId) !== 'full' : !isInstrumentSelected(group.instrumentId))

  return {
    getSnapshot: () => projection.entries,
    getSelectedInstrumentIds: () => selected,
    getFamilyMembership,
    canPin,
    isInstrumentSelected,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    clear() { if (selected.length) replaceSelection([]) },
    setPinned,
    toggle,
  }
}

export type EnsembleController = ReturnType<typeof createEnsembleController>
