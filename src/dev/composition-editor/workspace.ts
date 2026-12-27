import { instrumentCatalog } from '../../modules/orchestra-map/catalog'
import { navigationPath } from '../../modules/orchestra-map/navigation/navigation-path'

export const presets = [['Widescreen', 1920, 1080], ['Laptop', 1440, 900], ['Ultrawide', 2560, 1080], ['Tablet landscape', 1024, 768],
  ['Square', 1000, 1000], ['Tablet portrait', 768, 1024], ['Mobile portrait', 390, 844], ['Cinema (21:9)', 2520, 1080],
  ['Super ultrawide', 3840, 1080], ['Mobile landscape', 844, 390], ['Short mobile portrait', 390, 740], ['Small mobile', 320, 568]] as const

export const instrumentTargets = instrumentCatalog.map(group => ({
  name: group.name,
  state: { level: 'instrument' as const, familyId: group.familyId, instrumentId: group.instrument },
}))

export const navigationStorageKey = 'atlas.composition-editor.v1'
export { inspectorStorageKey } from './inspector-workspace'

export function loadWorkspace(key: string): unknown {
  return JSON.parse(localStorage.getItem(key) ?? 'null')
}

export function saveWorkspace(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value))
}

export function serializeComposition(value: unknown) {
  const json = JSON.stringify(value, null, 2)
  if (json === undefined) throw Error('Configuration cannot be serialized as JSON.')
  return json + '\n'
}

export function exportComposition(filename: string, value: unknown) {
  downloadBlob(filename, new Blob([serializeComposition(value)], { type: 'application/json' }))
}

export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function inspectorPreviewPath(target: typeof instrumentTargets[number]) {
  return navigationPath(target.state).replace(/^\//, '') + '/explore?inspector-composition-preview'
}
