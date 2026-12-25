import type { OrchestraScene } from '../../modules/orchestra-map/rendering/OrchestraScene'
import { hitRegionOutline } from '../../modules/orchestra-map/navigation/hit-region-outline'
import type { GroupHitRegion } from '../../modules/orchestra-map/navigation/group-hit-regions'
import type { ShapePoint } from '../../modules/orchestra-map/navigation/light-shape'
import { familyName } from '../../modules/orchestra-map/navigation/navigation'
import type { OrchestraSceneConfig } from '../../modules/orchestra-map/config'
import './hit-region-debug.css'

const svgNamespace = 'http://www.w3.org/2000/svg'

export function bindHitRegionDebug(host: HTMLDivElement, scene: OrchestraScene, config: OrchestraSceneConfig) {
  const panel = document.createElement('div')
  panel.className = 'map-hit-debug'
  panel.setAttribute('aria-hidden', 'true')
  panel.hidden = true
  const svg = document.createElementNS(svgNamespace, 'svg')
  const action = document.createElement('div')
  action.className = 'map-hit-debug__action'
  panel.append(svg, action)
  host.append(panel)

  const layers = new Map<string, { group: SVGGElement; outline: SVGPathElement; label: SVGTextElement }>()
  let pointer: ShapePoint | undefined
  let highlighted: string | undefined
  type Draw = NonNullable<Parameters<OrchestraScene['setMapHitDebug']>[0]>
  let previousRegions: Parameters<Draw>[1] | undefined
  let previousProjection = ''
  const outlines = new WeakMap<GroupHitRegion, string>()

  const updateFeedback = () => {
    const hit = pointer && document.elementFromPoint(pointer.x, pointer.y) === host.querySelector('canvas')
      ? scene.mapNavigationAt(pointer.x, pointer.y) : undefined
    const winner = hit?.winner?.id
    if (highlighted !== winner) {
      if (highlighted) layers.get(highlighted)?.group.removeAttribute('data-winner')
      if (winner) layers.get(winner)?.group.setAttribute('data-winner', '')
      highlighted = winner
    }
    const destination = hit?.destination
    const label = destination
      ? hit.winner ? `Navigate to ${hit.winner.name}`
        : `Back to ${destination.level === 'orchestra' ? 'Orchestra' : familyName(config, destination.familyId)}`
      : 'No action'
    if (action.textContent !== label) action.textContent = label
  }
  const onPointerMove = (event: PointerEvent) => {
    pointer = { x: event.clientX, y: event.clientY }
    updateFeedback()
  }
  const onPointerLeave = () => {
    pointer = undefined
    updateFeedback()
  }

  const draw: Draw = (frame, regions, { scale, translation }) => {
    const { width, height } = frame.viewport
    const projection = `${width}:${height}:${scale}:${translation.x}:${translation.y}`
    if (previousRegions === regions && previousProjection === projection) return
    if (previousRegions !== regions) {
      layers.clear()
      svg.replaceChildren()
      highlighted = undefined
      for (const region of regions) {
        const group = document.createElementNS(svgNamespace, 'g')
        const outline = document.createElementNS(svgNamespace, 'path')
        const label = document.createElementNS(svgNamespace, 'text')
        group.dataset.region = region.id
        group.toggleAttribute('data-protected', frame.navigation.level === 'instrument')
        group.style.color = region.color
        label.textContent = region.name
        let boundary = outlines.get(region)
        if (boundary === undefined) {
          boundary = hitRegionOutline(region.cells)
          outlines.set(region, boundary)
        }
        outline.setAttribute('d', boundary)
        outline.setAttribute('fill-rule', 'evenodd')
        outline.setAttribute('vector-effect', 'non-scaling-stroke')
        group.append(outline, label)
        svg.append(group)
        layers.set(region.id, { group, outline, label })
      }
    }
    previousRegions = regions
    previousProjection = projection
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`)
    svg.style.visibility = Number.isFinite(scale) && scale > 0 ? '' : 'hidden'
    if (svg.style.visibility === 'hidden') return
    const project = ({ x, y }: ShapePoint) => ({ x: x * scale + translation.x, y: -y * scale + translation.y })
    for (const region of regions) {
      const layer = layers.get(region.id)!
      const center = project(region.center)
      layer.outline.setAttribute('transform', `translate(${translation.x} ${translation.y}) scale(${scale} ${-scale})`)
      layer.label.setAttribute('x', String(center.x))
      layer.label.setAttribute('y', String(center.y))
    }
    updateFeedback()
  }

  const disable = () => {
    panel.hidden = true
    scene.setMapHitDebug()
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerout', onPointerOut)
    window.removeEventListener('blur', onPointerLeave)
    pointer = undefined
    previousProjection = ''
  }
  const onPointerOut = (event: PointerEvent) => {
    if (!event.relatedTarget) onPointerLeave()
  }
  return {
    toggle() {
      if (!panel.hidden) {
        disable()
        return
      }
      panel.hidden = false
      window.addEventListener('pointermove', onPointerMove, { passive: true })
      window.addEventListener('pointerout', onPointerOut)
      window.addEventListener('blur', onPointerLeave)
      scene.setMapHitDebug(draw)
      updateFeedback()
    },
    dispose() {
      disable()
      panel.remove()
    },
  }
}
