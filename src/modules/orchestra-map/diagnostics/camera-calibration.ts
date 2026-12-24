import { mapComposition } from '../composition/compositions'
import { contentProjection } from '../composition/protected-framing'
import './camera-calibration.css'
import type { Vector3 } from 'three'
import type { OrchestraScene } from '../rendering/OrchestraScene'
import type { MapFrame } from '../composition/framing'
import { navigationPath } from '../navigation/navigation-path'

import { createCalibrationSession, type Adjustment } from './calibration-session'

export { createCalibrationSession }
const focalPixels = (frame: MapFrame) => frame.viewport.height / (2 * Math.tan(frame.renderFov * Math.PI / 360))

export function calibrationPose(frame: MapFrame, adjustment: Adjustment) {
  const { glowBounds, distanceNumerator, zoomBasis } = frame.calibration!
  const distance = Math.max(.2, distanceNumerator / (zoomBasis * adjustment.zoom))
  const scale = focalPixels(frame) / distance
  const widthTravel = frame.safe.width - (glowBounds.right - glowBounds.left) * scale
  const heightTravel = frame.safe.height - (glowBounds.top - glowBounds.bottom) * scale
  const slackX = Math.abs(widthTravel) < 1e-6 ? 1e-6 : widthTravel
  const slackY = Math.abs(heightTravel) < 1e-6 ? 1e-6 : heightTravel
  return {
    x: glowBounds.left - (frame.safe.x + slackX * adjustment.x - frame.viewport.width / 2) / scale,
    y: glowBounds.top + (frame.safe.y + slackY * adjustment.y - frame.viewport.height / 2) / scale,
    z: glowBounds.depth + distance,
    distance, slackX, slackY, scale,
  }
}

function normalizedPose(frame: MapFrame, x: number, y: number, zoom: number): Adjustment {
  const pose = calibrationPose(frame, { x: 0, y: 0, zoom })
  const { slackX, slackY, scale } = pose
  return { x: (pose.x - x) * scale / slackX, y: (y - pose.y) * scale / slackY, zoom }
}

export function calibrationExport(frame: MapFrame, adjustment: Adjustment) {
  const { navigation, calibration } = frame
  if (!calibration) return
  const pose = calibrationPose(frame, adjustment)
  if (adjustment.x < 0 || adjustment.x > 1 || adjustment.y < 0 || adjustment.y > 1 ||
      (navigation.level !== 'orchestra' && adjustment.zoom * calibration.zoomBasis > 1 + 1e-8) ||
      pose.distance < calibration.minimumDistance - 1e-8 || pose.slackX < -1e-8 || pose.slackY < -1e-8) return
  const orientation = frame.viewport.width <= frame.viewport.height ? 'portrait' : 'landscape'
  const variant = { [orientation]: { camera: adjustment } }
  if (navigation.level === 'orchestra') return { orchestra: variant }
  return navigation.level === 'family' ? { families: { [navigation.familyId]: variant } }
    : { instruments: { [navigation.instrumentId]: variant } }
}

