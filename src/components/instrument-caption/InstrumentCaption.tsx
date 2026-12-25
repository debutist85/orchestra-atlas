import { useLayoutEffect, useRef, useSyncExternalStore, type CSSProperties, type Ref } from 'react'
import { ActionIcon, ActionSurface } from '../ActionIcon'
import { BackArrow } from '../BackArrow'
import './instrument-caption.css'

export type InstrumentCaptionView = {
  level: 'family' | 'instrument'
  title: string
  displayTitle: string
  parent: string
  multilineTitle: boolean
  titleSize: number
  titleLimit: number
  fitTitle: (nominal: number, measured: number, available: number) => number
  style: CSSProperties
  back: () => void
  pin: { subscribe: (listener: () => void) => () => void; selected: () => boolean; toggle: () => void }
  explore?: () => void
}

export function InstrumentCaption({ view, mode = 'map', information, performance, informationRef, informationOpen, onBack, elementRef }: {
  view: InstrumentCaptionView
  mode?: 'map' | 'explore'
  information?: () => void
  performance?: () => void
  informationOpen?: boolean
  informationRef?: Ref<HTMLButtonElement>
  onBack?: () => void
  elementRef?: Ref<HTMLElement>
}) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const { level, title, displayTitle, parent, multilineTitle, titleSize, titleLimit, fitTitle } = view
  const pinned = useSyncExternalStore(view.pin.subscribe, view.pin.selected)
  useLayoutEffect(() => {
    const node = titleRef.current!
    const fit = () => {
      node.style.fontSize = `${titleSize}px`
      node.style.maxWidth = 'none'
      node.style.whiteSpace = multilineTitle ? 'pre' : 'nowrap'
      const text = document.createRange()
      text.selectNodeContents(node)
      const measured = text.getBoundingClientRect().width
      const fontSize = fitTitle(titleSize, measured, titleLimit)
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
  }, [displayTitle, multilineTitle, titleSize, titleLimit, fitTitle])


  return <section ref={elementRef} className="map-composition-content" data-level={level} data-caption-mode={mode}
    style={view.style} aria-label={title}>
    <button className="map-content-parent" type="button" onClick={mode === 'explore' && onBack ? onBack : view.back}>
      <BackArrow />{mode === 'explore' ? 'Back' : parent}
    </button>
    <div className="map-content-heading">
      <h1 ref={titleRef} data-title={displayTitle}><span>{displayTitle}</span></h1>
    </div>
    <div className="map-content-actions">
      {mode === 'map' && <button key="pin" type="button" className="circular-action" aria-pressed={pinned}
        aria-label={`Pin ${title} to Personal Ensemble`} title={pinned ? `Unpin ${title}` : `Pin ${title}`} onClick={view.pin.toggle}>
        <ActionSurface><ActionIcon media="pin" filled={pinned} /></ActionSurface>
      </button>}
      <button key="information" ref={informationRef} type="button" className="circular-action"
        aria-label={`Read about ${title}`} aria-haspopup={information ? 'dialog' : undefined}
        aria-expanded={information ? informationOpen : undefined} disabled={!information} onClick={information}>
        <ActionSurface><ActionIcon media="discover" /></ActionSurface>
      </button>
      {mode === 'map' && view.explore &&
        <button key="inspect" type="button" className="circular-action" title={`Explore ${title}`}
          aria-label={`Explore ${title}`} onClick={view.explore}><ActionSurface><ActionIcon media="inspect" /></ActionSurface></button>}
      {mode === 'explore' && performance &&
        <button key="inspect" type="button" className="circular-action" title="Watch performance"
          aria-label="Watch performance" onClick={performance}><ActionSurface><ActionIcon media="video" /></ActionSurface></button>}
    </div>
  </section>
}
