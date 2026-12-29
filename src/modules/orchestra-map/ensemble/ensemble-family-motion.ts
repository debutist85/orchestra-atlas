import type { OrchestraInstrument } from '../../../domain/orchestra'
import { miniatureHaloStops, miniatureIllumination } from './miniature-illumination'
import { createEnsembleOverlay, ensembleMotion } from './ensemble-overlay'
import type { EnsembleLayout } from './ensemble-layout'

const svgNamespace = 'http://www.w3.org/2000/svg'
const svg = <K extends keyof SVGElementTagNameMap>(name: K) => document.createElementNS(svgNamespace, name)
let sequence = 0

export type Seat = {
  id: string
  instrument: OrchestraInstrument
  color: string
  x: number
  y: number
  radius: number
  opacity: number
}

export function captureSeats(element: SVGSVGElement) {
  const matrix = element.getScreenCTM()
  if (!matrix) return []
  const scale = Math.hypot(matrix.a, matrix.b)
  return [...element.querySelectorAll<SVGCircleElement>('[data-seat]')].map(circle => {
    const x = circle.cx.baseVal.value
    const y = circle.cy.baseVal.value
    return {
      id: circle.dataset.seat!,
      instrument: circle.dataset.instrument as OrchestraInstrument,
      color: circle.getAttribute('fill')!,
      x: matrix.a * x + matrix.c * y + matrix.e,
      y: matrix.b * x + matrix.d * y + matrix.f,
      radius: circle.r.baseVal.value * scale,
      opacity: 1,
    }
  })
}

export function familyChanges(before: readonly string[], after: readonly string[]) {
  const old = before.filter(path => !after.includes(path))
  const next = after.filter(path => !before.includes(path))
  const isFamily = (path: string) => path.lastIndexOf('/') === 0
  const matching = (family: string, paths: readonly string[]) => paths.filter(path => path.startsWith(family + '/'))
  const consolidating = next.filter(path => isFamily(path) && matching(path, old).length)
  const expanding = old.filter(path => isFamily(path) && matching(path, next).length)
  return {
    outgoing: new Set([...expanding, ...consolidating.flatMap(path => matching(path, old))]),
    incoming: new Set([...consolidating, ...expanding.flatMap(path => matching(path, next))]),
  }
}

export function seatTrajectories(from: readonly Seat[], to: readonly Seat[], horizontal: boolean, scroll: number) {
  const starts = new Map(from.map(seat => [seat.id, seat]))
  const ends = new Map(to.map(seat => [seat.id, seat]))
  const shift = (seat: Seat) => ({ ...seat, x: seat.x - (horizontal ? scroll : 0), y: seat.y - (horizontal ? 0 : scroll) })
  return [...new Set([...starts.keys(), ...ends.keys()])].map(id => {
    const start = starts.get(id)
    const end = ends.get(id)
    return {
      start: start ?? { ...end!, opacity: 0 },
      end: end ? shift(end) : { ...shift(start!), opacity: 0 },
      entering: !start,
      leaving: !end,
    }
  })
}

type RegisterIllumination = (element: SVGSVGElement) => void | (() => void)