export function bindCameraCalibration(scene: OrchestraScene, host: HTMLElement, panel: HTMLElement, session: ReturnType<typeof createCalibrationSession>, block: HTMLElement, invalidateBlock: () => void, showGuides?: (active: boolean) => void) {
  const readout = panel.querySelector<HTMLElement>('[data-camera-readout]')!
  const status = panel.querySelector<HTMLElement>('[data-camera-status]')!
  const output = panel.querySelector<HTMLTextAreaElement>('textarea')!
  const persistence = panel.querySelector<HTMLElement>('[data-camera-persistence]')!
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let blockDrag: { id: number; x: number; y: number } | undefined
  let unitPixels = 1
  let enabled = false
  let usingAuthoredPose = true
  let frame: MapFrame | undefined
  let current: Adjustment | undefined
  let shownZoom = 0
  let lastFrameTime = 0
  let drag: { id: number; x: number; y: number; moved: boolean } | undefined
  let key = ''
  let orientation: 'portrait' | 'landscape' = 'landscape'
  const update = (adjustment: Adjustment, save = true) => {
    current = adjustment
    if (save && frame) session.set(frame.navigation, orientation, adjustment)
    const modified = frame && session.get(frame.navigation, orientation)
    readout.textContent = `${key} · ${modified ? 'modified' : 'original'} · ${session.count()} modified · zoom ${adjustment.zoom.toFixed(3)} · x ${adjustment.x.toFixed(3)} · y ${adjustment.y.toFixed(3)}`
    status.textContent = ''
    persistence.textContent = session.status()
  }

  const draw = (next: MapFrame, camera: Vector3) => {
    if (!next.calibration) return false
    if (next !== frame) {
      frame = next
      orientation = next.viewport.width <= next.viewport.height ? 'portrait' : 'landscape'
      const name = next.navigation.level === 'orchestra' ? 'Full orchestra' : navigationPath(next.navigation)
      const nextKey = `${name} · ${orientation}`
      if (nextKey !== key || !current) {
        key = nextKey
        const base = next.calibration.camera
        const actualZoom = next.calibration.distanceNumerator /
          ((next.position[2] - next.selected.depth) * next.calibration.zoomBasis)
        const authored = normalizedPose(next, next.position[0], next.position[1], Math.min(base.zoom, actualZoom))
        authored.x = Math.min(1, Math.max(0, authored.x))
        authored.y = Math.min(1, Math.max(0, authored.y))
        const draft = session.get(next.navigation, orientation)
        usingAuthoredPose = !draft
        update(draft ?? authored, false)
        shownZoom = current!.zoom
        output.hidden = true
      }
    }
    if (!current) return false
    if (usingAuthoredPose) {
      camera.fromArray(next.position)
      unitPixels = contentProjection(next, camera).unitPixels
      return false
    }
    const now = performance.now()
    const delta = Math.min(50, Math.max(1, now - lastFrameTime))
    lastFrameTime = now
    if (reducedMotion.matches) shownZoom = current.zoom
    else shownZoom += (current.zoom - shownZoom) * (1 - Math.exp(-delta / 42))
    const pending = Math.abs(current.zoom - shownZoom) > .0001
    if (!pending) shownZoom = current.zoom
    const pose = calibrationPose(next, { ...current, zoom: shownZoom })
    camera.set(pose.x, pose.y, pose.z)
    unitPixels = contentProjection(next, camera).unitPixels
    return pending
  }

  const toggle = () => {
    const resume = !enabled
    enabled = resume
    session.flush()
    if (drag && host.hasPointerCapture(drag.id)) host.releasePointerCapture(drag.id)
    drag = undefined
    frame = undefined
    current = undefined
    panel.hidden = !resume
    host.parentElement?.removeAttribute('data-calibration-preview')
    host.toggleAttribute('data-calibrating', resume)
    block.toggleAttribute('data-editing-content', resume)
    blockDrag = undefined
    scene.setMapCalibration(resume ? draw : undefined)
    showGuides?.(resume)
  }

  const onPointerDown = (event: PointerEvent) => {
    if (!enabled || !event.isPrimary || event.button !== 0) return
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false }
  }
  const onPointerMove = (event: PointerEvent) => {
    if (!frame || !current || !drag || drag.id !== event.pointerId) return
    if (!drag.moved) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) <= 8) return
      drag.moved = true
      host.setPointerCapture(event.pointerId)
    }
    usingAuthoredPose = false
    const pose = calibrationPose(frame, current)
    update(normalizedPose(frame, pose.x - (event.clientX - drag.x) / pose.scale,
      pose.y + (event.clientY - drag.y) / pose.scale, current.zoom))
    drag.x = event.clientX
    drag.y = event.clientY
    scene.requestMapCalibrationFrame()
  }
  const onDragEnd = (event: PointerEvent) => {
    if (drag?.id === event.pointerId) drag = undefined
  }
  const onLostCapture = (event: PointerEvent) => {
    // When capture transfers from the canvas to its host, the canvas's
    // lostpointercapture bubbles through the host before the drag continues.
    if (event.target === host) onDragEnd(event)
  }
  const onWheel = (event: WheelEvent) => {
    if (!enabled || !frame || !current) return
    event.preventDefault()
    usingAuthoredPose = false
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? frame.viewport.height : 1
    const zoom = Math.max(.1, Math.min(6, current.zoom * Math.exp(-event.deltaY * unit * .002)))
    const pose = calibrationPose(frame, current)
    const next = calibrationPose(frame, { ...current, zoom })
    const pivotX = frame.safe.x + frame.safe.width / 2 - frame.viewport.width / 2
    const pivotY = frame.safe.y + frame.safe.height / 2 - frame.viewport.height / 2
    update(normalizedPose(frame, pose.x + pivotX * (1 / pose.scale - 1 / next.scale),
      pose.y - pivotY * (1 / pose.scale - 1 / next.scale), zoom))
    scene.requestMapCalibrationFrame()
  }

  const onBlockDown = (event: PointerEvent) => {
    if (!enabled || !frame || event.button !== 0 || !event.isPrimary) return
    event.preventDefault()
    block.setPointerCapture(event.pointerId)
    blockDrag = { id: event.pointerId, x: event.clientX, y: event.clientY }
  }
  const onBlockMove = (event: PointerEvent) => {
    if (!frame || !blockDrag || blockDrag.id !== event.pointerId || unitPixels <= 0) return
    const base = mapComposition(frame.navigation, orientation).content
    const dx = event.clientX - blockDrag.x, dy = event.clientY - blockDrag.y
    if (!dx && !dy) return
    session.setContent(frame.navigation, orientation, { x: base.x + dx / unitPixels, y: base.y + dy / unitPixels })
    blockDrag.x = event.clientX
    blockDrag.y = event.clientY
    if (current) update(current, false)
    invalidateBlock()
    scene.requestMapCalibrationFrame()
  }
  const onBlockLost = () => { blockDrag = undefined }
  const onBlockClick = (event: MouseEvent) => {
    if (enabled) { event.preventDefault(); event.stopPropagation() }
  }

  async function exportSettings() {
    if (!frame || !current) return
    const cameraDraft = session.get(frame.navigation, orientation)
    if (cameraDraft && !calibrationExport(frame, current)) {
      status.textContent = 'This preview exceeds the normal framing limits. Zoom out or pan inside the safe area to export.'
      return
    }
    output.value = JSON.stringify(session.fragment(frame.navigation, orientation, cameraDraft), null, 2)
    output.hidden = false
    try {
      await navigator.clipboard.writeText(output.value)
      status.textContent = 'Camera JSON copied.'
    } catch {
      output.focus()
      output.select()
      status.textContent = 'Camera JSON selected for copying.'
    }
  }

  const onKey = (event: KeyboardEvent) => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey ||
        (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]'))) return
    const keyPressed = event.key.toLowerCase()
    if (keyPressed === 'c') toggle()
    if (!enabled) return
    if (keyPressed === 'p') host.parentElement?.toggleAttribute('data-calibration-preview')
    if (keyPressed === 'r' && frame) {
      if (event.shiftKey) {
        if (!window.confirm('Reset all local camera adjustments?')) return
        session.resetAll()
      } else session.reset(frame.navigation, orientation)
      current = undefined
      frame = undefined
      invalidateBlock()
      scene.setMapCalibration(draw)
    }
    if (keyPressed === 'e') {
      if (event.shiftKey) {
        session.download()
        status.textContent = 'Complete composition JSON downloaded.'
      } else void exportSettings()
    }
  }
  window.addEventListener('keydown', onKey)
  host.addEventListener('pointerdown', onPointerDown)
  host.addEventListener('pointermove', onPointerMove)
  host.addEventListener('lostpointercapture', onLostCapture)
  window.addEventListener('pointerup', onDragEnd)
  window.addEventListener('pointercancel', onDragEnd)
  host.addEventListener('wheel', onWheel, { passive: false })
  block.addEventListener('wheel', onWheel, { passive: false })
  block.addEventListener('pointerdown', onBlockDown)
  block.addEventListener('pointermove', onBlockMove)
  block.addEventListener('lostpointercapture', onBlockLost)
  block.addEventListener('click', onBlockClick, true)

  return {
    beforeNavigation() {
      session.flush()
      frame = undefined
      current = undefined
      if (drag && host.hasPointerCapture(drag.id)) host.releasePointerCapture(drag.id)
      drag = undefined
      blockDrag = undefined
    },
    dispose() {
      if (enabled) toggle()
      window.removeEventListener('keydown', onKey)
      host.removeEventListener('pointerdown', onPointerDown)
      host.removeEventListener('pointermove', onPointerMove)
      host.removeEventListener('lostpointercapture', onLostCapture)
      host.removeEventListener('wheel', onWheel)
      block.removeEventListener('wheel', onWheel)
      block.removeEventListener('pointerdown', onBlockDown)
      block.removeEventListener('pointermove', onBlockMove)
      block.removeEventListener('lostpointercapture', onBlockLost)
      block.removeEventListener('click', onBlockClick, true)
      window.removeEventListener('pointerup', onDragEnd)
      window.removeEventListener('pointercancel', onDragEnd)
    },
  }
}
