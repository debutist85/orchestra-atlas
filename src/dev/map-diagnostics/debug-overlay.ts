import type { Vector3 } from 'three'
import type { MapFrame } from '../../modules/orchestra-map/composition/framing'
import type { Rect } from '../../modules/orchestra-map/composition/composition'
import { rectUnion } from '../../modules/orchestra-map/art-direction/typography'
import { fitProtectedComposition, inside, overlaps, protectedRects } from '../../modules/orchestra-map/composition/protected-framing'
import { mapComposition } from '../../modules/orchestra-map/composition/compositions'

export function bindFramingGuides(svg: SVGSVGElement) {
  const [viewport, virtual, safe, selection, ensemble, mirror] = svg.querySelectorAll('rect')
  const protectedOutline = svg.querySelector<SVGPathElement>('[data-protected-bounds]')!
  const constraint = svg.querySelector<SVGTextElement>('[data-framing-constraint]')!
  const authored = svg.querySelector<SVGPathElement>('[data-caption-authored]')!
  const adapted = svg.querySelector<SVGPathElement>('[data-caption-adapted]')!
  const displacement = svg.querySelector<SVGPathElement>('[data-caption-displacement]')!
  const correction = svg.querySelector<SVGTextElement>('[data-framing-correction]')!
  const outline = ({ x, y, width, height }: Rect) => `M${x} ${y}h${width}v${height}h${-width}Z`
  const landscapeOutline = svg.querySelector<SVGPathElement>('[data-landscape-available]')!
  const viewportCenterMark = svg.querySelector<SVGPathElement>('[data-viewport-center]')!
  const landscapeReadout = svg.querySelector<SVGTextElement>('[data-landscape-framing]')!
  const availableOutline = svg.querySelector<SVGPathElement>('[data-portrait-available]')!
  const surplus = svg.querySelector<SVGPathElement>('[data-portrait-surplus]')!
  const portraitReadout = svg.querySelector<SVGTextElement>('[data-portrait-framing]')!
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
  let contentX: number | undefined, contentY: number | undefined
  return (frame: MapFrame, camera: Readonly<Vector3>) => {
    const editingContent = frame.captionSize && !frame.protectedFit
      ? mapComposition(frame.navigation, frame.viewport.width > frame.viewport.height ? 'landscape' : 'portrait').content : undefined
    if (frame === previous && x === camera.x && y === camera.y && z === camera.z &&
      contentX === editingContent?.x && contentY === editingContent?.y) return
    contentX = editingContent?.x
    contentY = editingContent?.y
    if (frame !== previous) {
      svg.setAttribute('viewBox', `0 0 ${frame.viewport.width} ${frame.viewport.height}`)
      setRect(viewport, { x: .5, y: .5, width: frame.viewport.width - 1, height: frame.viewport.height - 1 })
      setRect(virtual, frame.virtual)
      const landscape = frame.landscapeAvailable
      if (landscape) {
        const { viewport, virtual } = frame
        const viewportCenter = [viewport.width / 2, viewport.height / 2]
        const availableCenter = [landscape.x + landscape.width / 2, landscape.y + landscape.height / 2]
        const cinematicCenter = [virtual.x + virtual.width / 2, virtual.y + virtual.height / 2]
        const inset = { top: landscape.y, bottom: landscape.y, left: landscape.x, right: landscape.x }
        const margins = { vertical: (landscape.height - virtual.height) / 2, horizontal: (landscape.width - virtual.width) / 2 }
        svg.dataset.landscapeFraming = JSON.stringify({ available: [landscape.x, landscape.y, landscape.width, landscape.height],
          viewportCenter, availableCenter, cinematicCenter, inset, margins, playback: frame.playback.height, ensemblePerSide: frame.ensemble.width })
        landscapeOutline.setAttribute('d', outline(landscape))
        const [cx, cy] = viewportCenter
        viewportCenterMark.setAttribute('d', `M${cx - 6} ${cy}h12 M${cx} ${cy - 6}v12`)
        landscapeReadout.textContent = `Playback ${frame.playback.height.toFixed(1)} px · top/bottom ${inset.top.toFixed(1)} px · left/right ${inset.left.toFixed(1)} px + ${frame.ensemble.width.toFixed(1)} px ensemble · cinematic margins ${margins.horizontal.toFixed(1)} × ${margins.vertical.toFixed(1)} px`
      } else {
        delete svg.dataset.landscapeFraming
        landscapeOutline.removeAttribute('d')
        viewportCenterMark.removeAttribute('d')
        landscapeReadout.textContent = ''
      }
      const available = frame.portraitAvailable
      if (available) {
        const { virtual: cinematic } = frame
        const upper = Math.max(0, cinematic.y - available.y)
        const lower = Math.max(0, available.y + available.height - cinematic.y - cinematic.height)
        const constrained = upper + lower > .01 ? 'width' : 'height'
        const rulerX = available.x + 8
        const ruler = (top: number, bottom: number) => `M${rulerX - 3} ${top}h6m-3 0V${bottom}m-3 0h6`
        availableOutline.setAttribute('d', outline(available))
        if (upper + lower > .01) surplus.setAttribute('d', ruler(available.y, cinematic.y) + ruler(cinematic.y + cinematic.height, available.y + available.height))
        else surplus.removeAttribute('d')
        portraitReadout.textContent = `Available ${available.height.toFixed(1)} px · cinematic ${cinematic.height.toFixed(1)} px · above ${upper.toFixed(1)} / below ${lower.toFixed(1)} px · ${constrained}-constrained`
        svg.dataset.portraitFraming = JSON.stringify({ available, upper, lower, offset: upper, constrained })
      } else {
        availableOutline.removeAttribute('d')
        surplus.removeAttribute('d')
        portraitReadout.textContent = ''
        delete svg.dataset.portraitFraming
      }
      setRect(safe, frame.safe)
      setRect(ensemble, frame.ensemble)
      const { x, y, width, height } = frame.playback
      const { x: left, width: sharedWidth } = frame.mirroredEnsemble ? frame.virtual : frame.playback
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
    // Calibration keeps the editable pose raw, but shows where runtime
    // would place the caption for that same camera and viewport.
    const preview = editingContent ? { ...frame, position: [x, y, z] as MapFrame['position'] } : frame
    if (editingContent) fitProtectedComposition(preview)
    const adaptive = preview.adaptiveFraming
    if (adaptive) {
      const { preferred, resolved, reason, valid } = adaptive
      const dx = resolved.x - preferred.x, dy = resolved.y - preferred.y
      svg.dataset.adaptive = JSON.stringify({ ...adaptive, dx, dy, cameraCorrection: 0, raw: Boolean(editingContent) })
      correction.textContent = `${frame.viewport.width} × ${frame.viewport.height} (${(frame.viewport.width / frame.viewport.height).toFixed(2)}:1) · frame ${Math.round(frame.safe.width)} × ${Math.round(frame.safe.height)} · ${reason} · Δ ${dx.toFixed(1)}, ${dy.toFixed(1)} px`
      if (dx || dy) {
        authored.setAttribute('d', outline(preferred))
        adapted.setAttribute('d', outline(resolved))
        displacement.setAttribute('d', `M${preferred.x} ${preferred.y}L${resolved.x} ${resolved.y}`)
      } else {
        authored.removeAttribute('d')
        adapted.removeAttribute('d')
        displacement.removeAttribute('d')
      }
      correction.dataset.valid = String(valid)
    } else {
      delete svg.dataset.adaptive
      correction.textContent = ''
      for (const path of [authored, adapted, displacement]) path.removeAttribute('d')
    }
    if (frame.captionSize) {
      const { nodes, caption } = protectedRects(frame, camera)
      const bounds = caption ? rectUnion([nodes, caption]) : nodes
      const violation = !inside(bounds, frame.safe) || Boolean(caption && overlaps(nodes, caption))
      const warning = frame.fitConstraint ?? (violation ? 'Protected composition exceeds safe framing' : '')
      if (constraint.textContent !== warning) constraint.textContent = warning
      protectedOutline.setAttribute('stroke', violation ? '#ff8e86' : '#fff1bc')
      protectedOutline.setAttribute('d', `M${bounds.x} ${bounds.y}h${bounds.width}v${bounds.height}h${-bounds.width}Z`)
    } else {
      protectedOutline.removeAttribute('d')
      constraint.textContent = ''
    }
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
