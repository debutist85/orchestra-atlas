import type { Vector3 } from 'three'
import { intrinsicArtworkStyle, tintMatrix } from '../art-direction/render'
import { compositionCamera, compositionSpace, designLength } from '../art-direction/space'
import { anchorPoint } from '../art-direction/typography'
import { instrumentCatalog } from '../catalog'
import { orchestraSceneConfig } from '../config'
import { identityFigures } from '../identity-layout'
import { back, familyIds, familyInstruments, familySections, type NavigationState } from '../utils/navigation'
import { navigationPath } from '../utils/navigation-path'
import { mapComposition } from './compositions'
import type { MapFrame } from './framing'
import { createIllustrationCache, illustrationAssets, illustrationDevice, selectIllustration,
  type IllustrationAsset, type IllustrationRequest } from './illustration-assets'

const svgNamespace = 'http://www.w3.org/2000/svg'

type IllustrationGroup = Pick<MapFrame, 'navigation' | 'selected'>

type CameraPosition = Pick<Vector3, 'x' | 'y' | 'z'>
type Orientation = 'landscape' | 'portrait'

function figureFor(navigation: NavigationState, orientation: Orientation) {
  const figures = identityFigures(navigation)
  const figure = figures[orientation] ?? figures.landscape ?? figures.portrait
  return mapComposition(navigation, orientation).treatment.visible ? figure : undefined
}

