import type { Vector3 } from 'three'
import type { NavigationState } from '../../domain/orchestra'
import type { MapMountOptions } from './contracts'
import type { MapFrame } from './composition/framing'
import type { bindIllustrations } from './illustrations/illustrations'
import type { OrchestraScene } from './rendering/OrchestraScene'

export type MapCadenceObserver = (kind: 'cameraPoseChanges' | 'sceneRenders' | 'webglSubmissions' | 'illustrationTransforms', drawCalls?: number) => void
type DrawLayer = (frame: MapFrame, position: Readonly<Vector3>, progress: number) => void
export type MapDiagnosticsOptions = {
  root: HTMLElement
  host: HTMLDivElement
  content: HTMLElement
  calibration: HTMLElement | null
  guides: SVGSVGElement | null
  placeholders: HTMLElement | null
  scene: OrchestraScene
  illustrations: ReturnType<typeof bindIllustrations>
  isExploring: () => boolean
  invalidateCaption: () => void
  registerCalibration: MapMountOptions['registerCalibration']
}
type AttachMapDiagnostics = (options: MapDiagnosticsOptions) => {
  beforeSelection(navigation: NavigationState, previous: NavigationState): void
  draw(frame: MapFrame, position: Readonly<Vector3>, progress: number, artwork: DrawLayer, caption: DrawLayer): void
  dispose(): void
}

let attach: AttachMapDiagnostics | undefined
export function registerMapDiagnostics(next: AttachMapDiagnostics) {
  if (import.meta.env.DEV) attach = next
}
export function attachMapDiagnostics(options: MapDiagnosticsOptions) {
  if (import.meta.env.DEV) return attach?.(options)
}
