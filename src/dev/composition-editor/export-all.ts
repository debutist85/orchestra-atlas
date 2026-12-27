import { instrumentCatalog } from '../../domain/orchestra'
import mapConfig from '../../modules/orchestra-map/composition/compositions.json'
import authoredInspector from '../../modules/instrument-inspector/composition/inspector-compositions.json'
import { inspectorCompositions, readInspectorCompositions, type InspectorCompositions, type InspectorProfile } from '../../modules/instrument-inspector/composition/definitions'
import { isDefinitionTarget, readDefinitions, type Definitions } from '../../modules/orchestra-map/art-direction/model'
import authoredIllustration from '../../modules/orchestra-map/art-direction/definitions.json'
import { loadMapOverrides, mergeCameraOverrides, readMapOverrides } from '../map-diagnostics/calibration-session'
import { authoredHotspots, loadHotspotDrafts, mergeHotspotDrafts, readHotspotDrafts, type HotspotDrafts } from './hotspot-workspace'
import { inspectorStorageKey, mergeInspectorDrafts } from './inspector-workspace'
import { assertAuthored } from './export-validation'
import { loadWorkspace, navigationStorageKey, serializeComposition } from './workspace'
import { storedZip } from './zip'

const paths = {
  map: 'src/modules/orchestra-map/composition/compositions.json',
  inspector: 'src/modules/instrument-inspector/composition/inspector-compositions.json',
  hotspot: 'src/modules/instrument-inspector/composition/hotspot-compositions.json',
  illustration: 'src/modules/orchestra-map/art-direction/definitions.json',
} as const

const countProfiles = (entries: Record<string, object>) =>
  Object.values(entries).reduce((sum, entry) => sum + Number(Object.hasOwn(entry, 'landscape'))
    + Number(Object.hasOwn(entry, 'portrait')), 0)

const inspectorIds = new Set<string>(instrumentCatalog.map(entry => entry.instrument))
function validatedInspector(value: unknown) {
  const parsed = readInspectorCompositions(value)
  assertAuthored(value, parsed)
  for (const id of Object.keys(parsed)) {
    if (!inspectorIds.has(id)) throw Error(`Unknown instrument ${id}.`)
  }
  return parsed
}

function storedDraft(key: string) {
  const stored = loadWorkspace(key)
  if (stored === null) return undefined
  if (typeof stored !== 'object' || Array.isArray(stored) || Object.hasOwn(stored, 'version') || !Object.hasOwn(stored, 'draft')) {
    throw Error('Unsupported or invalid draft format.')
  }
  return (stored as { draft: unknown }).draft
}

function readIllustrationExport(value: unknown) {
  const snapshot = structuredClone(value) as Definitions
  const legacyTreatment: Record<string, Partial<Record<'brightness' | 'contrast', number>>> = {}
  // Earlier versions wrote these controls into the same v1 workspace key.
  // Keep their values in backup metadata when exporting the current schema.
  for (const [target, definition] of Object.entries(snapshot ?? {})) {
    const treatment = definition?.treatment
    if (!isDefinitionTarget(target) || !treatment || typeof treatment !== 'object' || Array.isArray(treatment)) continue
    for (const key of ['brightness', 'contrast'] as const) {
      if (!Object.hasOwn(treatment, key)) continue
      const value = treatment[key]
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 2) {
        throw Error(`${target}: treatment: ${key}: Expected a number from 0 to 2.`)
      }
      const recovered = legacyTreatment[target] ??= {}
      recovered[key] = value
      delete treatment[key]
    }
    if (legacyTreatment[target] && !Object.keys(treatment).length) delete definition.treatment
    if (legacyTreatment[target] && !Object.keys(definition).length) delete snapshot[target]
  }
  const current = readDefinitions(snapshot)
  assertAuthored(snapshot, current)
  return { current, legacyTreatment }
}

function layer<T>(name: string, collect: () => T) {
  try { return collect() }
  catch (error) { throw Error(`${name}: ${error instanceof Error ? error.message : String(error)}`) }
}