function createIllustration(frame: IllustrationGroup, orientation: Orientation, filterId: string) {
  const { navigation } = frame
  const figure = figureFor(navigation, orientation)
  if (!figure) return null
  const art = mapComposition(navigation, orientation)
  const assets = illustrationAssets(figure.src)

  const layer = document.createElement('div')
  layer.className = 'production-orchestra-artwork__figure'
  const img = document.createElement('img')
  img.alt = ''
  const style = intrinsicArtworkStyle(art, filterId)
  const { group, worldPerPixel } = compositionSpace(frame.selected)
  const anchor = anchorPoint(group, String(art.illustration.anchor))
  const dimensions = assets.original.dimensions
  const designWidth = designLength(figure.width ?? (dimensions ? `${dimensions.width}px` : 'auto'), orientation)
  const widths = [...designWidth.matchAll(/([\d.]+)px/g)].map(match => Number(match[1]))
  const width = widths.length === 3 ? Math.max(widths[0], Math.min(widths[1], widths[2])) : widths[0] ?? Infinity
  Object.assign(img.style, {
    left: `${anchor.x}px`, top: `${anchor.y}px`,
    width: designWidth,
    aspectRatio: dimensions ? `${dimensions.width} / ${dimensions.height}` : '',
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
  return { layer, worldPerPixel, assets, designWidth: width * Math.abs(Number(art.illustration.scale)) * (figure.scale ?? 1),
    imageStyle: img.style.cssText, imageOpacity: Number(img.style.opacity || 1) }
}

type Illustration = NonNullable<ReturnType<typeof createIllustration>> & {
  group: IllustrationGroup
  opacity: number
  fromOpacity: number
  image?: HTMLImageElement
  previousImage?: HTMLImageElement
  animation?: Animation
  previousAnimation?: Animation
  asset?: IllustrationAsset
  waitedForImage?: boolean
}

export function bindIllustrations(host: HTMLElement) {
  const layers = new Map<string, Illustration>()
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const { constrained } = illustrationDevice()
  let previous: MapFrame | undefined
  let destination: string | undefined
  let orientation: Orientation | undefined
  let previousProgress = 1
  let camera = { x: NaN, y: NaN, z: NaN }
  let filterId = 0
  let pendingFrame: number | undefined
  let intent: NavigationState | undefined
  let preferred: IllustrationAsset | undefined
  let readyAtStart = false
  let navigationStarted = 0
  let firstPrepared: number | undefined
  const cache = createIllustrationCache(() => {
    if (pendingFrame === undefined) pendingFrame = requestAnimationFrame(() => {
      pendingFrame = undefined
      if (previous) {
        const entry = destination ? layers.get(destination) : undefined
        if (preferred?.variant === 'small' && cache.failed(preferred) && entry && orientation) {
          updatePlan(previous, orientation, entry)
        }
        draw(previous, camera, previousProgress, true)
      }
    })
  }, constrained)

  const remove = (entry: Illustration) => {
    entry.animation?.cancel()
    entry.previousAnimation?.cancel()
    entry.image?.remove()
    entry.previousImage?.remove()
    entry.layer.remove()
  }

  const layerFor = (frame: MapFrame, variant: Orientation) => {
    const source = createIllustration(frame, variant, `production-artwork-tint-${filterId++}`)
    if (!source) return
    const entry: Illustration = { ...source, group: { navigation: frame.navigation, selected: frame.selected },
      opacity: 0, fromOpacity: 0 }
    entry.layer.hidden = true
    host.append(entry.layer)
    return entry
  }

  function updatePlan(frame: MapFrame, variant: Orientation, entry: Illustration | undefined) {
    const requests: IllustrationRequest[] = []
    const retain = new Set<string>()
    const add = (asset: IllustrationAsset | undefined, priority: IllustrationRequest['priority']) => {
      if (asset) requests.push({ asset, priority })
    }
    const assetsFor = (navigation: NavigationState) => {
      const figure = figureFor(navigation, variant)
      return figure && illustrationAssets(figure.src)
    }
    preferred = undefined
    if (entry) {
      const [x, y, z] = frame.position
      const { scale } = compositionCamera(frame.viewport, frame.renderFov, { x, y, z }, frame.selected.depth)
      preferred = selectIllustration(entry.assets, entry.designWidth * entry.worldPerPixel * scale, illustrationDevice().density)
      if (preferred.variant === 'small' && cache.failed(preferred)) preferred = entry.assets.original
      retain.add(entry.assets.original.url)
      if (entry.assets.small) retain.add(entry.assets.small.url)
      // Queue the cheap fallback before a cold original so it starts first
      // on constrained connections. The decoded original can then replace it.
      if (entry.assets.small && preferred.variant !== 'small' && !cache.ready(preferred) && !cache.failed(entry.assets.small)) {
        add(entry.assets.small, 'current')
      }
      add(preferred, 'current')
    }
    const parent = assetsFor(back(frame.navigation))
    if (parent) {
      retain.add(parent.original.url)
      if (parent.small) retain.add(parent.small.url)
      add(parent.small ?? parent.original, 'background')
    }
    if (intent) {
      const target = assetsFor(intent)
      if (target) add(target.small ?? target.original, 'intent')
    }
    if (!constrained) {
      const nav = frame.navigation
      const children: NavigationState[] = nav.level === 'orchestra'
        ? familyIds.map(familyId => ({ level: 'family', familyId }))
        : nav.level === 'family' ? familyInstruments(orchestraSceneConfig, nav.familyId).map(({ instrument }) =>
          ({ level: 'instrument', familyId: nav.familyId, instrumentId: instrument })) : []
      for (const child of children) {
        const assets = assetsFor(child)
        if (assets) add(assets.small ?? assets.original, 'background')
      }
    }
    cache.plan(requests, retain)
  }

  const showReadyImage = (entry: Illustration) => {
    if (!preferred) return
    const fallback = preferred.variant === 'original' ? entry.assets.small : entry.assets.original
    const asset = cache.ready(preferred) ? preferred : fallback
    if (!asset || entry.asset?.url === asset.url) return
    const image = cache.ready(asset)
    if (!image || image.isConnected) {
      entry.waitedForImage = true
      return
    }
    // An original already on screen need not be downgraded during a resize.
    if (entry.asset?.variant === 'original' && asset.variant === 'small') return
    entry.animation?.cancel()
    entry.previousAnimation?.cancel()
    entry.previousImage?.remove()
    entry.previousImage = entry.image
    entry.image = image
    entry.asset = asset
    image.alt = ''
    image.style.cssText = entry.imageStyle
    entry.layer.append(image)
    firstPrepared ??= performance.now() - navigationStarted

    const old = entry.previousImage
    if (motion.matches || (!old && readyAtStart && !entry.waitedForImage)) {
      old?.remove()
      entry.previousImage = undefined
      return
    }
    // Both variants use the same layout, mask and treatment. Add their
    // fading premultiplied colours so transparency does not dip mid-upgrade.
    const options = { duration: 180, easing: 'ease-out' }
    if (old) {
      entry.layer.style.isolation = 'isolate'
      image.style.mixBlendMode = 'plus-lighter'
      entry.previousAnimation = old.animate([{ opacity: entry.imageOpacity }, { opacity: 0 }], { ...options, fill: 'forwards' })
    }
    entry.animation = image.animate([{ opacity: 0 }, { opacity: entry.imageOpacity }], options)
    entry.animation.onfinish = () => {
      old?.remove()
      entry.previousAnimation?.cancel()
      if (entry.previousImage === old) entry.previousImage = undefined
      image.style.mixBlendMode = ''
      entry.layer.style.isolation = ''
      cache.evict()
    }
  }

  const draw = (frame: MapFrame, position: Readonly<CameraPosition>, progress: number, imageChanged = false) => {
    const frameChanged = frame !== previous
    const cameraMoved = camera.x !== position.x || camera.y !== position.y || camera.z !== position.z
    if (!frameChanged && !cameraMoved && progress === previousProgress && !imageChanged) return
    if (frameChanged) {
      const variant = frame.viewport.width > frame.viewport.height ? 'landscape' : 'portrait'
      const path = navigationPath(frame.navigation)
      const navigated = path !== destination
      if (orientation !== variant) {
        for (const [key, state] of layers) {
          remove(state)
          const next = layerFor({ ...frame, ...state.group }, variant)
          if (next) layers.set(key, { ...next, opacity: state.opacity, fromOpacity: state.fromOpacity })
          else layers.delete(key)
        }
        orientation = variant
      }
      if (!layers.has(path)) {
        const entry = layerFor(frame, variant)
        if (entry) layers.set(path, entry)
      }
      if (navigated || progress < previousProgress) {
        for (const state of layers.values()) state.fromOpacity = state.opacity
      }
      const entry = layers.get(path)
      if (entry) entry.group = { navigation: frame.navigation, selected: frame.selected }
      if (navigated) {
        intent = undefined
        navigationStarted = performance.now()
        firstPrepared = undefined
        readyAtStart = Boolean(entry && (cache.ready(entry.assets.original) || cache.ready(entry.assets.small)))
      }
      destination = path
      updatePlan(frame, variant, entry)
    }
    previous = frame
    previousProgress = progress
    if (cameraMoved) camera = { x: position.x, y: position.y, z: position.z }
    if (progress === 1) {
      for (const [path, state] of layers) {
        if (path === destination) continue
        remove(state)
        layers.delete(path)
      }
      if (frameChanged || imageChanged || cameraMoved) cache.evict()
    }
    for (const [path, state] of layers) {
      const target = path === destination ? 1 : 0
      const opacity = state.fromOpacity + (target - state.fromOpacity) * progress
      const { layer, worldPerPixel } = state
      if (target === 1) showReadyImage(state)
      const wasHidden = layer.hidden
      const hidden = opacity === 0 || !state.image
      if (hidden !== wasHidden) layer.hidden = hidden
      if (!hidden) {
        if (wasHidden || opacity !== state.opacity) layer.style.opacity = String(opacity)
        if (wasHidden || frameChanged || cameraMoved) {
          const { left, top, depth } = state.group.selected
          const { scale, translation } = compositionCamera(frame.viewport, frame.renderFov, camera, depth)
          layer.style.transform = `translate(${left * scale + translation.x}px, ${-top * scale + translation.y}px) scale(${worldPerPixel * scale})`
        }
      }
      state.opacity = opacity
      if (target === 0 && opacity === 0) {
        remove(state)
        layers.delete(path)
        cache.evict()
      }
    }
  }

  return {
    draw,
    intent(navigation: NavigationState | undefined) {
      if ((intent && navigationPath(intent)) === (navigation && navigationPath(navigation))) return
      intent = navigation
      if (previous && orientation) updatePlan(previous, orientation, destination ? layers.get(destination) : undefined)
    },
    snapshot() {
      const entry = destination ? layers.get(destination) : undefined
      return { destination, preferred, displayed: entry?.asset, readyAtStart, firstPrepared, ...cache.snapshot() }
    },
    dispose() {
      if (pendingFrame !== undefined) cancelAnimationFrame(pendingFrame)
      for (const layer of layers.values()) remove(layer)
      cache.dispose()
      layers.clear()
    },
  }
}
