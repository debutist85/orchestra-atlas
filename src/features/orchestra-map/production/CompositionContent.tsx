import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import type { Vector3 } from 'three'
import { navigateTo } from '../../../store/navigation-store'
import { useExperienceStore } from '../../../store/experience-store'
import { loadEnsemble, saveEnsemble, updateEnsemble } from '../../atlas-composition/ensemble'
import { canExplore } from '../../instrument-explorer/content/explorable-instruments'
import { ActionIcon, ActionSurface } from '../../instrument-explorer/viewer/ActionIcon'
import { compositionCamera } from '../art-direction/space'
import { anchorPoint } from '../art-direction/typography'
import { contentSizes, contentStyle, fitContentTitle } from './content-sizing'
import { instrumentCatalog } from '../catalog'
import { BackArrow } from '../components/BackArrow'
import { orchestraSceneConfig } from '../config'
import { back, familyName, familySections, sameNavigation } from '../utils/navigation'
import { mapComposition } from './compositions'
import type { MapFrame } from './framing'
import './composition-content.css'

type Selection = Exclude<MapFrame['navigation'], { level: 'orchestra' }>

function Content({ selection, frame }: { selection: Selection; frame: MapFrame }) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [ensemble, setEnsemble] = useState(loadEnsemble)
  const landscape = frame.viewport.width > frame.viewport.height
  const family = familyName(orchestraSceneConfig, selection.familyId)
  const instrument = selection.level === 'instrument' ? instrumentCatalog.find(item => item.instrument === selection.instrumentId) : undefined
  const title = instrument?.name ?? family
  const parent = instrument ? family : 'Orchestra'
  const color = instrument?.color ?? orchestraSceneConfig.sections[familySections(selection.familyId)[0]].color
  const pinned = ensemble.some(({ group }) => sameNavigation(group, selection))
  const { width, height } = frame.virtual
  const sizes = contentSizes(width, height, landscape)
  const familySpacing = sizes.spacing * contentStyle.familySpacingMultiplier
  const touchTarget = Math.max(contentStyle.minimumTouchTarget, sizes.diameter)
  const titleLimit = Math.max(1, frame.safe.width - (instrument ? 0 : touchTarget + familySpacing))
  const titleSize = sizes.title

  useLayoutEffect(() => {
    const node = titleRef.current!
    const fit = () => {
      node.style.fontSize = `${titleSize}px`
      node.style.maxWidth = 'none'
      node.style.whiteSpace = 'nowrap'
      const text = document.createRange()
      text.selectNodeContents(node)
      const measured = text.getBoundingClientRect().width
      const fontSize = fitContentTitle(titleSize, measured, titleLimit)
      node.style.fontSize = `${fontSize}px`
      if (measured * fontSize / titleSize > titleLimit) {
        node.style.maxWidth = `${titleLimit}px`
        node.style.whiteSpace = 'normal'
      }
    }
    fit()
    document.fonts.addEventListener('loadingdone', fit)
    return () => document.fonts.removeEventListener('loadingdone', fit)
  }, [title, titleSize, titleLimit])

  const style = {
    '--content-breadcrumb': `${sizes.breadcrumb}px`, '--content-diameter': `${sizes.diameter}px`,
    '--content-target': `${touchTarget}px`, '--content-icon': `${sizes.icon}px`,
    '--content-spacing': `${instrument ? sizes.spacing : familySpacing}px`, '--content-color': color,
    '--content-parent-gap': `${contentStyle.breadcrumbIconGapEm}em`,
    '--content-action-row-gap': `${contentStyle.actionRowGap}px`,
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
    <div className="map-content-heading"><h1 ref={titleRef}>{title}</h1>{!instrument && pin}</div>
    {instrument && <div className="map-content-actions">{pin}{canExplore(selection) &&
      <button type="button" className="circular-action" title={`Explore ${title}`} aria-label={`Explore ${title}`}
        onClick={() => useExperienceStore.getState().enterExplore()}><ActionSurface><ActionIcon media="inspect" /></ActionSurface></button>}
    </div>}
  </section>
}

export function contentProjection(frame: MapFrame, camera: Readonly<Vector3>) {
  const { selected: group } = frame
  const width = group.right - group.left, height = group.top - group.bottom
  const unit = Math.max(width, height)
  const { scale, translation } = compositionCamera(frame.viewport, frame.renderFov, camera, group.depth)
  const { content } = mapComposition(frame.navigation, frame.viewport.width > frame.viewport.height ? 'landscape' : 'portrait')
  const anchor = anchorPoint({ x: group.left, y: -group.top, width, height }, content.targetPoint)
  return { x: (anchor.x + content.x * unit) * scale + translation.x,
    y: (anchor.y + content.y * unit) * scale + translation.y, unitPixels: unit * scale, content }
}

export function bindCompositionContent(host: HTMLDivElement) {
  const root = createRoot(host)
  let previous: MapFrame | undefined
  let cameraX = NaN, cameraY = NaN, cameraZ = NaN
  let force = false
  let initialized = false
  return {
    draw(frame: MapFrame, camera: Readonly<Vector3>) {
      const navigation = frame.navigation
      if (frame !== previous) {
        const { content } = mapComposition(navigation, frame.viewport.width > frame.viewport.height ? 'landscape' : 'portrait')
        host.hidden = navigation.level === 'orchestra' || !content.visible
        if (!host.hidden && navigation.level !== 'orchestra') {
          initialized = true
          root.render(<Content key={navigation.level === 'family' ? navigation.familyId : navigation.instrumentId} selection={navigation} frame={frame} />)
        } else if (initialized) root.render(null)
      }
      if (!host.hidden && (force || frame !== previous || camera.x !== cameraX || camera.y !== cameraY || camera.z !== cameraZ)) {
        const { x, y, content } = contentProjection(frame, camera)
        const anchor = anchorPoint({ x: 0, y: 0, width: 100, height: 100 }, content.elementPoint)
        host.style.transform = `translate(${x}px, ${y}px) translate(${-anchor.x}%, ${-anchor.y}%)`
      }
      previous = frame
      cameraX = camera.x
      cameraY = camera.y
      cameraZ = camera.z
      force = false
    },
    invalidate() { force = true },
    dispose() { queueMicrotask(() => root.unmount()) },
  }
}
