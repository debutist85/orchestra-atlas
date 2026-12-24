import { useLayoutEffect, useRef, useSyncExternalStore, type CSSProperties } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import type { Vector3 } from 'three'
import { navigateTo } from './navigation/navigation-store'
import type { EnsembleController } from './ensemble/ensemble'
import type { MapExploration } from './contracts'
import { ActionIcon, ActionSurface } from '../../components/ActionIcon'
import { anchorPoint } from './art-direction/typography'
import { contentSizes, contentStyle, fitContentTitle } from './composition/content-sizing'
import { instrumentCatalog } from './catalog'
import { BackArrow } from './components/BackArrow'
import { orchestraSceneConfig } from './config'
import { back, familyName, familySections, sameNavigation } from './navigation/navigation'
import { navigationPath } from './navigation/navigation-path'
import { mapComposition } from './composition/compositions'
import type { MapFrame } from './composition/framing'
import { contentProjection, inside, overlaps, protectedRects } from './composition/protected-framing'
import './composition-content.css'

type Selection = Exclude<MapFrame['navigation'], { level: 'orchestra' }>

function Content({ selection, frame, ensemble, exploration }: {
  selection: Selection; frame: MapFrame; ensemble: EnsembleController; exploration?: MapExploration
}) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const entries = useSyncExternalStore(ensemble.subscribe, ensemble.getSnapshot)
  const landscape = frame.viewport.width > frame.viewport.height
  const family = familyName(orchestraSceneConfig, selection.familyId)
  const instrument = selection.level === 'instrument' ? instrumentCatalog.find(item => item.instrument === selection.instrumentId) : undefined
  const title = instrument?.name ?? family
  const multilineTitle = instrument?.instrument === 'pitchedPercussion' || instrument?.instrument === 'unpitchedPercussion'
  const displayTitle = multilineTitle ? title.replace(' ', '\n') : title
  const parent = instrument ? family : 'Orchestra'
  const color = instrument?.color ?? orchestraSceneConfig.sections[familySections(selection.familyId)[0]].color
  const pinned = entries.some(({ group }) => sameNavigation(group, selection))
  const { width, height } = frame.virtual
  const sizes = contentSizes(width, height, landscape, frame.contentArea.width, frame.contentArea.height)
  const touchTarget = Math.max(contentStyle.minimumTouchTarget, sizes.diameter)
  const titleLimit = Math.max(1, frame.safe.width)
  const titleSize = selection.level === 'family'
    ? Math.max(contentStyle.minimumTitle, sizes.title * contentStyle.familyTitleScale) : sizes.title

  useLayoutEffect(() => {
    const node = titleRef.current!
    const fit = () => {
      node.style.fontSize = `${titleSize}px`
      node.style.maxWidth = 'none'
      node.style.whiteSpace = multilineTitle ? 'pre' : 'nowrap'
      const text = document.createRange()
      text.selectNodeContents(node)
      const measured = text.getBoundingClientRect().width
      const fontSize = fitContentTitle(titleSize, measured, titleLimit)
      node.style.fontSize = `${fontSize}px`
      const needsWrap = measured * fontSize / titleSize > titleLimit
      node.toggleAttribute('data-title-wrap', needsWrap)
      if (needsWrap) {
        node.style.maxWidth = `${titleLimit}px`
        node.style.whiteSpace = multilineTitle ? 'pre-wrap' : 'normal'
      }
    }
    fit()
    document.fonts.addEventListener('loadingdone', fit)
    return () => document.fonts.removeEventListener('loadingdone', fit)
  }, [displayTitle, multilineTitle, titleSize, titleLimit])

  const style = {
    '--content-breadcrumb': `${sizes.breadcrumb}px`, '--content-diameter': `${sizes.diameter}px`,
    '--content-target': `${touchTarget}px`, '--content-icon': `${sizes.icon}px`,
    '--content-spacing': `${sizes.spacing}px`, '--content-color': color,
    '--content-parent-gap': `${contentStyle.breadcrumbIconGapEm}em`,
    '--content-action-row-gap': `${sizes.actionRowGap}px`,
    '--content-title-leading': contentStyle.titleLineHeight,
    '--content-title-tracking': `${contentStyle.titleLetterSpacingEm}em`,
    '--content-parent-leading': contentStyle.breadcrumbLineHeight,
    '--content-parent-tracking': `${contentStyle.breadcrumbLetterSpacingEm}em`,
  } as CSSProperties
  const pin = <button type="button" className="circular-action" aria-pressed={pinned} aria-label={`Pin ${title} to Personal Ensemble`}
    title={pinned ? `Unpin ${title}` : `Pin ${title}`} onClick={() => ensemble.setPinned(selection, !pinned)}><ActionSurface><ActionIcon media="pin" filled={pinned} /></ActionSurface></button>
  return <section className="map-composition-content" data-level={selection.level} style={style} aria-label={title}>
    <button className="map-content-parent" type="button" onClick={() => navigateTo(back(selection))}><BackArrow />{parent}</button>
    <div className="map-content-heading">
      <h1 ref={titleRef} data-title={displayTitle}><span>{displayTitle}</span></h1>
    </div>
    <div className="map-content-actions">{pin}
      <button type="button" className="circular-action" aria-label={`Read about ${title}`} disabled>
        <ActionSurface><ActionIcon media="discover" /></ActionSurface>
      </button>{selection.level === 'instrument' && exploration?.available(selection) &&
      <button type="button" className="circular-action" title={`Explore ${title}`} aria-label={`Explore ${title}`}
        onClick={() => exploration.request(selection)}><ActionSurface><ActionIcon media="inspect" /></ActionSurface></button>}
    </div>
  </section>
}

export function bindCompositionContent(host: HTMLDivElement, onSizeChange: () => void, ensemble: EnsembleController, exploration?: MapExploration) {
  const root = createRoot(host)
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
  let blocked = false

  const prepare = (frame: MapFrame, synchronous = false) => {
    const { navigation, viewport } = frame
    const path = navigationPath(navigation)
    if (path !== destination) {
      // Measurement can replace the active React content before the first zoom frame.
      if (destination && opacity > 0) {
        const element = host.cloneNode(true) as HTMLDivElement
        element.className = 'production-map-caption-departing'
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
    const render = () => root.render(visible
      ? <Content key={navigation.level === 'family' ? navigation.familyId : navigation.instrumentId} selection={navigation} frame={frame} ensemble={ensemble} exploration={exploration} />
      : null)
    if (synchronous && visible) flushSync(render)
    else render()
  }

  const readSize = () => {
    const rect = host.firstElementChild?.getBoundingClientRect()
    return rect && { width: rect.width, height: rect.height }
  }
  const observer = new ResizeObserver(() => {
    if (!measured || host.hidden) return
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
            const rects = frame.protectedFit && protectedRects(frame, target, projected)
            blocked = Boolean(rects && rects.caption &&
              (!inside(rects.caption, frame.safe) || overlaps(rects.caption, rects.nodes)))
            projectedFrame = frame
            projectedAtDestination = atDestination
          }
          opacity = blocked ? 0 : fromOpacity + (1 - fromOpacity) * progress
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
      queueMicrotask(() => root.unmount())
    },
  }
}
