import { currentExcerpt } from '../listening/excerpt'
import { instrumentStemId } from '../listening/playback-plan'
import { orchestraSceneConfig } from '../orchestra-map/config'
import { createOrchestraPositions } from '../orchestra-map/three/seating'
import { nodeBaseColor } from '../orchestra-map/utils/node-color'
import { groupBounds, nodesForTarget, type GroupReference } from '../orchestra-map/utils/composition'
import { familyIds, familyInstruments, familyName, sameNavigation } from '../orchestra-map/utils/navigation'
import { navigationPath } from '../orchestra-map/utils/navigation-path'

export type EnsembleEntry = { group: GroupReference; muted: boolean }

const storageKey = 'orchestra-atlas.personal-ensemble'
const nodes = createOrchestraPositions(orchestraSceneConfig)

export function groupName(group: GroupReference) {
  const family = familyName(orchestraSceneConfig, group.familyId)
  return group.level === 'family' ? family
    : familyInstruments(orchestraSceneConfig, group.familyId).find(item => item.instrument === group.instrumentId)?.name ?? family
}

export function updateEnsemble(entries: EnsembleEntry[], group: GroupReference, pinned: boolean) {
  const exists = entries.some(entry => sameNavigation(entry.group, group))
  if (exists === pinned) return entries
  return pinned ? [...entries, { group, muted: false }]
    : entries.filter(entry => !sameNavigation(entry.group, group))
}

export function ensembleStemIds(entries: readonly EnsembleEntry[], excerpt = currentExcerpt) {
  const stems = new Set<string>()
  for (const { group, muted } of entries) {
    if (muted) continue
    for (const node of nodesForTarget(nodes, group)) {
      const stem = node.instrument && instrumentStemId(excerpt, node.instrument)
      if (stem) stems.add(stem)
    }
  }
  return stems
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
      if (!group || !familyIds.includes(group.familyId)) return entries
      if (group.level !== 'family' && group.level !== 'instrument') return entries
      if (group.level === 'instrument' && !familyInstruments(orchestraSceneConfig, group.familyId)
        .some(instrument => instrument.instrument === group.instrumentId)) return entries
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
