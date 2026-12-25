import type { ComponentType } from 'react'
import type { OrchestraInstrument } from '../../domain/orchestra'
import type { Orientation } from './scene/instrument-stage'
import type { LightingSettings } from './scene/instrument-lighting'
import type { Vec3 } from './content/anatomy-camera'

export type CameraReadout = {
  target: Vec3
  position: Vec3
  azimuth: number
  polar: number
  distance: number
  orientation: Orientation
}
export type ViewerDebugTarget = {
  applyLighting: (settings: LightingSettings) => void
  setModelRotation: (rotation: readonly [number, number, number]) => void
}
export type InspectorDiagnosticBridge = {
  attach(target: ViewerDebugTarget): () => void
  target(): ViewerDebugTarget | undefined
  publishCamera(readout: CameraReadout): void
  onCamera(listener: (readout: CameraReadout) => void): () => void
}

type InspectorDiagnostics = {
  createBridge: () => InspectorDiagnosticBridge
  Panel: ComponentType<{ instrumentId: OrchestraInstrument; rotation: readonly [number, number, number]; bridge: InspectorDiagnosticBridge }>
}

let diagnostics: InspectorDiagnostics | undefined
export function registerInspectorDiagnostics(next: InspectorDiagnostics) {
  if (import.meta.env.DEV) diagnostics = next
}
export function inspectorDiagnostics() {
  return import.meta.env.DEV ? diagnostics : undefined
}
