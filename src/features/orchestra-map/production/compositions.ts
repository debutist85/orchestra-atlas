import definitions from './compositions.json'
import type { NavigationState } from '../utils/navigation'

export type CameraComposition = Partial<Record<'x' | 'y' | 'width' | 'height' | 'padding' | 'maxZoom' | 'zoom', number>>
type Values = Record<string, string | number | boolean>
type Variant = { camera?: CameraComposition; illustration?: Values; gradient?: Values }
type Entry = { landscape?: Variant; portrait?: Variant; treatment?: Values }

export type CompositionVariant = 'landscape' | 'portrait'
type CameraResolver = (navigation: NavigationState, orientation: CompositionVariant) => CameraComposition | undefined
let localCamera: CameraResolver | undefined

export function setDevelopmentCameraResolver(resolve?: CameraResolver) {
  if (import.meta.env.DEV) localCamera = resolve
}

export function originalMapCompositions() { return definitions }

export function mapComposition(navigation: NavigationState, orientation: 'landscape' | 'portrait') {
  const entry: Entry | undefined = navigation.level === 'orchestra' ? definitions.orchestra :
    navigation.level === 'family' ? (definitions.families as Record<string, Entry>)[navigation.familyId] :
      (definitions.instruments as Record<string, Entry>)[navigation.instrumentId]
  const variant = entry?.[orientation]
  const defaults = definitions.defaults
  return {
    camera: { ...defaults.camera, ...variant?.camera, ...(import.meta.env.DEV ? localCamera?.(navigation, orientation) : undefined) },
    illustration: { ...defaults.illustration, ...variant?.illustration } as Values,
    gradient: { ...defaults.gradient, ...variant?.gradient } as Values,
    treatment: { ...defaults.treatment, ...entry?.treatment } as Values,
  }
}