export function createArtDirectionArchive(snapshot: {
  map?: () => unknown
  inspector?: InspectorCompositions
  hotspot?: HotspotDrafts
} = {}, now = new Date()) {
  const files: Record<string, string> = {}
  const warnings: string[] = []
  let legacyIllustrationTreatment: ReturnType<typeof readIllustrationExport>['legacyTreatment'] | undefined
  const configurations = [
    layer('Orchestra Map', () => {
      const persisted = loadMapOverrides(true)
      const draft = snapshot.map ? readMapOverrides(snapshot.map(), true) : persisted
      const merged = mergeCameraOverrides(draft)
      const count = (value: Pick<typeof mapConfig, 'families' | 'instruments' | 'orchestra'> | typeof draft) =>
        countProfiles(value.families) + countProfiles(value.instruments) + countProfiles({ orchestra: value.orchestra })
      return { layer: 'map', path: paths.map, value: merged, authoredEntries: count(merged),
        draftEntries: count(draft), draftSchemaVersion: 1 }
    }),
    layer('Inspector overview', () => {
      validatedInspector(authoredInspector)
      const stored = storedDraft(inspectorStorageKey)
      const persisted = stored === undefined ? inspectorCompositions : validatedInspector(stored)
      const merged = mergeInspectorDrafts(snapshot.inspector ? validatedInspector(snapshot.inspector) : persisted)
      const draftEntries = Object.entries(merged).reduce((sum, [id, variants]) => sum + Object.entries(variants)
        .filter(([profile, value]) => JSON.stringify(value) !== JSON.stringify(inspectorCompositions[id]?.[profile as InspectorProfile])).length, 0)
      return { layer: 'inspector', path: paths.inspector, value: merged, authoredEntries: countProfiles(merged),
        draftEntries, draftSchemaVersion: 1 }
    }),
    layer('Anatomy hotspots', () => {
      readHotspotDrafts(authoredHotspots, true)
      const persisted = loadHotspotDrafts(true)
      const draft = snapshot.hotspot ? readHotspotDrafts(snapshot.hotspot, true) : persisted.drafts
      const merged = mergeHotspotDrafts(draft)
      const count = (value: HotspotDrafts) => Object.values(value).reduce((sum, parts) => sum + countProfiles(parts), 0)
      return { layer: 'hotspot', path: paths.hotspot, value: merged, authoredEntries: count(merged),
        draftEntries: count(draft), draftSchemaVersion: 1 }
    }),
    layer('Illustration authoring', () => {
      const committed = readIllustrationExport(authoredIllustration)
      const stored = storedDraft(navigationStorageKey)
      // This workspace saves a full definitions snapshot. An omitted setting
      // is a reset to inheritance, so copying committed fields back is unsafe.
      const { current, legacyTreatment } = stored === undefined ? committed : readIllustrationExport(stored)
      if (Object.keys(legacyTreatment).length) {
        legacyIllustrationTreatment = legacyTreatment
        warnings.push('Retired illustration brightness and contrast settings are preserved under legacyIllustrationTreatment in this manifest. The current illustration editor no longer applies them.')
      }
      const changed = [...new Set([...Object.keys(current), ...Object.keys(committed.current), ...Object.keys(legacyTreatment)])]
        .filter(key => JSON.stringify(current[key]) !== JSON.stringify(committed.current[key]) || Object.hasOwn(legacyTreatment, key))
      if (changed.length) warnings.push(
        'Illustration definitions are used by the authoring workspace. Apply approved changes to the production Map compositions before regenerating affected tinted artwork.',
      )
      if (changed.some(key => JSON.stringify(current[key]?.treatment) !== JSON.stringify(committed.current[key]?.treatment))) {
        warnings.push('Illustration treatment differs from committed authoring settings. After applying tint changes to Map compositions, run node scripts/prepare-tinted-illustrations.mjs --source path/to/neutral/assets to regenerate and review affected variants.')
      }
      return { layer: 'illustration', path: paths.illustration, value: current,
        authoredEntries: Object.keys(current).length, draftEntries: changed.length, draftSchemaVersion: 1 }
    }),
  ].map(({ value, ...configuration }) => {
    files[configuration.path] = layer(configuration.layer, () => serializeComposition(value))
    return configuration
  })
  const timestamp = now.toISOString()
  const manifest = { formatVersion: 1, timestamp, configurations, warnings,
    ...(legacyIllustrationTreatment && { legacyIllustrationTreatment }) }
  const bytes = storedZip({ 'manifest.json': serializeComposition(manifest), ...files })
  const filename = `orchestra-atlas-compositions-${timestamp.slice(0, 10)}-${timestamp.slice(11, 19).replaceAll(':', '')}.zip`
  return { bytes, filename, manifest }
}
