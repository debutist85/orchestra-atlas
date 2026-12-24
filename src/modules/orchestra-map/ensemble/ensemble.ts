import { orchestraSceneConfig } from '../config'
import { createOrchestraPositions } from '../rendering/seating'
import { nodeBaseColor } from '../utils/node-color'
import { groupBounds, nodesForTarget, type GroupReference } from '../composition/composition'
import { familyIds, familyNames, instrumentMetadata, sameNavigation } from '../../../domain/orchestra'
import { navigationPath } from '../navigation/navigation-path'

export type EnsembleEntry = { group: GroupReference; muted: boolean }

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

export function ensembleInstrumentIds(group: GroupReference) {
  return nodesForTarget(nodes, group).map(node => node.instrument)
}

export function updateEnsemble(entries: EnsembleEntry[], group: GroupReference, pinned: boolean) {
  const exists = entries.some(entry => sameNavigation(entry.group, group))
  if (exists === pinned) return entries
  return pinned ? [...entries, { group, muted: false }]
    : entries.filter(entry => !sameNavigation(entry.group, group))
}

const miniatures = new Map<string, ReturnType<typeof createMiniature>>()
function createMiniature(group: GroupReference) {
  const seats = nodesForTarget(nodes, group)
  const bounds = groupBounds(seats)
  if (!bounds) return null
  const pad = Math.max(bounds.right - bounds.left, bounds.top - bounds.bottom) * 0.1
  return {
    viewBox: [bounds.left - pad, -bounds.top - pad, bounds.right - bounds.left + pad * 2, bounds.top - bounds.bottom + pad * 2].join(' '),
    lights: seats.map(node => ({ id: node.id, x: node.position[0], y: -node.position[1], radius: node.radius,
      color: orchestraSceneConfig.polarGrid.monochromeGrid ? orchestraSceneConfig.sections.grid.color : nodeBaseColor(node, orchestraSceneConfig) })),
  }
}
export function miniatureFor(group: GroupReference) {
  const key = navigationPath(group)
  if (!miniatures.has(key)) miniatures.set(key, createMiniature(group))
  return miniatures.get(key)
}

export function loadEnsemble(): EnsembleEntry[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    if (!Array.isArray(saved)) return []
    return saved.reduce<EnsembleEntry[]>((entries, value) => {
      const group = value?.group
      if (!validGroup(group)) return entries
      const next = updateEnsemble(entries, group, true)
      if (next !== entries) next[next.length - 1].muted = value.muted === true
      return next
    }, [])
  } catch {
    return []
  }
}

export function saveEnsemble(entries: readonly EnsembleEntry[]) {
  try { localStorage.setItem(storageKey, JSON.stringify(entries)) } catch { /* Storage can be disabled. */ }
}

export type EnsembleSnapshot = readonly Readonly<{ group: Readonly<GroupReference>; muted: boolean }>[]

function freezeEntries(entries: EnsembleEntry[]): EnsembleSnapshot {
  return Object.freeze(entries.map(({ group, muted }) => Object.freeze({ group: Object.freeze({ ...group }), muted })))
}

export function createEnsembleController() {
  let snapshot = freezeEntries(loadEnsemble())
  const listeners = new Set<() => void>()

  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    setPinned(group: GroupReference, pinned: boolean) {
      if (!validGroup(group)) return
      const entries = [...snapshot]
      const next = updateEnsemble(entries, group, pinned)
      if (next === entries) return
      snapshot = freezeEntries(next)
      saveEnsemble(snapshot)
      for (const listener of listeners) listener()
    },
  }
}

export type EnsembleController = ReturnType<typeof createEnsembleController>
