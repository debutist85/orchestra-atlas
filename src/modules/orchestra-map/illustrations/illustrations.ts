import type { MapCadenceObserver } from '../diagnostics/navigation-performance'
import type { Vector3 } from 'three'
import { usesPublishedIllustrations } from '../../../shared/utilities/media-url'
import { intrinsicArtworkStyle, tintMatrix } from '../art-direction/render'
import { compositionCamera, compositionSpace, designLength } from '../art-direction/space'
import { anchorPoint } from '../art-direction/typography'
import { orchestraSceneConfig } from '../config'
import { back, familyIds, familyInstruments, type NavigationState } from '../navigation/navigation'
import { navigationPath } from '../navigation/navigation-path'
import { artworkTintKey, mapArtwork } from './illustration-treatment'
import { generatedTintedArtwork, loadTintedIllustrations, packagedTintedArtwork, tintedIllustrationAssets, type TintedIllustrations } from './illustration-tinted-assets'
import type { MapFrame } from '../composition/framing'
import { createIllustrationCache, illustrationAssets, illustrationDevice, selectIllustration,
  type IllustrationAsset, type IllustrationPreparationEvent, type IllustrationRequest } from './illustration-assets'

const svgNamespace = 'http://www.w3.org/2000/svg'

type IllustrationGroup = Pick<MapFrame, 'navigation' | 'selected'>

type CameraPosition = Pick<Vector3, 'x' | 'y' | 'z'>
type Orientation = 'landscape' | 'portrait'

function createIllustration(frame: IllustrationGroup, orientation: Orientation, filterId: string,
  { figure, art, tint }: NonNullable<ReturnType<typeof mapArtwork>>, derived?: ReturnType<typeof tintedIllustrationAssets>, remote = false) {
  const neutral = illustrationAssets(figure.src)
  const assets = derived ?? neutral
  const layer = document.createElement('div')
  layer.className = 'production-orchestra-artwork__figure'
  const img = document.createElement('img')
  img.alt = ''
  const style = intrinsicArtworkStyle(art, derived ? undefined : filterId)
  const { group, worldPerPixel } = compositionSpace(frame.selected)
  const anchor = anchorPoint(group, String(art.illustration.anchor))
  const dimensions = neutral.original.dimensions
  const designWidth = designLength(figure.width ?? (dimensions ? `${dimensions.width}px` : 'auto'), orientation)
  const widths = [...designWidth.matchAll(/([\d.]+)px/g)].map(match => Number(match[1]))
  const width = widths.length === 3 ? Math.max(widths[0], Math.min(widths[1], widths[2])) : widths[0] ?? Infinity
  Object.assign(img.style, {
    left: '0px', top: '0px',
    width: designWidth,
    aspectRatio: dimensions ? `${dimensions.width} / ${dimensions.height}` : '',
    height: 'auto',
    transform: 'translate(-50%, -50%) scale(var(--figure-scale))',
    opacity: figure.opacity ?? .3,
    WebkitMaskImage: style.maskImage ?? figure.mask ?? 'none',
    maskImage: style.maskImage ?? figure.mask ?? 'none',
    ...Object.fromEntries(Object.entries(style).filter(([, value]) => value !== undefined)),
  })
  // Compose the camera and authored image transform on the masked image
  // itself. Preserve the authored pivot explicitly around the local transform.
  img.style.setProperty('--artwork-opacity', img.style.opacity || '1')
  img.style.opacity = 'calc(var(--artwork-opacity) * var(--artwork-visibility, 0))'
  const [originX, originY] = img.style.transformOrigin.split(' ')
  const transform = img.style.transform
  img.style.transformOrigin = '0 0'
  img.style.transform = `var(--artwork-camera, translate(0px, 0px)) translate(${anchor.x}px, ${anchor.y}px) translate(${originX}, ${originY}) ${transform} translate(calc(-1 * ${originX}), calc(-1 * ${originY}))`
  img.style.setProperty('--figure-scale', String(figure.scale ?? 1))
  img.style.setProperty('--composition-group-unit', `${Math.max(group.width, group.height)}px`)
  if (tint && !derived) {
    const svg = document.createElementNS(svgNamespace, 'svg')
    svg.setAttribute('width', '0')
    svg.setAttribute('height', '0')
    const filter = document.createElementNS(svgNamespace, 'filter')
    filter.id = filterId
    filter.setAttribute('color-interpolation-filters', 'sRGB')
    const matrix = document.createElementNS(svgNamespace, 'feColorMatrix')
    matrix.setAttribute('values', tintMatrix(tint.color, tint.strength))
    filter.append(matrix)
    svg.append(filter)
    layer.append(svg)
  }
  return { layer, worldPerPixel, assets, remote, designWidth: width * Math.abs(Number(art.illustration.scale)) * (figure.scale ?? 1),
    imageStyle: img.style.cssText }
}

