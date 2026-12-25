type PositionDrag = {
  move(dx: number, dy: number): void
  finish(commit: boolean): void
}

/** Capture before OrbitControls and retain ownership until release or cancellation. */
export function bindModelPositionDrag(host: HTMLElement, canvas: HTMLCanvasElement,
  begin: (event: PointerEvent) => PositionDrag | undefined) {
  let drag: { id: number; x: number; y: number; action: PositionDrag } | undefined
  let suppressClick = false
  const stop = (event: Event) => { event.preventDefault(); event.stopImmediatePropagation() }
  const cancel = () => {
    const current = drag
    if (!current) return
    drag = undefined
    current.action.finish(false)
    if (host.hasPointerCapture(current.id)) host.releasePointerCapture(current.id)
  }
  const down = (event: PointerEvent) => {
    if (drag) { stop(event); cancel(); return }
    suppressClick = false
    if (!event.isPrimary || event.button !== 0 || (event.target !== canvas &&
      !(event.target instanceof Element && event.target.closest('.instrument-anchor')))) return
    const action = begin(event)
    if (!action) return
    stop(event)
    suppressClick = true
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, action }
    host.setPointerCapture(event.pointerId)
  }
  const move = (event: PointerEvent) => {
    if (!drag || drag.id !== event.pointerId) return
    stop(event)
    drag.action.move(event.clientX - drag.x, event.clientY - drag.y)
  }
  const up = (event: PointerEvent) => {
    if (!drag || drag.id !== event.pointerId) return
    move(event)
    const current = drag
    drag = undefined
    current.action.finish(true)
  }
  const interrupted = (event: PointerEvent) => {
    if (drag?.id === event.pointerId) cancel()
  }
  const click = (event: MouseEvent) => { if (suppressClick && event.detail) stop(event) }
  const wheel = (event: WheelEvent) => { if (drag) stop(event) }
  host.addEventListener('pointerdown', down, true)
  host.addEventListener('pointermove', move, true)
  host.addEventListener('pointerup', up, true)
  host.addEventListener('pointercancel', interrupted, true)
  host.addEventListener('lostpointercapture', interrupted, true)
  host.addEventListener('click', click, true)
  host.addEventListener('wheel', wheel, { capture: true, passive: false })
  window.addEventListener('blur', cancel)
  return {
    cancel,
    dispose() {
      cancel()
      host.removeEventListener('pointerdown', down, true)
      host.removeEventListener('pointermove', move, true)
      host.removeEventListener('pointerup', up, true)
      host.removeEventListener('pointercancel', interrupted, true)
      host.removeEventListener('lostpointercapture', interrupted, true)
      host.removeEventListener('click', click, true)
      host.removeEventListener('wheel', wheel, true)
      window.removeEventListener('blur', cancel)
    },
  }
}
