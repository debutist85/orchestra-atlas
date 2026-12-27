import { familyIds, instrumentCatalog } from '../../domain/orchestra'
import { assertAuthored } from '../composition-editor/export-validation'
import { downloadBlob, serializeComposition } from '../composition-editor/workspace'
import type { NavigationState } from '../../modules/orchestra-map/navigation/navigation'
import { originalMapCompositions, setDevelopmentCameraResolver, type CompositionVariant, type ContentPosition } from '../../modules/orchestra-map/composition/compositions'

export type Adjustment = { x: number; y: number; zoom: number }
type Variants = Partial<Record<CompositionVariant, { camera?: Adjustment; content?: ContentPosition }>>
export type Overrides = { orchestra: Variants; families: Record<string, Variants>; instruments: Record<string, Variants> }
type EntryForExport = Partial<Record<CompositionVariant, { camera?: Record<string, number>; [key: string]: unknown }>> & { treatment?: unknown }
const storageKey = 'orchestra-atlas.camera-calibration.v1'
const empty = (): Overrides => ({ orchestra: {}, families: {}, instruments: {} })

function group(overrides: Overrides, navigation: NavigationState, create = false) {
  if (navigation.level === 'orchestra') return overrides.orchestra
  const entries = navigation.level === 'family' ? overrides.families : overrides.instruments
  const id = navigation.level === 'family' ? navigation.familyId : navigation.instrumentId
  return create ? (entries[id] ??= {}) : entries[id]
}

function effective(camera: Adjustment) {
  const within = (value: number) => Math.min(1, Math.max(0, value))
  return { ...camera, x: within(camera.x), y: within(camera.y) }
}

function readVariants(value?: Variants): Variants {
  const result: Variants = {}
  for (const variant of ['landscape', 'portrait'] as const) {
    const camera = value?.[variant]?.camera
    const content = value?.[variant]?.content
    if (camera && [camera.x, camera.y, camera.zoom].every(Number.isFinite) && camera.zoom > 0) {
      result[variant] = { camera: { x: camera.x, y: camera.y, zoom: camera.zoom } }
    }
    if (content && [content.x, content.y].every(Number.isFinite)) {
      (result[variant] ??= {}).content = { x: content.x, y: content.y }
    }
  }
  return result
}

export function mergeCameraOverrides(overrides: Overrides) {
  const full = structuredClone(originalMapCompositions())
  const merge = (entry: Record<string, unknown>, variants: Variants) => {
    for (const variant of ['landscape', 'portrait'] as const) {
      const override = variants[variant]
      if (!override) continue
      const previous = (entry[variant] ?? {}) as { camera?: Record<string, number>; content?: Record<string, unknown> }
      entry[variant] = { ...previous,
        ...(override.camera && { camera: { ...previous.camera, ...effective(override.camera) } }),
        ...(override.content && { content: { ...previous.content, x: override.content.x, y: override.content.y } }),
      }
    }
  }
  merge(full.orchestra as Record<string, unknown>, overrides.orchestra)
  for (const kind of ['families', 'instruments'] as const) {
    const entries = full[kind] as Record<string, Record<string, unknown>>
    for (const [id, variants] of Object.entries(overrides[kind])) {
      if (Object.keys(variants).length) merge(entries[id] ??= {}, variants)
    }
  }
  return full
}

export function readMapOverrides(value: unknown, strict = false): Overrides {
  const saved = value as Overrides | null
  const overrides = empty()
  if (saved === null) return overrides
  const ids = { families: familyIds, instruments: instrumentCatalog.map(entry => entry.instrument) }
  overrides.orchestra = readVariants(saved.orchestra)
  for (const kind of ['families', 'instruments'] as const) {
    for (const id of ids[kind]) {
      const variants = readVariants(saved[kind]?.[id])
      if (Object.keys(variants).length || (strict && saved[kind]?.[id])) overrides[kind][id] = variants
    }
  }
  if (strict) {
    const present = Object.entries(overrides).filter(([key]) => Object.hasOwn(saved, key))
    assertAuthored(saved, Object.fromEntries(present))
  }
  return overrides
}

export function loadMapOverrides(strict = false) {
  return readMapOverrides(JSON.parse(localStorage.getItem(storageKey) ?? 'null'), strict)
}

export function createCalibrationSession(report: (status: string) => void) {
  let overrides = empty()
  let timer: ReturnType<typeof setTimeout> | undefined
  let dirty = false
  let status = 'Automatically saved on this browser'
  try { overrides = loadMapOverrides() }
  catch { status = 'Local storage unavailable or unreadable' }

  const get = (navigation: NavigationState, variant: CompositionVariant) => group(overrides, navigation)?.[variant]?.camera
  setDevelopmentCameraResolver((navigation, variant) => {
    const override = group(overrides, navigation)?.[variant]
    return override && { camera: override.camera && effective(override.camera), content: override.content }
  })
  const publish = (next: string) => { status = next; report(status) }
  const flush = () => {
    clearTimeout(timer)
    if (!dirty) return
    try {
      localStorage.setItem(storageKey, JSON.stringify(overrides))
      dirty = false
      publish('Saved locally')
    } catch { publish('Local storage unavailable. Changes are in memory.') }
  }
  const queueSave = () => {
    dirty = true
    if (status !== 'Saving locally…') publish('Saving locally…')
    clearTimeout(timer)
    timer = setTimeout(flush, 240)
  }
  window.addEventListener('pagehide', flush)
  return {
    get,
    exportDrafts: () => readMapOverrides(overrides, true),
    count: () => [overrides.orchestra, ...Object.values(overrides.families), ...Object.values(overrides.instruments)]
      .reduce((sum, variants) => sum + Object.keys(variants).length, 0),
    status: () => status,
    set(navigation: NavigationState, variant: CompositionVariant, camera: Adjustment) {
      const variants = group(overrides, navigation, true)!
      ;(variants[variant] ??= {}).camera = camera
      queueSave()
    },
    setContent(navigation: NavigationState, variant: CompositionVariant, content: ContentPosition) {
      const variants = group(overrides, navigation, true)!
      ;(variants[variant] ??= {}).content = content
      queueSave()
    },
    reset(navigation: NavigationState, variant: CompositionVariant) {
      const variants = group(overrides, navigation)
      if (variants) delete variants[variant]
      dirty = true
      flush()
    },
    resetAll() { overrides = empty(); dirty = true; flush() },
    fragment(navigation: NavigationState, variant: CompositionVariant, camera?: Adjustment) {
      const full = mergeCameraOverrides(overrides)
      const groupKey = navigation.level === 'family' ? 'families' : 'instruments'
      const id = navigation.level === 'family' ? navigation.familyId : navigation.level === 'instrument' ? navigation.instrumentId : ''
      const entry = (navigation.level === 'orchestra' ? full.orchestra
        : (full[groupKey] as Record<string, unknown>)[id]) as EntryForExport | undefined
      const { camera: existing, ...properties } = entry?.[variant] ?? {}
      const values = { [variant]: { ...properties, ...((existing || camera) && { camera: { ...existing, ...camera } }) },
        ...(entry?.treatment === undefined ? {} : { treatment: entry.treatment }) }
      return navigation.level === 'orchestra' ? { orchestra: values } : { [groupKey]: { [id]: values } }
    },
    download() {
      flush()
      downloadBlob('compositions.json', new Blob([serializeComposition(mergeCameraOverrides(overrides))],
        { type: 'application/json' }))
    },
    flush,
    dispose() {
      flush()
      window.removeEventListener('pagehide', flush)
      setDevelopmentCameraResolver()
    },
  }
}