type Illustration = ReturnType<typeof createIllustration> & {
  group: IllustrationGroup
  opacity: number
  fromOpacity: number
  image?: HTMLImageElement
  revealStarted?: number
  asset?: IllustrationAsset
  experiment?: IllustrationExperiment
  motionSource?: { image: HTMLImageElement; asset: IllustrationAsset; localName?: string }
  waitedForImage?: boolean
}

export type IllustrationExperiment = {
  path: string
  name: string
  image: HTMLImageElement
  preparedAtMs: number
}

export type ArtworkMode = 'r2-tinted' | 'baseline' | 'separated' | 'viewport-clip' | 'viewport-contain' | 'reduced-overlap' | 'sequential-fade' | 'transition-resolution' | 'pre-tinted'

export type IllustrationIsolation = {
  artworkMode: ArtworkMode
  tint: boolean; crossfade: boolean; camera: boolean; upgrades: boolean; background: boolean
}

export function bindIllustrations(host: HTMLElement) {
  let experiment: IllustrationExperiment | undefined
  let isolation: IllustrationIsolation | undefined
  let observeCadence: MapCadenceObserver | undefined
  let observe: ((event: IllustrationPreparationEvent) => void) | undefined
  let refreshIsolation = false
  let tinted: TintedIllustrations | undefined = packagedTintedArtwork ?? undefined
  let loadingTinted = false
  let refreshTreatment = false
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
  let disposed = false
  const queueDraw = () => {
    if (disposed || pendingFrame !== undefined) return
    pendingFrame = requestAnimationFrame(() => {
      pendingFrame = undefined
      if (!previous) return
      const entry = destination ? layers.get(destination) : undefined
      if (preferred?.variant === 'small' && cache.failed(preferred) && entry && orientation) {
        updatePlan(previous, orientation, entry)
      }
      if (entry?.remote && cache.failed(entry.assets.original)) refreshTreatment = true
      draw(previous, camera, previousProgress, true)
    })
  }
  const cache = createIllustrationCache(queueDraw, constrained)

  const remove = (entry: Illustration) => entry.layer.remove()

  const usesRemote = () => usesPublishedIllustrations && (import.meta.env.DEV
    ? !isolation || (isolation.artworkMode === 'r2-tinted' && isolation.tint)
    : !packagedTintedArtwork)
  const usesLocal = () => import.meta.env.DEV
    ? isolation?.artworkMode === 'pre-tinted' && isolation.tint
    : Boolean(packagedTintedArtwork)
  const derivedFor = (navigation: NavigationState, artwork: NonNullable<ReturnType<typeof mapArtwork>>) => {
    if (!artwork.tint || experiment?.path === navigationPath(navigation)) return
    const key = artworkTintKey(artwork.figure.src, artwork.tint)
    if (usesRemote()) {
      const match = generatedTintedArtwork[key]
      const assets = match && tintedIllustrationAssets(match, true)
      return assets && !cache.failed(assets.original) ? assets : undefined
    }
    const match = usesLocal() && tinted?.[key]
    return match ? tintedIllustrationAssets(match) : undefined
  }

  const layerFor = (frame: MapFrame, variant: Orientation) => {
    const artwork = mapArtwork(frame.navigation, variant)
    if (!artwork) return
    const derived = derivedFor(frame.navigation, artwork)
    const source = createIllustration(frame, variant, `production-artwork-tint-${filterId++}`, artwork, derived, Boolean(derived && usesRemote()))
    const entry: Illustration = { ...source, group: { navigation: frame.navigation, selected: frame.selected },
      opacity: 0, fromOpacity: 0 }
    if (import.meta.env.DEV && experiment?.path === navigationPath(frame.navigation)) entry.experiment = experiment
    if (import.meta.env.DEV) {
      entry.layer.dataset.artworkPath = navigationPath(frame.navigation)
      entry.layer.dataset.artworkTintSource = derived ? 'baked' : artwork.tint ? 'svg' : 'neutral'
    }
    entry.layer.hidden = true
    host.append(entry.layer)
    return entry
  }

  function updatePlan(frame: MapFrame, variant: Orientation, entry: Illustration | undefined) {
    const requests: IllustrationRequest[] = []
    const retain = new Set<string>()
    const add = (asset: IllustrationAsset | undefined, priority: IllustrationRequest['priority']) => {
      if (asset && !(import.meta.env.DEV && isolation?.background === false && priority !== 'current')) requests.push({ asset, priority })
    }
    const assetsFor = (navigation: NavigationState) => {
      const artwork = mapArtwork(navigation, variant)
      return artwork && (derivedFor(navigation, artwork) ?? illustrationAssets(artwork.figure.src))
    }
    preferred = undefined
    if (entry && !(import.meta.env.DEV && entry.experiment && isolation?.artworkMode !== 'transition-resolution')) {
      const [x, y, z] = frame.position
      const { scale } = compositionCamera(frame.viewport, frame.renderFov, { x, y, z }, frame.selected.depth)
      preferred = selectIllustration(entry.assets, entry.designWidth * entry.worldPerPixel * scale, illustrationDevice().density)
      if (import.meta.env.DEV && isolation?.artworkMode === 'transition-resolution') preferred = entry.assets.original
      if (preferred.variant === 'small' && cache.failed(preferred)) preferred = entry.assets.original
      retain.add(entry.assets.original.url)
      if (entry.assets.small) retain.add(entry.assets.small.url)
      // Queue the cheap fallback before a cold original so it starts first
      // on constrained connections. The decoded original can then replace it.
      if (!entry.remote && entry.assets.small && preferred.variant !== 'small' && !cache.ready(preferred) && !cache.failed(entry.assets.small)) {
        add(entry.assets.small, 'current')
      }
      add(preferred, 'current')
      if (import.meta.env.DEV && isolation?.artworkMode === 'transition-resolution') add(entry.assets.small, 'background')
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

  function mountImage(entry: Illustration, image: HTMLImageElement, asset?: IllustrationAsset,
    motionSwap = false, localName?: string) {
    if (image === entry.image || image.isConnected) return false
    const old = entry.image
    const previousAsset = entry.asset
    entry.image = image
    entry.asset = asset
    image.alt = ''
    image.style.cssText = entry.imageStyle
    if (import.meta.env.DEV) {
      if (localName) {
        image.style.objectFit = 'contain'
        entry.layer.dataset.artworkExperiment = localName
      } else delete entry.layer.dataset.artworkExperiment
    }
    if (old) {
      if (import.meta.env.DEV && isolation?.camera === false) {
        image.style.setProperty('--artwork-camera', old.style.getPropertyValue('--artwork-camera'))
      }
      old.replaceWith(image)
      cache.evict()
    } else entry.layer.append(image)
    if (import.meta.env.DEV && asset) observe?.({
      kind: motionSwap ? 'transition-resolution' : old ? 'variant-upgrade' : 'mounted', timeMs: performance.now(), asset, previousAsset,
      group: navigationPath(entry.group.navigation),
    })
    firstPrepared ??= performance.now() - navigationStarted
    if (!old && !localName && !motion.matches && (!readyAtStart || entry.waitedForImage)) entry.revealStarted = performance.now()
    return true
  }

  const showReadyImage = (entry: Illustration, settled: boolean) => {
    const resolution = import.meta.env.DEV && isolation?.artworkMode === 'transition-resolution'
    if (import.meta.env.DEV && entry.experiment && !resolution) {
      return !entry.image && mountImage(entry, entry.experiment.image, undefined, false, entry.experiment.name)
    }
    if (!preferred) return false
    const fallback = preferred.variant === 'original' ? entry.assets.small : entry.assets.original
    const asset = cache.ready(preferred) ? preferred : fallback
    if (!asset || entry.asset?.url === asset.url) return false
    // Keep the decoded fallback stable while it moves. Replace it in one
    // DOM operation at rest, with no overlapping masked variant surfaces.
    if (entry.image && (!settled || (asset.variant === 'small' && (!entry.remote || asset !== preferred))
      || (import.meta.env.DEV && isolation?.upgrades === false))) return false
    const image = cache.ready(asset)
    if (!image || image.isConnected) {
      entry.waitedForImage = true
      return false
    }
    return mountImage(entry, image, asset, resolution && Boolean(entry.motionSource))
  }

  function prepareMotionSource(entry: Illustration) {
    const probe = entry.experiment
    const original = entry.assets.original.dimensions
    if (probe && original) {
      const { naturalWidth, naturalHeight } = probe.image
      if (naturalWidth < original.width && naturalHeight < original.height
        && Math.abs(naturalWidth - naturalHeight * original.width / original.height) <= 1) {
        return { image: probe.image, asset: { url: probe.image.src, variant: 'small' as const }, localName: probe.name }
      }
    }
    const asset = entry.assets.small
    const image = cache.ready(asset)
    return asset && image ? { image, asset } : undefined
  }

  const draw = (frame: MapFrame, position: Readonly<CameraPosition>, progress: number, imageChanged = false) => {
    const frameChanged = frame !== previous
    const cameraMoved = camera.x !== position.x || camera.y !== position.y || camera.z !== position.z
    if (!frameChanged && !cameraMoved && progress === previousProgress && !imageChanged) return
    const resolution = import.meta.env.DEV && isolation?.artworkMode === 'transition-resolution'
    const sequential = import.meta.env.DEV && isolation?.artworkMode === 'sequential-fade'
    let retargeted = false
    if (frameChanged) {
      const variant = frame.viewport.width > frame.viewport.height ? 'landscape' : 'portrait'
      const path = navigationPath(frame.navigation)
      const navigated = path !== destination
      retargeted = navigated || orientation !== variant
      if (navigated) {
        // An interrupted crossfade keeps only its most visible departure.
        let outgoing: Illustration | undefined
        for (const [key, state] of layers) {
          if (key !== path && state.image && (!outgoing || state.opacity > outgoing.opacity)) outgoing = state
        }
        for (const [key, state] of layers) {
          if (key === path || state === outgoing) continue
          remove(state)
          layers.delete(key)
        }
      }
      if (orientation !== variant) {
        const entry = layers.get(path)
        if (entry) {
          remove(entry)
          layers.delete(path)
          const next = layerFor(frame, variant)
          if (next) layers.set(path, { ...next, opacity: entry.opacity, fromOpacity: entry.fromOpacity })
        }
        orientation = variant
      }
      if (!layers.has(path)) {
        const entry = layerFor(frame, variant)
        if (entry) layers.set(path, entry)
      }
      if (navigated || progress < previousProgress) {
        for (const state of layers.values()) state.fromOpacity = sequential && state.layer.hidden ? 0 : state.opacity
      }
      const entry = layers.get(path)
      if (entry) entry.group = { navigation: frame.navigation, selected: frame.selected }
      if (navigated) {
        intent = undefined
        navigationStarted = performance.now()
        firstPrepared = undefined
        readyAtStart = Boolean(entry && ((import.meta.env.DEV && entry.experiment) || cache.ready(entry.assets.original) || cache.ready(entry.assets.small)))
      }
      destination = path
      if (import.meta.env.DEV && resolution && retargeted) {
        for (const state of layers.values()) state.motionSource = prepareMotionSource(state)
      }
      updatePlan(frame, variant, entry)
    }
    if (import.meta.env.DEV && resolution && !retargeted && previousProgress === 1 && progress < 1) {
      for (const state of layers.values()) state.motionSource = prepareMotionSource(state)
    }
    if (refreshTreatment && progress === 1 && orientation && destination) {
      refreshTreatment = false
      const current = layers.get(destination)
      if (current) {
        remove(current)
        const next = layerFor(frame, orientation)
        if (next) layers.set(destination, { ...next, opacity: current.opacity, fromOpacity: 1 })
        else layers.delete(destination)
        updatePlan(frame, orientation, next)
      }
    }
    const shortened = import.meta.env.DEV && isolation?.artworkMode === 'reduced-overlap'
    const separated = import.meta.env.DEV && isolation?.artworkMode === 'separated'
    const snapOpacity = import.meta.env.DEV && isolation?.crossfade === false
    const resetProjection = import.meta.env.DEV && refreshIsolation
    refreshIsolation = false
    const settled = progress === 1 && previousProgress !== 1
    previous = frame
    previousProgress = progress
    if (cameraMoved) camera = { x: position.x, y: position.y, z: position.z }
    // Detach the departure before revealing the new surface, including when
    // a slow frame skips directly past the handoff.
    if (progress === 1 || (sequential && (progress >= .5 || snapOpacity))) {
      for (const [path, state] of layers) {
        if (path === destination) continue
        remove(state)
        layers.delete(path)
        cache.evict()
      }
    }
    for (const [path, state] of layers) {
      const target = path === destination ? 1 : 0
      // Stagger the fades on the same eased camera progress. The normal
      // removal path detaches an outgoing layer once it reaches zero.
      const fadeProgress = sequential
        ? target === 0 ? Math.min(1, progress * 2)
          : state.fromOpacity > 0 ? progress : Math.max(0, progress * 2 - 1)
        : shortened
        ? target === 1 ? Math.max(0, (progress - .22) / .78) : Math.min(1, progress / .78)
        : progress
      const opacity = snapOpacity ? target : state.fromOpacity + (target - state.fromOpacity) * fadeProgress
      const { layer, worldPerPixel } = state
      const source = import.meta.env.DEV && resolution && progress < 1 && state.motionSource
      const replaced = (source && mountImage(state, source.image, source.asset, true, source.localName))
        || (target === 1 && (!state.image || frameChanged || imageChanged || settled) && showReadyImage(state, progress === 1))
      if (import.meta.env.DEV && progress === 1 && state.asset?.variant === 'original') state.motionSource = undefined
      const wasHidden = layer.hidden
      const hidden = opacity === 0 || !state.image
      if (hidden !== wasHidden) layer.hidden = hidden
      if (!hidden && state.image) {
        const animatedStyle = separated ? layer.style : state.image.style
        const started = state.revealStarted
        const elapsed = started !== undefined && !motion.matches ? Math.min(1, (performance.now() - started) / 180) : 1
        if (started !== undefined && elapsed === 1) state.revealStarted = undefined
        if (elapsed < 1) queueDraw()
        if (replaced || wasHidden || started !== undefined || opacity !== state.opacity || resetProjection) {
          animatedStyle.setProperty('--artwork-visibility', String(opacity * (1 - (1 - elapsed) ** 2)))
        }
        if (import.meta.env.DEV && isolation?.camera === false
          ? !animatedStyle.getPropertyValue('--artwork-camera')
          : replaced || wasHidden || frameChanged || cameraMoved || resetProjection) {
          const { left, top, depth } = state.group.selected
          const { scale, translation } = compositionCamera(frame.viewport, frame.renderFov, camera, depth)
          animatedStyle.setProperty('--artwork-camera',
            `translate(${left * scale + translation.x}px, ${-top * scale + translation.y}px) scale(${worldPerPixel * scale})`)
          if (import.meta.env.DEV) observeCadence?.('illustrationTransforms')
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
    setExperiment(next?: IllustrationExperiment) {
      if (import.meta.env.DEV) experiment = next
    },
    setIsolation(settings: IllustrationIsolation) {
      if (!import.meta.env.DEV) return
      if (settings.artworkMode === 'sequential-fade' && isolation?.artworkMode !== 'sequential-fade') {
        const incoming = destination ? layers.get(destination) : undefined
        const outgoing = [...layers.values()].find(state => state !== incoming && !state.layer.hidden)
        const suppressed = previousProgress < .5 && outgoing ? incoming : outgoing
        if (suppressed) {
          suppressed.layer.hidden = true
          suppressed.opacity = suppressed.fromOpacity = 0
        }
      }
      const previouslyRemote = usesRemote()
      const previouslyLocal = usesLocal()
      isolation = settings
      host.dataset.auditArtworkMode = settings.artworkMode
      refreshIsolation = true
      if (previouslyRemote !== usesRemote() || (previouslyLocal !== usesLocal() && tinted)) refreshTreatment = true
      if (usesLocal() && !tinted && !loadingTinted) {
        loadingTinted = true
        host.dataset.auditTintManifest = 'loading'
        void loadTintedIllustrations().then(entries => {
          if (disposed) return
          tinted = entries
          host.dataset.auditTintManifest = 'ready'
          if (usesLocal()) {
            refreshTreatment = true
            queueDraw()
          }
        }).catch(error => {
          if (disposed) return
          host.dataset.auditTintManifest = 'unavailable'
          console.warn(error)
        }).finally(() => { loadingTinted = false })
      }
      if (previous && orientation) updatePlan(previous, orientation, destination ? layers.get(destination) : undefined)
      queueDraw()
    },
    setCadenceObserver(listener?: MapCadenceObserver) {
      if (import.meta.env.DEV) observeCadence = listener
    },
    setObserver(listener?: (event: IllustrationPreparationEvent) => void) {
      if (!import.meta.env.DEV) return
      observe = listener
      cache.setObserver(listener)
    },
    readiness(navigation: NavigationState) {
      if (!import.meta.env.DEV) return null
      const path = navigationPath(navigation)
      const mounted = layers.get(path)
      const artwork = mapArtwork(navigation, orientation ?? (innerWidth > innerHeight ? 'landscape' : 'portrait'))
      const assets = mounted?.assets ?? (artwork ? derivedFor(navigation, artwork) ?? illustrationAssets(artwork.figure.src) : undefined)
      const probe = mounted ? mounted.experiment : experiment?.path === path ? experiment : undefined
      return assets ? {
        mounted: Boolean(mounted?.image), mountedVariant: mounted?.asset ?? null,
        experiment: probe ? { name: probe.name, width: probe.image.naturalWidth, height: probe.image.naturalHeight,
          preparedAtMs: probe.preparedAtMs, decoded: true } : null,
        variants: [assets.small, assets.original].flatMap(asset => asset ? [cache.inspect(asset)] : []),
      } : null
    },
    snapshot() {
      const entry = destination ? layers.get(destination) : undefined
      return { destination, preferred, displayed: entry?.asset, readyAtStart, firstPrepared, ...cache.snapshot() }
    },
    dispose() {
      disposed = true
      if (pendingFrame !== undefined) cancelAnimationFrame(pendingFrame)
      for (const layer of layers.values()) remove(layer)
      cache.dispose()
      layers.clear()
    },
  }
}
