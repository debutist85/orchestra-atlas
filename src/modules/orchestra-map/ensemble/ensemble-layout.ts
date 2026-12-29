import { gsap } from 'gsap'
import { instrumentMetadata, type OrchestraInstrument } from '../../../domain/orchestra'
import { navigationPath } from '../navigation/navigation-path'
import type { EnsembleSnapshot } from './ensemble'
import { animateFamily, captureSeats, type Seat } from './ensemble-family-motion'
import { createEnsembleOverlay, ensembleMotion } from './ensemble-overlay'
import { ensembleViewportInsets } from './ensemble-overflow'

type Axis = 'scrollLeft' | 'scrollTop'
type LayoutEntry = {
  button: HTMLButtonElement
  rect: DOMRect
  svg: SVGSVGElement | null
  svgRect?: DOMRect
  label: HTMLSpanElement | null
  labelRect?: DOMRect
  labelOpacity: string
  font: string
  opacity: string
  seats: Seat[]
}
export type EnsembleLayout = ReturnType<typeof captureEnsembleLayout>

export function captureEnsembleLayout(list: HTMLUListElement, moving: ReadonlySet<string>) {
  const host = list.closest<HTMLElement>('[data-orientation]')
  const orientation = host?.dataset.orientation
  const axis: Axis = orientation === 'portrait' ? 'scrollLeft' : 'scrollTop'
  const horizontal = axis === 'scrollLeft'
  const rect = list.getBoundingClientRect()
  const viewport = { left: rect.left + list.clientLeft, top: rect.top + list.clientTop, width: list.clientWidth, height: list.clientHeight }
  const entries = new Map<string, LayoutEntry>()
  for (const button of list.querySelectorAll<HTMLButtonElement>('[data-ensemble-entry]')) {
    if (button.parentElement?.inert) continue
    const svg = button.querySelector('svg')
    const label = button.querySelector('span')
    const style = getComputedStyle(button)
    const path = button.dataset.ensembleEntry!
    entries.set(path, {
      button, rect: button.getBoundingClientRect(), svg, svgRect: svg?.getBoundingClientRect(),
      label, labelRect: label?.getBoundingClientRect(), labelOpacity: label?.style.opacity ?? '',
      font: style.font, opacity: style.opacity,
      seats: svg && moving.has(path) ? captureSeats(svg) : [],
    })
  }
  const extent = horizontal ? viewport.width : viewport.height
  const maximum = Math.max(0, (horizontal ? list.scrollWidth : list.scrollHeight) - extent)
  return { entries, orientation, axis, offset: list[axis], viewport, viewportInsets: ensembleViewportInsets(list), horizontal, extent, maximum, host }
}

function fadeClearedEntries(panel: HTMLElement, before: EnsembleLayout, timeline: gsap.core.Timeline, restores: (() => void)[], previousLayer?: HTMLElement, moving?: ReadonlySet<string>) {
  const layer = createEnsembleOverlay(panel, before)
  for (const [path, { button, rect, svgRect, font, opacity, labelOpacity }] of before.entries) {
    if (button.dataset.ensembleRemoving) continue
    const copy = button.cloneNode(true) as HTMLButtonElement
    copy.removeAttribute('data-ensemble-entry')
    Object.assign(copy.style, {
      position: 'absolute', font, opacity, left: rect.left - before.viewport.left + 'px',
      top: rect.top - before.viewport.top + 'px', width: rect.width + 'px', height: rect.height + 'px',
    })
    const svg = copy.querySelector('svg')
    if (svg && moving?.has(path)) svg.style.visibility = 'hidden'
    if (svg && svgRect) svg.style.height = svgRect.height + 'px'
    const label = copy.querySelector('span')
    if (label) label.style.opacity = labelOpacity
    layer.append(copy)
  }
  if (previousLayer) {
    delete previousLayer.dataset.ensembleFamilyMotion
    Object.assign(previousLayer.style, { position: 'absolute', left: 0, top: 0 })
    layer.append(previousLayer)
  }
  timeline.to(layer, { opacity: 0, duration: .22, ease: ensembleMotion.ease }, 0)
  restores.push(() => layer.remove())
}

export function revealDestination(before: EnsembleLayout, after: EnsembleLayout, entries: EnsembleSnapshot,
  previousMembers: readonly OrchestraInstrument[], members: readonly OrchestraInstrument[]) {
  const appeared = entries.map(({ group }) => ({ group, path: navigationPath(group) })).filter(({ path }) => !before.entries.has(path))
  const latest = members.findLast(id => !previousMembers.includes(id) && appeared.some(({ group }) =>
    group.level === 'instrument' ? group.instrumentId === id : group.familyId === instrumentMetadata(id)?.familyId))
  const family = latest ? instrumentMetadata(latest)?.familyId : undefined
  const expanded = previousMembers.find(id => !members.includes(id) && before.entries.has('/' + instrumentMetadata(id)?.familyId))
  const block = appeared.filter(({ group }) => latest
    ? group.level === 'family' ? group.familyId === family : group.instrumentId === latest
    : expanded && group.familyId === instrumentMetadata(expanded)?.familyId)
  const first = after.entries.get(block[0]?.path)?.rect
  const last = after.entries.get(block.at(-1)?.path ?? '')?.rect
  if (!first || !last) return after.offset
  const { horizontal, viewport, extent, offset, maximum } = after
  const start = horizontal ? viewport.left : viewport.top
  const itemStart = horizontal ? first.left : first.top
  const itemEnd = horizontal ? last.right : last.bottom
  const delta = itemEnd - itemStart > extent || itemStart < start ? itemStart - start : Math.max(0, itemEnd - start - extent)
  return Math.max(0, Math.min(maximum, offset + delta))
}

