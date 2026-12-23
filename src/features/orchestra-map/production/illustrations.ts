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

type IllustrationGroup = Pick<MapFrame, 'navigation' | 'selected'>

function createIllustration(frame: IllustrationGroup, orientation: 'landscape' | 'portrait', filterId: string) {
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
  type Illustration = ReturnType<typeof createIllustration>
  const cache = new Map<string, Illustration>()
  const layers = new Map<string, {
    group: IllustrationGroup
    illustration: Illustration
    fromOpacity: number
    opacity: number
  }>()
  let previous: MapFrame | undefined
  let destination: string | undefined
  let orientation: 'landscape' | 'portrait' | undefined
  let previousProgress = 1
  let x = NaN, y = NaN, z = NaN

  const getIllustration = (group: IllustrationGroup, path: string, variant: 'landscape' | 'portrait') => {
    const key = `${variant}:${path}`
    if (!cache.has(key)) {
      const entry = createIllustration(group, variant, `production-artwork-tint-${cache.size}`)
      if (entry) {
        entry.layer.hidden = true
        host.append(entry.layer)
      }
      cache.set(key, entry)
    }
    return cache.get(key) ?? null
  }

  const draw = (frame: MapFrame, camera: Readonly<Vector3>, progress: number) => {
    const frameChanged = frame !== previous
    const cameraMoved = x !== camera.x || y !== camera.y || z !== camera.z
    if (!frameChanged && !cameraMoved && progress === previousProgress) return
    if (frameChanged) {
      const variant = frame.viewport.width > frame.viewport.height ? 'landscape' : 'portrait'
      const path = navigationPath(frame.navigation)
      if (!layers.has(path)) {
        const group = { navigation: frame.navigation, selected: frame.selected }
        layers.set(path, { group, illustration: getIllustration(group, path, variant), fromOpacity: 0, opacity: 0 })
      }
      if (orientation !== variant) {
        for (const [key, state] of layers) {
          if (state.illustration) state.illustration.layer.hidden = true
          state.illustration = getIllustration(state.group, key, variant)
        }
        orientation = variant
      }
      if (path !== destination || progress < previousProgress) {
        // A new zoom, including a refit on resize, starts at the displayed blend.
        for (const state of layers.values()) state.fromOpacity = state.opacity
      }
      destination = path
    }
    previous = frame
    previousProgress = progress
    x = camera.x
    y = camera.y
    z = camera.z
    for (const [path, state] of layers) {
      const target = path === destination ? 1 : 0
      const opacity = state.fromOpacity + (target - state.fromOpacity) * progress
      const { illustration } = state
      if (illustration) {
        const { layer, worldPerPixel } = illustration
        const wasHidden = layer.hidden
        const hidden = opacity === 0
        if (hidden !== wasHidden) layer.hidden = hidden
        if (!hidden) {
          if (wasHidden || opacity !== state.opacity) layer.style.opacity = String(opacity)
          if (wasHidden || frameChanged || cameraMoved) {
            const { left, top, depth } = state.group.selected
            const { scale, translation } = compositionCamera(frame.viewport, frame.renderFov, camera, depth)
            layer.style.transform = `translate(${left * scale + translation.x}px, ${-top * scale + translation.y}px) scale(${worldPerPixel * scale})`
          }
        }
      }
      state.opacity = opacity
      if (target === 0 && opacity === 0) layers.delete(path)
    }
  }
  return { draw, dispose: () => { host.replaceChildren(); cache.clear(); layers.clear() } }
}
