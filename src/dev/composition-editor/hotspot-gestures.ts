import type { HotspotComposition, InspectorHandle, InspectorHotspotGeometry } from '../../modules/instrument-inspector'
import type { CameraPreset } from '../../modules/instrument-inspector/content/anatomy-camera'

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export function bindHotspotGestures(root: HTMLElement, inspector: InspectorHandle, gestureKey: string,
  currentKey: () => string | undefined, edit: (patch: HotspotComposition | undefined, commit: boolean) => void) {
  type Drag = { pointer: number; x: number; y: number; moved: boolean; patch: (dx: number, dy: number) => HotspotComposition }
  let drag: Drag | undefined
  let suppressClick = false
  let nativePointer: { id: number; x: number; y: number; moved: boolean } | undefined
  let nativeTap = false
  const stop = (event: Event) => { event.preventDefault(); event.stopImmediatePropagation() }
  const valid = () => currentKey() === gestureKey
  const cameraCommit = (camera: CameraPreset) => {
    if (!valid()) return
    if (nativeTap) inspector.refreshHotspotPreview?.()
    else edit({ camera }, true)
  }
  inspector.setHotspotOrbit?.(cameraCommit)

  function operation(geometry: InspectorHotspotGeometry, note: boolean, event: PointerEvent): Drag['patch'] | undefined {
    if (note && geometry.description) {
      const { frame, bounds } = geometry.description
      return (dx, dy) => ({
        description: { position: [clamp((bounds.left - frame.left + dx) / frame.width, 0, 1),
          clamp((bounds.top - frame.top + dy) / frame.height, 0, 1)] },
      })
    }
    if (event.shiftKey && !event.altKey) {
      const { frame, offset } = geometry
      return (dx, dy) => ({
        position: [clamp((offset.resolved.x + dx) / frame.width, -1, 1),
          clamp((offset.resolved.y + dy) / frame.height, -1, 1)],
      })
    }
    if (event.altKey && !event.shiftKey && inspector.offsetHotspotTarget) {
      const duration = geometry.composition.camera?.duration
      return (dx, dy) => ({
        camera: {
          ...inspector.offsetHotspotTarget!(geometry.runtimeCamera, dx, dy),
          ...(duration !== undefined && { duration }),
        },
      })
    }
  }

  const down = (event: PointerEvent) => {
    if (drag) { stop(event); cancel(); return }
    suppressClick = false
    nativeTap = false
    if (nativePointer && !event.isPrimary) nativePointer.moved = true
    if (!valid() || !event.isPrimary || event.button !== 0 || !(event.target instanceof Element)) return
    if (event.target.closest('button, a')) return
    const note = Boolean(event.target.closest('.instrument-anatomy-label'))
    const canvas = event.target.matches('.instrument-explore__model-canvas canvas')
    if (!note && !canvas) return
    if (canvas && !event.shiftKey && !event.altKey) {
      nativePointer = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false }
      return
    }
    const geometry = inspector.getGeometry().hotspot
    if (!geometry?.ready) return
    const patch = operation(geometry, note, event)
    if (!patch) return
    stop(event)
    drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY, moved: false, patch }
    root.setPointerCapture(event.pointerId)
  }

  const move = (event: PointerEvent) => {
    if (nativePointer?.id === event.pointerId) {
      nativePointer.moved ||= Math.hypot(event.clientX - nativePointer.x, event.clientY - nativePointer.y) > 6
    }
    if (drag?.pointer !== event.pointerId) return
    stop(event)
    if (!valid()) { cancel(); return }
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y
    if (!drag.moved && Math.hypot(dx, dy) < 4) return
    drag.moved = true
    suppressClick = true
    edit(drag.patch(dx, dy), false)
  }

  const up = (event: PointerEvent) => {
    if (event.pointerId === nativePointer?.id) {
      nativeTap = !nativePointer.moved
      nativePointer = undefined
    }
    if (drag?.pointer !== event.pointerId) return
    const current = drag
    drag = undefined
    stop(event)
    if (valid() && current.moved) edit(current.patch(event.clientX - current.x, event.clientY - current.y), true)
    else edit(undefined, false)
  }

  function cancel() {
    const current = drag
    drag = undefined
    if (current) {
      edit(undefined, false)
      if (root.hasPointerCapture(current.pointer)) root.releasePointerCapture(current.pointer)
    }
    if (nativePointer !== undefined) {
      nativePointer = undefined
      inspector.setHotspotOrbit?.()
      inspector.refreshHotspotPreview?.()
      if (valid()) inspector.setHotspotOrbit?.(cameraCommit)
    }
  }
  const interrupted = (event: PointerEvent) => {
    if (event.pointerId === drag?.pointer || (event.type === 'pointercancel' && nativePointer)) cancel()
  }
  const click = (event: MouseEvent) => {
    if (suppressClick && event.detail) stop(event)
    suppressClick = false
  }
  const wheel = (event: WheelEvent) => {
    nativeTap = false
    if (drag) stop(event)
  }
  const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') cancel() }
  root.addEventListener('pointerdown', down, true)
  root.addEventListener('pointermove', move, true)
  root.addEventListener('pointerup', up, true)
  root.addEventListener('pointercancel', interrupted, true)
  root.addEventListener('lostpointercapture', interrupted, true)
  root.addEventListener('click', click, true)
  root.addEventListener('wheel', wheel, { capture: true, passive: false })
  window.addEventListener('blur', cancel)
  window.addEventListener('keydown', escape, true)
  const dispose = () => {
    cancel()
    inspector.setHotspotOrbit?.()
    root.removeEventListener('pointerdown', down, true)
    root.removeEventListener('pointermove', move, true)
    root.removeEventListener('pointerup', up, true)
    root.removeEventListener('pointercancel', interrupted, true)
    root.removeEventListener('lostpointercapture', interrupted, true)
    root.removeEventListener('click', click, true)
    root.removeEventListener('wheel', wheel, true)
    window.removeEventListener('blur', cancel)
    window.removeEventListener('keydown', escape, true)
  }
  return { cancel, dispose }
}
