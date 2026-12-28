import { useCallback, useLayoutEffect, useRef, useSyncExternalStore, type CSSProperties, type Ref } from 'react'
import { ActionIcon, ActionSurface } from '../ActionIcon'
import { BackArrow } from '../BackArrow'
import { useCaptionMotion, type CaptionPhase } from './caption-motion'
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
  pin: { disabled?: boolean; subscribe: (listener: () => void) => () => void; membership: () => 'none' | 'partial' | 'full'; toggle: () => void }
  explore?: () => void
}

export function InstrumentCaption({ view, phase = 'map', information, performance, informationRef, informationOpen, onBack, elementRef, preview, suspended }: {
  view: InstrumentCaptionView
  phase?: CaptionPhase
  preview?: boolean
  suspended?: boolean
  information?: () => void
  performance?: () => void
  informationOpen?: boolean
  informationRef?: Ref<HTMLButtonElement>
  onBack?: () => void
  elementRef?: Ref<HTMLElement>
}) {
  const captionRef = useRef<HTMLElement>(null)
  useCaptionMotion(captionRef, phase)
  const attachCaption = useCallback((node: HTMLElement | null) => {
    captionRef.current = node
    if (typeof elementRef === 'function') return elementRef(node)
    if (elementRef) elementRef.current = node
  }, [elementRef])
  const titleRef = useRef<HTMLHeadingElement>(null)
  const { level, title, displayTitle, parent, multilineTitle, titleSize, titleLimit, fitTitle } = view
  const membership = useSyncExternalStore(view.pin.subscribe, view.pin.membership)
  const pinned = membership === 'full'
  const pinAction = membership === 'partial' ? `Complete ${title} selection` : `${pinned ? 'Unpin' : 'Pin'} ${title}`
  const pinLabel = membership === 'partial' ? `${pinAction} in Personal Ensemble`
    : `${pinAction} ${pinned ? 'from' : 'to'} Personal Ensemble`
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


  const exploring = phase === 'explore'
  const mode = exploring ? 'explore' : 'map'
  const activeAction = exploring ? performance : view.explore
  const actionLabel = exploring ? 'Watch performance' : `Explore ${title}`
  return <section ref={attachCaption} className="map-composition-content" data-level={level} data-caption-mode={mode} data-caption-phase={phase}
    inert={preview || suspended} style={view.style} aria-label={title}>
    <button className="map-content-parent" type="button" aria-label={exploring ? 'Back' : parent}
      onClick={exploring && onBack ? onBack : view.back}>
      <BackArrow />
      <span className="caption-breadcrumb-labels" aria-hidden="true">
        <span data-caption-family>{parent}</span><span data-caption-back>Back</span>
      </span>
    </button>
    <div className="map-content-heading">
      <h1 ref={titleRef} data-title={displayTitle}><span>{displayTitle}</span></h1>
    </div>
    <div className="map-content-actions">
      <button type="button" className="circular-action" data-caption-pin inert={phase !== 'map'} aria-pressed={pinned}
        disabled={view.pin.disabled} aria-label={view.pin.disabled ? `${title} has no recording to pin` : pinLabel}
        title={view.pin.disabled ? 'No audio stem in this recording' : pinAction} onClick={view.pin.toggle}>
        <ActionSurface><ActionIcon media="pin" filled={pinned} /></ActionSurface>
      </button>
      <button ref={informationRef} type="button" className="circular-action caption-shifting-action"
        aria-label={`Read about ${title}`} aria-haspopup={information ? 'dialog' : undefined}
        aria-expanded={information ? informationOpen : undefined} disabled={!information} onClick={information}>
        <ActionSurface><ActionIcon media="discover" /></ActionSurface>
      </button>
      {(view.explore || performance) && <button type="button" className="circular-action caption-shifting-action"
        data-caption-action="" data-no-performance={!performance || undefined}
        title={activeAction ? actionLabel : undefined} aria-label={activeAction ? actionLabel : undefined}
        inert={!activeAction || phase === 'preparing'} onClick={activeAction}>
        <ActionSurface className="caption-action-icons">
          <span data-caption-magnifier><ActionIcon media="inspect" /></span>
          {performance && <span data-caption-eye><ActionIcon media="video" /></span>}
        </ActionSurface>
      </button>}
    </div>
  </section>
}
