import type { NavigationState } from '../utils/navigation'
import { originalMapCompositions, setDevelopmentCameraResolver, type CompositionVariant } from './compositions'

export type Adjustment = { x: number; y: number; zoom: number }
type Variants = Partial<Record<CompositionVariant, { camera: Adjustment }>>
type Overrides = { orchestra: Variants; families: Record<string, Variants>; instruments: Record<string, Variants> }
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
    if (camera && [camera.x, camera.y, camera.zoom].every(Number.isFinite) && camera.zoom > 0) {
      result[variant] = { camera: { x: camera.x, y: camera.y, zoom: camera.zoom } }
    }
  }
  return result
}

export function mergeCameraOverrides(overrides: Overrides) {
  const full = structuredClone(originalMapCompositions()) as Record<string, unknown>
  const merge = (entry: Record<string, unknown>, variants: Variants) => {
    for (const variant of ['landscape', 'portrait'] as const) {
      const override = variants[variant]
      if (!override) continue
      const previous = (entry[variant] ?? {}) as { camera?: Record<string, number> }
      entry[variant] = { ...previous, camera: { ...previous.camera, ...effective(override.camera) } }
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

export function createCalibrationSession(report: (status: string) => void) {
  let overrides = empty()
  let timer: ReturnType<typeof setTimeout> | undefined
  let dirty = false
  let status = 'Automatically saved on this browser'
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as Overrides | null
    if (saved) {
      overrides.orchestra = readVariants(saved.orchestra)
      const definitions = originalMapCompositions()
      for (const kind of ['families', 'instruments'] as const) {
        for (const id of Object.keys(definitions[kind])) {
          const variants = readVariants(saved[kind]?.[id])
          if (Object.keys(variants).length) overrides[kind][id] = variants
        }
      }
    }
  } catch { status = 'Local storage unavailable or unreadable' }

  const get = (navigation: NavigationState, variant: CompositionVariant) => group(overrides, navigation)?.[variant]?.camera
  setDevelopmentCameraResolver((navigation, variant) => {
    const camera = get(navigation, variant)
    return camera && effective(camera)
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
  window.addEventListener('pagehide', flush)
  return {
    get,
    count: () => [overrides.orchestra, ...Object.values(overrides.families), ...Object.values(overrides.instruments)]
      .reduce((sum, variants) => sum + Object.keys(variants).length, 0),
    status: () => status,
    set(navigation: NavigationState, variant: CompositionVariant, camera: Adjustment) {
      group(overrides, navigation, true)![variant] = { camera }
      dirty = true
      if (status !== 'Saving locally…') publish('Saving locally…')
      clearTimeout(timer)
      timer = setTimeout(flush, 240)
    },
    reset(navigation: NavigationState, variant: CompositionVariant) {
      const variants = group(overrides, navigation)
      if (variants) delete variants[variant]
      dirty = true
      flush()
    },
    resetAll() { overrides = empty(); dirty = true; flush() },
    download() {
      flush()
      const url = URL.createObjectURL(new Blob([JSON.stringify(mergeCameraOverrides(overrides), null, 2) + '\n'],
        { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = 'compositions.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    },
    flush,
    dispose() {
      flush()
      window.removeEventListener('pagehide', flush)
      setDevelopmentCameraResolver()
    },
  }
}
