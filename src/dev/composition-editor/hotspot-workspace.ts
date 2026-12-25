import authored from '../../modules/instrument-inspector/composition/hotspot-compositions.json'
import { readHotspotComposition, type HotspotComposition } from '../../modules/instrument-inspector/composition/hotspot-compositions'
import { anatomyLabel } from '../../modules/instrument-inspector/content/instrument-anatomy'
import { configuredHotspots, parseHotspotConfig } from '../../modules/instrument-inspector/content/hotspots'
import { modelAssetPath } from '../../modules/instrument-inspector/content/explorable-instruments'
import type { InspectorProfile } from '../../modules/instrument-inspector/composition/definitions'
import { instrumentCatalog, type OrchestraInstrument } from '../../domain/orchestra'

export const authoredHotspots = authored as unknown as HotspotDrafts
export const hotspotStorageKey = 'atlas.hotspot-composition-editor.v1'
export type HotspotDrafts = Record<string, Record<string, Partial<Record<InspectorProfile, HotspotComposition>>>>
const profiles = ['landscape', 'portrait'] as const
const instruments = new Set<string>(instrumentCatalog.map(entry => entry.instrument))

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

export function readHotspotDrafts(value: unknown): HotspotDrafts {
  const clean: HotspotDrafts = {}
  for (const [id, parts] of Object.entries(record(value))) {
    if (!instruments.has(id)) continue
    const known = new Set(configuredHotspots(id as OrchestraInstrument).map(part => part.id))
    for (const [part, orientations] of Object.entries(record(parts))) {
      if (!known.has(part) && !(modelAssetPath(id as OrchestraInstrument) === modelAssetPath('violin') && anatomyLabel(part))) continue
      for (const profile of profiles) {
        const composition = readHotspotComposition(record(orientations)[profile])
        if (Object.keys(composition).length) ((clean[id] ??= {})[part] ??= {})[profile] = composition
      }
    }
  }
  return clean
}

export function mergeHotspotDrafts(drafts: HotspotDrafts): HotspotDrafts {
  const merged: HotspotDrafts = structuredClone(authoredHotspots)
  for (const id of Object.keys(drafts).sort()) {
    for (const part of Object.keys(drafts[id]).sort()) {
      const entry = (merged[id] ??= {})[part] ??= {}
      for (const profile of profiles) {
        const draft = drafts[id][part][profile]
        if (draft) entry[profile] = { ...entry[profile], ...draft }
      }
    }
  }
  return merged
}

export function loadHotspotDrafts() {
  let migrated = 0
  let drafts: HotspotDrafts = {}
  try {
    const raw = record(JSON.parse(localStorage.getItem(hotspotStorageKey) ?? 'null'))
    if (raw.version === 1) return { drafts: readHotspotDrafts(raw.draft), migrated, writable: true }
    if (raw.version != null) return { drafts, migrated, writable: false }
  } catch { /* Malformed drafts never block the experience. */ }

  // The old debug editor captured in its untransformed scene basis. Import
  // only a changed exact-profile camera for an existing ID on the same asset.
  for (const key of instruments) {
    const id = key as OrchestraInstrument
    try {
      const path = modelAssetPath(id)
      if (!path) continue
      const prior = localStorage.getItem(`orchestra-atlas:hotspot-draft:${id}:${path}`)
      if (!prior) continue
      const saved = new Map(configuredHotspots(id).map(part => [part.id, part]))
      for (const part of parseHotspotConfig(JSON.parse(prior))) {
        const original = saved.get(part.id)
        if (!original) continue
        for (const profile of profiles) {
          const { camera } = readHotspotComposition({ camera: part.view?.[profile] })
          const previous = original.view?.[profile]
          if (!camera || (previous && camera.duration === previous.duration
            && camera.position.every((value, i) => value === previous.position[i])
            && camera.target.every((value, i) => value === previous.target[i]))) continue
          ((drafts[id] ??= {})[part.id] ??= {})[profile] = { camera }
          migrated++
        }
      }
    } catch { /* Leave the original storage intact. */ }
  }
  return { drafts, migrated, writable: true }
}
