import definitions from './compositions.json'
import type { NavigationState } from '../navigation/navigation'

export type CameraComposition = Partial<Record<'x' | 'y' | 'width' | 'height' | 'padding' | 'maxZoom' | 'zoom', number>>
type Values = Record<string, string | number | boolean>
export type ContentPosition = { x: number; y: number }
type ContentComposition = Partial<ContentPosition & { targetPoint: string; elementPoint: string; visible: boolean }>
type Variant = { camera?: CameraComposition; content?: ContentComposition; illustration?: Values; gradient?: Values }
type Entry = { landscape?: Variant; portrait?: Variant; treatment?: Values }

export type CompositionVariant = 'landscape' | 'portrait'
type CameraResolver = (navigation: NavigationState, orientation: CompositionVariant) => Pick<Variant, 'camera' | 'content'> | undefined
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
  const override = import.meta.env.DEV ? localCamera?.(navigation, orientation) : undefined
  return {
    content: { visible: true, ...defaults.content, ...variant?.content, ...override?.content },
    camera: { ...defaults.camera, ...variant?.camera, ...override?.camera },
    illustration: { ...defaults.illustration, ...variant?.illustration } as Values,
    gradient: { ...defaults.gradient, ...variant?.gradient } as Values,
    treatment: { ...defaults.treatment, ...entry?.treatment } as Values,
  }
}
