import type { CSSProperties } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import type { Vector3 } from 'three'
import { navigateTo } from './navigation/navigation-store'
import type { EnsembleController } from './ensemble/ensemble'
import type { MapExploration, MapMountOptions } from './contracts'
import { InstrumentCaption, type InstrumentCaptionView } from '../../components/instrument-caption/InstrumentCaption'
import { anchorPoint } from './art-direction/typography'
import { contentSizes, contentStyle, fitContentTitle } from './composition/content-sizing'
import { familyCaptionColors, instrumentCatalog } from './catalog'
import { orchestraSceneConfig } from './config'
import { back, familyName, familySections, sameNavigation } from './navigation/navigation'
import { navigationPath } from './navigation/navigation-path'
import { mapComposition } from './composition/compositions'
import type { MapFrame } from './composition/framing'
import { contentProjection } from './composition/protected-framing'
import './composition-content.css'

type Selection = Exclude<MapFrame['navigation'], { level: 'orchestra' }>

function captionView(selection: Selection, frame: MapFrame, ensemble: EnsembleController, exploration?: MapExploration): InstrumentCaptionView {
  const landscape = frame.viewport.width > frame.viewport.height
  const family = familyName(orchestraSceneConfig, selection.familyId)
  const instrument = selection.level === 'instrument' ? instrumentCatalog.find(item => item.instrument === selection.instrumentId) : undefined
  const title = instrument?.name ?? family
  const multilineTitle = instrument?.instrument === 'pitchedPercussion' || instrument?.instrument === 'unpitchedPercussion'
  const displayTitle = multilineTitle ? title.replace(' ', '\n') : title
  const parent = instrument ? family : 'Orchestra'
  const color = instrument?.color ?? orchestraSceneConfig.sections[familySections(selection.familyId)[0]].color
  const { width, height } = frame.virtual
  const sizes = contentSizes(width, height, landscape, frame.contentArea.width, frame.contentArea.height)
  const touchTarget = Math.max(contentStyle.minimumTouchTarget, sizes.diameter)
  const titleLimit = Math.max(1, frame.safe.width)
  const titleSize = selection.level === 'family'
    ? Math.max(contentStyle.minimumTitle, sizes.title * contentStyle.familyTitleScale) : sizes.title

  const style = {
    '--content-breadcrumb': `${sizes.breadcrumb}px`, '--content-diameter': `${sizes.diameter}px`,
    '--content-target': `${touchTarget}px`, '--content-icon': `${sizes.icon}px`,
    '--content-spacing': `${sizes.spacing}px`, '--content-color': color,
    '--content-action-row-gap': `${sizes.actionRowGap}px`,
    '--content-title-leading': contentStyle.titleLineHeight,
    '--content-title-tracking': `${contentStyle.titleLetterSpacingEm}em`,
    '--content-parent-leading': contentStyle.breadcrumbLineHeight,
    '--description-book-color': instrument?.color ?? familyCaptionColors.get(selection.familyId) ?? color,
    '--content-parent-tracking': `${contentStyle.breadcrumbLetterSpacingEm}em`,
  } as CSSProperties
  const membership = () => selection.level === 'family' ? ensemble.getFamilyMembership(selection.familyId)
    : ensemble.isInstrumentSelected(selection.instrumentId) ? 'full' : 'none'
  return { level: selection.level, title, displayTitle, parent, multilineTitle, style, titleSize, titleLimit,
    fitTitle: fitContentTitle,
    back: () => navigateTo(back(selection)),
    pin: { disabled: !ensemble.canPin(selection), subscribe: ensemble.subscribe, membership, toggle: () => ensemble.toggle(selection) },
    explore: selection.level === 'instrument' && exploration?.available(selection) ? () => exploration.request(selection) : undefined,
  }
}

