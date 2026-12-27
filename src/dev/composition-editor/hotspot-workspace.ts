import { assertAuthored } from './export-validation'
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

export function readHotspotDrafts(value: unknown, strict = false): HotspotDrafts {
  const clean: HotspotDrafts = {}
  for (const [id, parts] of Object.entries(record(value))) {
    if (!instruments.has(id)) continue
    const known = new Set(configuredHotspots(id as OrchestraInstrument).map(part => part.id))
    if (strict) clean[id] = {}
    for (const [part, orientations] of Object.entries(record(parts))) {
      if (!known.has(part) && !(modelAssetPath(id as OrchestraInstrument) === modelAssetPath('violin') && anatomyLabel(part))) continue
      if (strict) clean[id][part] = {}
      for (const profile of profiles) {
        const composition = readHotspotComposition(record(orientations)[profile])
        if (Object.keys(composition).length || (strict && Object.hasOwn(record(orientations), profile))) ((clean[id] ??= {})[part] ??= {})[profile] = composition
      }
    }
  }
  if (strict) assertAuthored(value, clean)
  return clean
}

export function mergeHotspotDrafts(drafts: HotspotDrafts): HotspotDrafts {
  const merged: HotspotDrafts = structuredClone(authoredHotspots)
  for (const id of Object.keys(drafts).sort()) {
    for (const part of Object.keys(drafts[id]).sort()) {
      for (const profile of profiles) {
        const draft = drafts[id][part][profile]
        if (draft && Object.keys(draft).length) {
          const entry = (merged[id] ??= {})[part] ??= {}
          entry[profile] = { ...entry[profile], ...draft }
        }
      }
    }
  }
  return merged
}

export function loadHotspotDrafts(strict = false) {
  let migrated = 0
  let drafts: HotspotDrafts = {}
  try {
    const stored = JSON.parse(localStorage.getItem(hotspotStorageKey) ?? 'null')
    const raw = record(stored)
    if (raw.version === 1) return { drafts: readHotspotDrafts(raw.draft, strict), migrated, writable: true }
    if (strict && stored !== null) throw Error('Unsupported or invalid hotspot draft format.')
    if (raw.version != null) return { drafts, migrated, writable: false }
  } catch (error) {
    if (strict) throw error
  }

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
      const legacy = JSON.parse(prior)
      const parts = parseHotspotConfig(legacy)
      if (strict && !Array.isArray(legacy?.hotspots)) throw Error(`Invalid legacy hotspot draft for ${id}.`)
      if (strict && parts.length !== legacy.hotspots.length) throw Error(`Malformed legacy hotspot entries for ${id}.`)
      for (const [index, part] of parts.entries()) {
        const original = saved.get(part.id)
        const view = record(legacy.hotspots[index]?.view)
        if (strict && Object.keys(view).length) {
          if (!original) throw Error(`Unknown legacy hotspot ${id}/${part.id}.`)
          assertAuthored(view, Object.fromEntries(profiles.filter(profile => Object.hasOwn(view, profile))
            .map(profile => [profile, readHotspotComposition({ camera: view[profile] }).camera])))
        }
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
    } catch (error) { if (strict) throw error }
  }
  return { drafts, migrated, writable: true }
}