export function createEnsembleLayoutCoordinator(onSettled: () => void) {
  let stop: (() => void) | undefined
  let moving: { read: () => Seat[]; layer: HTMLElement; paths: ReadonlySet<string> } | undefined
  return {
    settle() { stop?.() },
    interruption(clear: boolean) {
      return {
        previousMotion: new Map(moving?.read().map(seat => [seat.id, seat])),
        previousLayer: clear ? moving?.layer.cloneNode(true) as HTMLElement | undefined : undefined,
        previousPaths: clear ? moving?.paths : undefined,
      }
    },
    play(
      list: HTMLUListElement, before: EnsembleLayout, after: EnsembleLayout, destination: number,
      outgoing: ReadonlySet<string>, incoming: ReadonlySet<string>, previousMotion: ReadonlyMap<string, Seat>,
      register?: (element: SVGSVGElement) => void | (() => void), previousLayer?: HTMLElement, previousPaths?: ReadonlySet<string>,
    ) {
      const panel = list.parentElement
      if (!panel || !after.host || before.orientation !== after.orientation || list.closest('[inert], [data-hidden], [data-handoff]')) return
      const { axis, offset } = after
      const motion = matchMedia('(prefers-reduced-motion: reduce)')
      if (motion.matches) {
        list[axis] = destination
        return
      }
      const restores: (() => void)[] = []
      const controller = new AbortController()
      const timeline = gsap.timeline({ paused: true, onComplete: finish })
      let pointer: number | undefined
      let releaseFrame = 0
      const observer = new MutationObserver(() => {
        if (after.host?.dataset.orientation !== after.orientation || list.closest('[inert], [data-hidden], [data-handoff]')) finish()
      })
      function finish() {
        if (stop !== finish) return
        stop = undefined
        moving = undefined
        cancelAnimationFrame(releaseFrame)
        timeline.kill()
        controller.abort()
        observer.disconnect()
        for (const restore of restores) restore()
        onSettled()
      }
      stop = finish
      if (!after.entries.size && before.entries.size) fadeClearedEntries(panel, before, timeline, restores, previousLayer, previousPaths)
      const { moveAt, moveFor, ease } = ensembleMotion
      for (const [path, entry] of after.entries) {
        const previous = before.entries.get(path)
        const button = entry.button
        if (!previous) {
          if (incoming.has(path)) continue
          timeline.fromTo(button, { opacity: 0 }, { opacity: 1, duration: .24, ease }, moveAt)
          restores.push(() => gsap.set(button, { clearProps: 'opacity' }))
          continue
        }
        const x = previous.rect.left - entry.rect.left
        const y = previous.rect.top - entry.rect.top
        if (Math.abs(x) < .5 && Math.abs(y) < .5) continue
        timeline.fromTo(button, { x, y }, { x: 0, y: 0, duration: moveFor, ease }, moveAt)
        restores.push(() => gsap.set(button, { clearProps: 'transform' }))
      }
      animateFamily({
        panel, before, after, outgoing, incoming, destination, timeline, restores, register, previousMotion,
        currentSeats: (read, layer) => { moving = { read, layer, paths: incoming } },
      })
      let written = offset
      if (Math.abs(destination - offset) > .5) {
        const scroll = { offset }
        timeline.to(scroll, {
          offset: destination, duration: moveFor, ease,
          onUpdate() {
            list[axis] = scroll.offset
            written = list[axis]
          },
        }, moveAt)
      }
      if (!timeline.duration()) { finish(); return }
      const options = { signal: controller.signal, passive: true }
      list.addEventListener('pointerdown', event => {
        pointer = event.pointerId
        // Keep the hit target under the pointer until the browser delivers its click.
        timeline.pause()
      }, options)
      const releasePointer = (event: PointerEvent) => {
        if (pointer !== event.pointerId) return
        pointer = undefined
        releaseFrame = requestAnimationFrame(() => {
          finish()
        })
      }
      window.addEventListener('pointerup', releasePointer, options)
      window.addEventListener('pointercancel', releasePointer, options)
      window.addEventListener('blur', finish, options)
      list.addEventListener('ensemble-removal-preview', finish, options)
      list.addEventListener('wheel', finish, options)
      list.addEventListener('keydown', finish, options)
      list.addEventListener('scroll', () => { if (Math.abs(list[axis] - written) > 1) finish() }, options)
      window.addEventListener('resize', finish, options)
      motion.addEventListener('change', () => {
        if (!motion.matches || pointer !== undefined) return
        finish()
        list[axis] = destination
      }, options)
      for (let element: HTMLElement | null = list.parentElement; element; element = element.parentElement) {
        observer.observe(element, { attributeFilter: ['data-orientation', 'data-hidden', 'data-handoff', 'inert'] })
      }
      timeline.play(0)
    },
  }
}