export function animateFamily({
  panel, before, after, outgoing, incoming, destination, timeline, restores, register, currentSeats, previousMotion,
}: {
  panel: HTMLElement; before: EnsembleLayout; after: EnsembleLayout
  outgoing: ReadonlySet<string>; incoming: ReadonlySet<string>; destination: number
  timeline: gsap.core.Timeline; restores: (() => void)[]
  register?: RegisterIllumination
  currentSeats: (read: () => Seat[], layer: HTMLElement) => void
  previousMotion: ReadonlyMap<string, Seat>
}) {
  if (!incoming.size) return
  const previous = [...outgoing].flatMap(path => before.entries.get(path) ?? [])
  const next = [...incoming].flatMap(path => after.entries.get(path) ?? [])
  const { left, top, width, height } = after.viewport
  const trajectories = seatTrajectories(previous.flatMap(entry => entry.seats.map(seat => previousMotion.get(seat.id) ?? seat)),
    next.flatMap(entry => entry.seats),
    after.horizontal, destination - after.offset).filter(({ start, end }) => {
    const padding = Math.max(start.radius, end.radius) * miniatureIllumination.haloRadiusScale
    return Math.max(start.x, end.x) + padding >= left && Math.min(start.x, end.x) - padding <= left + width
      && Math.max(start.y, end.y) + padding >= top && Math.min(start.y, end.y) - padding <= top + height
  })
  if (!trajectories.length) return
  const layer = createEnsembleOverlay(panel, after)
  layer.dataset.ensembleFamilyMotion = ''
  const plane = svg('svg')
  plane.classList.add('atlas-ensemble-miniature', 'atlas-ensemble-motion-plane')
  const defs = svg('defs')
  plane.append(defs)
  layer.append(plane)

  const gradients = new Map<string, string>()
  const groups = new Map<OrchestraInstrument, { core: SVGGElement; halo: SVGGElement }>()
  const instance = 'ensemble-motion-' + ++sequence
  const moving = trajectories.map(trajectory => {
    const seat = trajectory.start
    let pair = groups.get(seat.instrument)
    if (!pair) {
      const core = svg('g'), halo = svg('g')
      core.dataset.miniatureCore = halo.dataset.miniatureHalo = seat.instrument
      halo.setAttribute('fill-opacity', '0')
      pair = { core, halo }
      groups.set(seat.instrument, pair)
    }
    const coreNode = svg('circle')
    coreNode.dataset.movingSeat = seat.id
    coreNode.setAttribute('r', '1')
    coreNode.setAttribute('fill', seat.color)
    coreNode.style.setProperty('--miniature-color', seat.color)
    pair.core.append(coreNode)
    let gradient = gradients.get(seat.color)
    if (!gradient) {
      gradient = instance + '-' + gradients.size
      gradients.set(seat.color, gradient)
      const radial = svg('radialGradient')
      radial.id = gradient
      for (const [offset, opacity] of miniatureHaloStops) {
        const stop = svg('stop')
        stop.setAttribute('stop-color', seat.color)
        stop.setAttribute('offset', String(offset))
        stop.setAttribute('stop-opacity', String(opacity))
        radial.append(stop)
      }
      defs.append(radial)
    }
    const haloNode = svg('circle')
    haloNode.setAttribute('r', String(miniatureIllumination.haloRadiusScale))
    haloNode.setAttribute('fill', `url(#${gradient})`)
    pair.halo.append(haloNode)
    if (seat.opacity !== 1) {
      coreNode.setAttribute('opacity', String(seat.opacity))
      haloNode.setAttribute('opacity', String(seat.opacity))
    }
    return { ...trajectory, coreNode, haloNode, shown: { ...seat } }
  })
  for (const { halo } of groups.values()) plane.append(halo)
  for (const { core } of groups.values()) plane.append(core)
  const detach = register?.(plane)
  restores.push(() => { detach?.(); layer.remove() })

  for (const entry of previous) {
    if (!entry.label || !entry.labelRect) continue
    const label = entry.label.cloneNode(true) as HTMLSpanElement
    const bounds = entry.labelRect
    Object.assign(label.style, {
      position: 'absolute', left: bounds.left - left + 'px', top: bounds.top - top + 'px',
      width: bounds.width + 'px', font: entry.font, textAlign: 'center', color: 'var(--color-ivory)',
    })
    layer.append(label)
    timeline.to(label, { opacity: 0, duration: ensembleMotion.oldLabelFor }, 0)
  }
  for (const entry of next) {
    if (entry.svg) {
      const element = entry.svg
      element.style.visibility = 'hidden'
      restores.push(() => { element.style.visibility = '' })
    }
    if (entry.label) {
      const label = entry.label
      label.style.opacity = '0'
      timeline.to(label, { opacity: 1, duration: ensembleMotion.duration - ensembleMotion.newLabelAt }, ensembleMotion.newLabelAt)
      restores.push(() => { label.style.opacity = '' })
    }
  }
  const progress = { value: 0 }
  const paint = () => {
    const amount = progress.value
    for (const { start, end, coreNode, haloNode, entering, leaving, shown } of moving) {
      shown.x = start.x + (end.x - start.x) * amount
      shown.y = start.y + (end.y - start.y) * amount
      shown.radius = start.radius + (end.radius - start.radius) * amount
      const fade = entering ? Math.max(0, (amount - .25) / .75) : leaving ? Math.min(1, amount * 2) : amount
      const opacity = start.opacity + (end.opacity - start.opacity) * fade
      if (shown.opacity !== opacity) {
        shown.opacity = opacity
        coreNode.setAttribute('opacity', String(opacity))
        haloNode.setAttribute('opacity', String(opacity))
      }
      const transform = `translate(${shown.x - left} ${shown.y - top}) scale(${shown.radius})`
      coreNode.setAttribute('transform', transform)
      haloNode.setAttribute('transform', transform)
    }
  }
  currentSeats(() => moving.map(({ shown }) => ({ ...shown })), layer)
  paint()
  timeline.to(progress, { value: 1, duration: ensembleMotion.moveFor, ease: ensembleMotion.ease, onUpdate: paint }, ensembleMotion.moveAt)
}
