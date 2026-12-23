import type { Vector3 } from 'three'
import type { MapFrame } from './framing'
import type { Rect } from '../utils/composition'

export function bindFramingGuides(svg: SVGSVGElement) {
  const [viewport, virtual, safe, selection, ensemble, mirror] = svg.querySelectorAll('rect')
  const target = svg.querySelector<SVGPathElement>('[data-camera-target]')!
  const playbackOutline = svg.querySelector<SVGPathElement>('[data-playback-outline]')!
  const setRect = (element: SVGRectElement, rect: Rect) => {
    element.setAttribute('x', String(rect.x))
    element.setAttribute('y', String(rect.y))
    element.setAttribute('width', String(rect.width))
    element.setAttribute('height', String(rect.height))
  }
  let previous: MapFrame | undefined
  let x = NaN, y = NaN, z = NaN
  return (frame: MapFrame, camera: Readonly<Vector3>) => {
    if (frame === previous && x === camera.x && y === camera.y && z === camera.z) return
    if (frame !== previous) {
      svg.setAttribute('viewBox', `0 0 ${frame.viewport.width} ${frame.viewport.height}`)
      setRect(viewport, { x: .5, y: .5, width: frame.viewport.width - 1, height: frame.viewport.height - 1 })
      setRect(virtual, frame.virtual)
      setRect(safe, frame.safe)
      setRect(ensemble, frame.ensemble)
      const { x, y, width, height } = frame.playback
      const { x: left, width: sharedWidth } = frame.virtual
      playbackOutline.setAttribute('d',
        `M${left} ${y}H${x}V${y + height}H${x + width}V${y}H${left + sharedWidth}`)
      mirror.style.display = frame.mirroredEnsemble ? '' : 'none'
      if (frame.mirroredEnsemble) setRect(mirror, frame.mirroredEnsemble)
      svg.dataset.focus = frame.navigation.level === 'orchestra' ? '/' :
        frame.navigation.level === 'family' ? frame.navigation.familyId : frame.navigation.instrumentId
    }
    previous = frame
    x = camera.x
    y = camera.y
    z = camera.z
    const group = frame.selected
    const focalPixels = frame.viewport.height / (2 * Math.tan(frame.renderFov * Math.PI / 360))
    const scale = focalPixels / (z - group.depth)
    const projectX = (worldX: number) => frame.viewport.width / 2 + (worldX - x) * scale
    const projectY = (worldY: number) => frame.viewport.height / 2 - (worldY - y) * scale
    setRect(selection, { x: projectX(group.left), y: projectY(group.top),
      width: (group.right - group.left) * scale, height: (group.top - group.bottom) * scale })
    const cx = projectX(frame.center[0]), cy = projectY(frame.center[1])
    target.setAttribute('d', `M${cx - 5} ${cy}h10 M${cx} ${cy - 5}v10`)
  }
}

export function bindUIPlaceholders(layer: HTMLElement) {
  const [ensemble, playback] = layer.querySelectorAll<HTMLElement>('[data-placeholder]')
  let previous: MapFrame | undefined
  return (frame: MapFrame) => {
    if (frame === previous) return
    previous = frame
    for (const [element, { x, y, width, height }] of [[ensemble, frame.ensemble], [playback, frame.playback]] as const) {
      Object.assign(element.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` })
    }
    layer.dataset.orientation = frame.viewport.width <= frame.viewport.height ? 'portrait' : 'landscape'
  }
}