export function bindCompositionContent(host: HTMLDivElement, onSizeChange: () => void, ensemble: EnsembleController, exploration?: MapExploration, present?: MapMountOptions['onCaption']) {
  const root = present ? undefined : createRoot(host)
  const departing = new Map<string, {
    element: HTMLDivElement; opacity: number; from: number; tracking: number; fromTracking: number
  }>()
  let previous: MapFrame | undefined
  let rendered: MapFrame | undefined
  let measured: MapFrame['captionSize']
  let destination: string | undefined
  let opacity = 0
  let fromOpacity = 0
  let tracking = 1
  let fromTracking = 1
  let previousProgress = 1
  let cameraX = NaN, cameraY = NaN, cameraZ = NaN
  let force = false
  let projectedFrame: MapFrame | undefined
  let projectedAtDestination = false

  const prepare = (frame: MapFrame, synchronous = false) => {
    const { navigation, viewport } = frame
    const path = navigationPath(navigation)
    if (path !== destination) {
      // Measurement can replace the active React content before the first zoom frame.
      if (destination && opacity > 0) {
        const element = host.cloneNode(true) as HTMLDivElement
        element.className = 'production-map-caption-departing'
        element.querySelectorAll('.caption-description-content, .caption-description-outline').forEach(child => child.remove())
        const heading = element.querySelector('h1')
        heading?.removeAttribute('id')
        const caption = element.querySelector<HTMLElement>('[data-description-presented]')
        if (caption) {
          delete caption.dataset.descriptionPresented
          caption.style.setProperty('--caption-description-original', '0')
          caption.querySelector<HTMLElement>('[data-caption-book]')?.style.removeProperty('transform')
          heading?.style.removeProperty('translate')
        }
        element.inert = true
        element.setAttribute('aria-hidden', 'true')
        host.after(element)
        departing.set(destination, { element, opacity, from: opacity, tracking, fromTracking: tracking })
      }
      const returning = departing.get(path)
      opacity = returning?.opacity ?? 0
      tracking = returning?.tracking ?? 0
      returning?.element.remove()
      departing.delete(path)
      for (const layer of departing.values()) {
        layer.from = layer.opacity
        layer.fromTracking = layer.tracking
      }
      destination = path
      fromOpacity = opacity
      fromTracking = tracking
      host.style.opacity = String(opacity)
      host.style.setProperty('--content-title-tracking-progress', String(tracking))
    }
    const landscape = viewport.width > viewport.height
    const { content } = mapComposition(navigation, landscape ? 'landscape' : 'portrait')
    const visible = navigation.level !== 'orchestra' && content.visible
    const visibilityChanged = host.hidden !== !visible
    host.hidden = !visible
    if (!visibilityChanged && rendered && sameNavigation(navigation, rendered.navigation) &&
      (rendered.viewport.width > rendered.viewport.height) === landscape &&
      rendered.virtual.width === frame.virtual.width && rendered.virtual.height === frame.virtual.height &&
      rendered.safe.width === frame.safe.width && rendered.contentArea.width === frame.contentArea.width &&
      rendered.contentArea.height === frame.contentArea.height) return
    rendered = frame
    measured = undefined
    const view = visible ? captionView(navigation, frame, ensemble, exploration) : undefined
    const render = () => {
      if (present) present(view ? { host, view, selection: navigation } : undefined)
      else root?.render(view ? <InstrumentCaption view={view} /> : null)
    }
    if (synchronous && visible) flushSync(render)
    else render()
  }

  const readSize = () => {
    const rect = host.firstElementChild?.getBoundingClientRect()
    return rect && { width: rect.width, height: rect.height }
  }
  const observer = new ResizeObserver(() => {
    if (!measured || host.hidden || host.dataset.captionPlacement === 'explore') return
    const size = readSize()
    if (!size || (Math.abs(size.width - measured.width) < .01 && Math.abs(size.height - measured.height) < .01)) return
    measured = size
    onSizeChange()
  })
  observer.observe(host)

  return {
    measure(frame: MapFrame) {
      prepare(frame, true)
      if (!host.hidden) measured ??= readSize()
      return measured
    },
    draw(frame: MapFrame, camera: Readonly<Vector3>, progress: number) {
      if (frame !== previous) prepare(frame)
      if (progress < previousProgress) {
        fromOpacity = opacity
        fromTracking = tracking
        for (const layer of departing.values()) {
          layer.from = layer.opacity
          layer.fromTracking = layer.tracking
        }
      }
      if (force || frame !== previous || camera.x !== cameraX || camera.y !== cameraY || camera.z !== cameraZ || progress !== previousProgress) {
        for (const [path, layer] of departing) {
          if (progress === 1) {
            layer.element.remove()
            departing.delete(path)
            continue
          }
          layer.opacity = layer.from * (1 - progress)
          layer.element.style.opacity = String(layer.opacity)
          layer.tracking = layer.fromTracking * (1 - progress)
          layer.element.style.setProperty('--content-title-tracking-progress', String(layer.tracking))
        }
        if (!host.hidden) {
          const atDestination = Boolean(frame.protectedFit || progress < 1)
          const cameraChanged = camera.x !== cameraX || camera.y !== cameraY || camera.z !== cameraZ
          if (force || frame !== projectedFrame || atDestination !== projectedAtDestination || (!atDestination && cameraChanged)) {
            const [x, y, z] = frame.position
            const target = { x, y, z }
            const projected = contentProjection(frame, atDestination ? target : camera)
            const anchor = anchorPoint({ x: 0, y: 0, width: 100, height: 100 }, projected.content.elementPoint)
            host.style.transform = `translate(${projected.x}px, ${projected.y}px) translate(${-anchor.x}%, ${-anchor.y}%)`
            projectedFrame = frame
            projectedAtDestination = atDestination
          }
          opacity = fromOpacity + (1 - fromOpacity) * progress
          tracking = fromTracking + (1 - fromTracking) * progress
          host.style.opacity = String(opacity)
          host.style.setProperty('--content-title-tracking-progress', String(tracking))
          host.style.visibility = opacity === 0 ? 'hidden' : ''
        }
      }
      previous = frame
      previousProgress = progress
      cameraX = camera.x
      cameraY = camera.y
      cameraZ = camera.z
      force = false
    },
    invalidate() { force = true },
    dispose() {
      observer.disconnect()
      for (const { element } of departing.values()) element.remove()
      departing.clear()
      if (root) queueMicrotask(() => root.unmount())
    },
  }
}
