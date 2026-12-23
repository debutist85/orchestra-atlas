import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import type { Vector3 } from 'three'
import { navigateTo } from '../../../store/navigation-store'
import { useExperienceStore } from '../../../store/experience-store'
import { loadEnsemble, saveEnsemble, updateEnsemble } from '../../atlas-composition/ensemble'
import { canExplore } from '../../instrument-explorer/content/explorable-instruments'
import { ActionIcon, ActionSurface } from '../../instrument-explorer/viewer/ActionIcon'
import { anchorPoint } from '../art-direction/typography'
import { contentSizes, contentStyle, fitContentTitle } from './content-sizing'
import { instrumentCatalog } from '../catalog'
import { BackArrow } from '../components/BackArrow'
import { orchestraSceneConfig } from '../config'
import { back, familyName, familySections, sameNavigation } from '../utils/navigation'
import { mapComposition } from './compositions'
import type { MapFrame } from './framing'
import { contentProjection, inside, overlaps, protectedRects } from './protected-framing'
import './composition-content.css'

type Selection = Exclude<MapFrame['navigation'], { level: 'orchestra' }>

function Content({ selection, frame }: { selection: Selection; frame: MapFrame }) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [ensemble, setEnsemble] = useState(loadEnsemble)
  const landscape = frame.viewport.width > frame.viewport.height
  const family = familyName(orchestraSceneConfig, selection.familyId)
  const instrument = selection.level === 'instrument' ? instrumentCatalog.find(item => item.instrument === selection.instrumentId) : undefined
  const title = instrument?.name ?? family
  const multilineTitle = instrument?.instrument === 'pitchedPercussion' || instrument?.instrument === 'unpitchedPercussion'
  const displayTitle = multilineTitle ? title.replace(' ', '\n') : title
  const parent = instrument ? family : 'Orchestra'
  const color = instrument?.color ?? orchestraSceneConfig.sections[familySections(selection.familyId)[0]].color
  const pinned = ensemble.some(({ group }) => sameNavigation(group, selection))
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
      if (measured * fontSize / titleSize > titleLimit) {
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
    title={pinned ? `Unpin ${title}` : `Pin ${title}`} onClick={() => {
      const next = updateEnsemble(ensemble, selection, !pinned)
      saveEnsemble(next)
      setEnsemble(next)
    }}><ActionSurface><ActionIcon media="pin" filled={pinned} /></ActionSurface></button>
  return <section className="map-composition-content" data-level={selection.level} style={style} aria-label={title}>
    <button className="map-content-parent" type="button" onClick={() => navigateTo(back(selection))}><BackArrow />{parent}</button>
    <div className="map-content-heading"><h1 ref={titleRef}>{displayTitle}</h1></div>
    <div className="map-content-actions">{pin}{selection.level === 'family' &&
      <button type="button" className="circular-action" aria-label={`Read about ${title}`} disabled>
        <ActionSurface><ActionIcon media="discover" /></ActionSurface>
      </button>}{canExplore(selection) &&
      <button type="button" className="circular-action" title={`Explore ${title}`} aria-label={`Explore ${title}`}
        onClick={() => useExperienceStore.getState().enterExplore()}><ActionSurface><ActionIcon media="inspect" /></ActionSurface></button>}
    </div>
  </section>
}

export function bindCompositionContent(host: HTMLDivElement, onSizeChange: () => void) {
  const root = createRoot(host)
  let previous: MapFrame | undefined
  let rendered: MapFrame | undefined
  let measured: MapFrame['captionSize']
  let cameraX = NaN, cameraY = NaN, cameraZ = NaN
  let force = false

  const prepare = (frame: MapFrame, synchronous = false) => {
    const { navigation, viewport } = frame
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
      ? <Content key={navigation.level === 'family' ? navigation.familyId : navigation.instrumentId} selection={navigation} frame={frame} />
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
    draw(frame: MapFrame, camera: Readonly<Vector3>) {
      if (frame !== previous) prepare(frame)
      if (!host.hidden && (force || frame !== previous || camera.x !== cameraX || camera.y !== cameraY || camera.z !== cameraZ)) {
        const projected = contentProjection(frame, camera)
        const { x, y, content } = projected
        const anchor = anchorPoint({ x: 0, y: 0, width: 100, height: 100 }, content.elementPoint)
        host.style.transform = `translate(${x}px, ${y}px) translate(${-anchor.x}%, ${-anchor.y}%)`
        const rects = frame.protectedFit && protectedRects(frame, camera, projected)
        // The destination caption enters when its projected position is clear
        // of the reserved controls and active lights during camera travel.
        host.style.visibility = rects && rects.caption &&
          (!inside(rects.caption, frame.safe) || overlaps(rects.caption, rects.nodes)) ? 'hidden' : ''
      }
      previous = frame
      cameraX = camera.x
      cameraY = camera.y
      cameraZ = camera.z
      force = false
    },
    invalidate() { force = true },
    dispose() {
      observer.disconnect()
      queueMicrotask(() => root.unmount())
    },
  }
}
