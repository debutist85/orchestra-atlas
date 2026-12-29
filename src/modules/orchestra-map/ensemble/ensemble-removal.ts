import { parseNavigationPath } from '../navigation/navigation-path'
import type { GroupReference } from '../composition/composition'
import { directionalGesture, tapDistance, type EnsembleDirection } from './directional-gesture'

export function bindEnsembleRemoval(panel: HTMLElement, direction: () => EnsembleDirection | undefined,
  remove: (group: GroupReference) => void) {
  type Entry = { button: HTMLButtonElement; group: GroupReference }
  type Drag = Entry & { id: number; direction: EnsembleDirection; track: ReturnType<typeof directionalGesture>; moved: boolean }
  let drag: Drag | undefined
  let suppressed: Pick<Drag, 'button' | 'id'> | undefined
  let sequence: AbortController | undefined

  const entryAt = (target: EventTarget | null): Entry | undefined => {
    const button = target instanceof Element && target.closest<HTMLButtonElement>('button[data-ensemble-entry]')
    if (!button || button.closest('[inert]') || !button.dataset.ensembleEntry) return
    const { navigation } = parseNavigationPath(button.dataset.ensembleEntry)
    if (navigation.level !== 'orchestra') return { button, group: navigation }
  }

  let presentation: { source: HTMLButtonElement; layer: HTMLElement; animation?: Animation; exiting?: boolean } | undefined

  const clearPresentation = () => {
    if (!presentation) return
    const { source, layer, animation } = presentation
    presentation = undefined
    document.removeEventListener('pointerdown', clearPresentation, true)
    animation?.cancel()
    layer.remove()
    delete source.dataset.ensembleRemoving
  }

  const showPresentation = (source: HTMLButtonElement) => {
    if (presentation) return presentation.layer
    // Let the layout coordinator release temporary ownership before cloning.
    source.dispatchEvent(new Event('ensemble-removal-preview', { bubbles: true }))
    const { left, top, width, height } = source.getBoundingClientRect()
    const style = getComputedStyle(source)
    const layer = document.createElement('div')
    layer.className = 'atlas-ensemble atlas-ensemble-drag-preview'
    layer.setAttribute('aria-hidden', 'true')
    layer.inert = true
    Object.assign(layer.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` })
    // Use the rendered miniature and label. Preserve the computed container-
    // relative sizing when the copy leaves the Map's CSS sizing container.
    const copy = source.cloneNode(true) as HTMLButtonElement
    copy.removeAttribute('data-ensemble-entry')
    Object.assign(copy.style, { font: style.font, color: style.color, padding: style.padding, height: `${height}px` })
    const svg = source.querySelector('svg')
    const copiedSvg = copy.querySelector('svg')
    if (svg && copiedSvg) {
      copiedSvg.style.height = getComputedStyle(svg).height
      const gradients = new Map<string, string>()
      for (const gradient of copiedSvg.querySelectorAll('radialGradient[id]')) {
        const id = gradient.id
        gradient.id = id + '-drag'
        gradients.set(`url(#${id})`, `url(#${gradient.id})`)
      }
      for (const circle of copiedSvg.querySelectorAll('[data-miniature-halo] circle')) {
        const fill = gradients.get(circle.getAttribute('fill') ?? '')
        if (fill) circle.setAttribute('fill', fill)
      }
    }
    layer.append(copy)
    document.body.append(layer)
    presentation = { source, layer }
    source.dataset.ensembleRemoving = 'tracking'
    return layer
  }

  const finishTracking = () => {
    drag = undefined
    sequence?.abort()
    sequence = undefined
  }

  const cancel = () => {
    if (drag) suppressed = drag
    finishTracking()
    clearPresentation()
  }

  const settlePresentation = (exiting: boolean) => {
    if (!presentation) return
    const { layer } = presentation
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      clearPresentation()
      return
    }
    const start = { transform: layer.style.transform, opacity: getComputedStyle(layer).opacity }
    const animation = layer.animate([
      start,
      exiting ? { ...start, opacity: 0 } : { transform: 'translate(0, 0)', opacity: 1 },
    ], { duration: exiting ? 180 : 140, easing: 'ease-out', fill: 'forwards' })
    presentation.animation = animation
    presentation.exiting = exiting
    document.addEventListener('pointerdown', clearPresentation, true)
    animation.onfinish = () => {
      if (presentation?.animation === animation) clearPresentation()
    }
  }

  const positionPresentation = (current: Drag, forward: number, ready: boolean) => {
    const layer = showPresentation(current.button)
    const status = ready ? 'ready' : 'tracking'
    if (current.button.dataset.ensembleRemoving !== status) {
      current.button.dataset.ensembleRemoving = status
    }
    if (layer.dataset.ensembleRemoving !== status) layer.dataset.ensembleRemoving = status
    const shift = Math.max(0, forward)
    layer.style.transform = current.direction === 'right' ? `translateX(${-shift}px)` : `translateY(${shift}px)`
  }

  const move = (event: PointerEvent) => {
    const current = drag
    if (!current || event.pointerId !== current.id) return
    if (direction() !== current.direction || !current.button.isConnected) { cancel(); return }
    const result = current.track(event.clientX, event.clientY)
    current.moved ||= result.moved > tapDistance
    if (result.intent !== 'directional') return
    positionPresentation(current, result.forward, result.ready)
  }

  const end = (event: PointerEvent) => {
    const current = drag
    if (!current || current.id !== event.pointerId) return
    if (event.type !== 'pointerup' || direction() !== current.direction || !current.button.isConnected) { cancel(); return }
    const result = current.track(event.clientX, event.clientY)
    if (current.moved || result.moved > tapDistance) suppressed = current
    finishTracking()
    if (result.ready) positionPresentation(current, result.forward, true)
    settlePresentation(result.ready)
    if (result.ready) remove(current.group)
  }

  const down = (event: PointerEvent) => {
    if (drag || !event.isPrimary || event.button !== 0) return
    suppressed = undefined
    const axis = direction()
    const entry = entryAt(event.target)
    if (!axis || !entry) return
    clearPresentation()
    drag = { ...entry, id: event.pointerId, direction: axis,
      track: directionalGesture(axis === 'right' ? 'left' : 'down', event.clientX, event.clientY), moved: false }
    sequence = new AbortController()
    const options = { capture: true, signal: sequence.signal }
    // Preserve native touch capture and scrolling. Document tracking lets a
    // mouse drag finish outside the entry without capturing the tap.
    document.addEventListener('pointermove', move, options)
    document.addEventListener('pointerup', end, options)
    document.addEventListener('pointercancel', end, options)
    document.addEventListener('lostpointercapture', end, options)
    document.addEventListener('pointerdown', other => {
      if (other.pointerId !== drag?.id || (other.pointerType === 'mouse' && other.button === 0)) cancel()
    }, options)
  }

  const click = (event: MouseEvent) => {
    if (!suppressed || event.detail === 0) return
    const matches = event instanceof PointerEvent && event.pointerId > 0
      ? event.pointerId === suppressed.id
      : event.target instanceof Node && suppressed.button.contains(event.target)
    if (!matches) return
    suppressed = undefined
    event.preventDefault()
    event.stopPropagation()
  }

  panel.addEventListener('pointerdown', down)
  const handleScroll = () => {
    // Removing an entry may clamp the scroll position after release.
    if (!presentation?.exiting) cancel()
  }
  panel.addEventListener('scroll', handleScroll, true)
  window.addEventListener('resize', cancel)
  window.addEventListener('blur', cancel)
  const preventNativeDrag = (event: DragEvent) => { if (drag) event.preventDefault() }
  panel.addEventListener('dragstart', preventNativeDrag)
  panel.addEventListener('click', click, true)
  return {
    cancel,
    dispose() {
      cancel()
      panel.removeEventListener('scroll', handleScroll, true)
      window.removeEventListener('resize', cancel)
      window.removeEventListener('blur', cancel)
      panel.removeEventListener('dragstart', preventNativeDrag)
      suppressed = undefined
      panel.removeEventListener('pointerdown', down)
      panel.removeEventListener('click', click, true)
    },
  }
}
