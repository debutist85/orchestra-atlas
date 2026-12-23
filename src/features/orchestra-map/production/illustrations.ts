import type { Vector3 } from 'three'
import { intrinsicArtworkStyle, tintMatrix } from '../art-direction/render'
import { compositionCamera, compositionSpace, designLength } from '../art-direction/space'
import { anchorPoint } from '../art-direction/typography'
import { instrumentCatalog } from '../catalog'
import { orchestraSceneConfig } from '../config'
import { identityFigures } from '../identity-layout'
import { familySections } from '../utils/navigation'
import { navigationPath } from '../utils/navigation-path'
import { mapComposition } from './compositions'
import type { MapFrame } from './framing'

const svgNamespace = 'http://www.w3.org/2000/svg'

function createIllustration(frame: MapFrame, orientation: 'landscape' | 'portrait', filterId: string) {
  const { navigation } = frame
  const figures = identityFigures(navigation)
  const figure = figures[orientation] ?? figures.landscape ?? figures.portrait
  const art = mapComposition(navigation, orientation)
  if (!figure || !art.treatment.visible) return null

  const layer = document.createElement('div')
  layer.className = 'production-orchestra-artwork__figure'
  const img = document.createElement('img')
  img.alt = ''
  img.decoding = 'async'
  const style = intrinsicArtworkStyle(art, filterId)
  const { group, worldPerPixel } = compositionSpace(frame.selected)
  const anchor = anchorPoint(group, String(art.illustration.anchor))
  Object.assign(img.style, {
    left: `${anchor.x}px`, top: `${anchor.y}px`,
    width: designLength(figure.width ?? 'auto', orientation),
    height: 'auto',
    transform: 'translate(-50%, -50%) scale(var(--figure-scale))',
    opacity: figure.opacity ?? .3,
    WebkitMaskImage: figure.mask ?? 'none',
    maskImage: figure.mask ?? 'none',
    ...Object.fromEntries(Object.entries(style).filter(([, value]) => value !== undefined)),
  })
  img.style.setProperty('--figure-scale', String(figure.scale ?? 1))
  img.style.setProperty('--composition-group-unit', `${Math.max(group.width, group.height)}px`)
  if (art.treatment.tint) {
    const instrument = navigation.level === 'instrument'
      ? instrumentCatalog.find(group => group.instrument === navigation.instrumentId) : undefined
    const section = navigation.level === 'orchestra' ? undefined : instrument?.sectionId ?? familySections(navigation.familyId)[0]
    const color = art.treatment.source === 'custom' ? String(art.treatment.color)
      : instrument?.color ?? (section && orchestraSceneConfig.sections[section].color) ?? '#91aebc'
    const svg = document.createElementNS(svgNamespace, 'svg')
    svg.setAttribute('width', '0')
    svg.setAttribute('height', '0')
    const filter = document.createElementNS(svgNamespace, 'filter')
    filter.id = filterId
    filter.setAttribute('color-interpolation-filters', 'sRGB')
    const matrix = document.createElementNS(svgNamespace, 'feColorMatrix')
    matrix.setAttribute('values', tintMatrix(color, Number(art.treatment.strength)))
    filter.append(matrix)
    svg.append(filter)
    layer.append(svg)
  }
  img.src = figure.src
  layer.append(img)
  return { layer, worldPerPixel }
}

export function bindIllustrations(host: HTMLElement) {
  const cache = new Map<string, ReturnType<typeof createIllustration>>()
  let active: ReturnType<typeof createIllustration> = null
  let previous: MapFrame | undefined
  let x = NaN, y = NaN, z = NaN
  const draw = (frame: MapFrame, camera: Readonly<Vector3>) => {
    if (frame === previous && x === camera.x && y === camera.y && z === camera.z) return
    if (frame !== previous) {
      const orientation = frame.viewport.width > frame.viewport.height ? 'landscape' : 'portrait'
      const key = `${orientation}:${navigationPath(frame.navigation)}`
      if (!cache.has(key)) {
        const entry = createIllustration(frame, orientation, `production-artwork-tint-${cache.size}`)
        if (entry) {
          entry.layer.hidden = true
          host.append(entry.layer)
        }
        cache.set(key, entry)
      }
      const next = cache.get(key) ?? null
      if (next !== active) {
        if (active) active.layer.hidden = true
        if (next) next.layer.hidden = false
        active = next
      }
    }
    previous = frame
    x = camera.x
    y = camera.y
    z = camera.z
    if (!active) return
    const { left, top, depth } = frame.selected
    const { scale, translation } = compositionCamera(frame.viewport, frame.renderFov, camera, depth)
    active.layer.style.transform = `translate(${left * scale + translation.x}px, ${-top * scale + translation.y}px) scale(${active.worldPerPixel * scale})`
  }
  return { draw, dispose: () => { host.replaceChildren(); cache.clear() } }
}
