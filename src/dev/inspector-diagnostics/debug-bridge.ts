import type { CameraReadout, InspectorDiagnosticBridge, ViewerDebugTarget } from '../../modules/instrument-inspector/diagnostic-attachment'

// The ?debug=true panel's only connection to the viewer: the viewer
// publishes its camera from the render loop and attaches its scene actions;
// the panel subscribes and calls them. Neither side holds the other's refs,
// and either can mount first.
export function createDebugBridge(): InspectorDiagnosticBridge {
  let target: ViewerDebugTarget | undefined
  const listeners = new Set<(readout: CameraReadout) => void>()
  return {
    attach(next: ViewerDebugTarget) {
      target = next
      return () => { if (target === next) target = undefined }
    },
    target: () => target,
    publishCamera(readout: CameraReadout) {
      for (const listener of listeners) listener(readout)
    },
    onCamera(listener: (readout: CameraReadout) => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }
}
