import { modelObservation } from '../../shared/utilities/model-observation'
import './explore-screen.css'
import { lazy, Suspense, useCallback, useContext, useLayoutEffect, useRef, useState } from 'react'
import type { InspectorHandle, InspectorStatus, InstrumentExperience } from '../../modules/instrument-inspector'
import { ExplorePresentation } from './explore-presentation'
import { useExploreLayoutStore } from '../layout/explore-layout-store'
import { createInspectorMediaPolicy } from '../listening-policy/demo-playback-coordination'
import { useExperienceStore } from '../routing/experience-store'
import { BackArrow } from '../../components/BackArrow'
const InstrumentInspector = lazy(() => {
  const observe = modelObservation()
  observe?.('inspector-module:start')
  return import('../../modules/instrument-inspector').then(module => {
    observe?.('inspector-module:end')
    return { default: module.InstrumentInspector }
  })
})

export default function ExploreScreen({ experience, animated = false, onModelReady, onModelFailure }: {
  experience: InstrumentExperience
  animated?: boolean
  onModelReady?: () => void
  onModelFailure?: () => void
}) {
  const close = useExperienceStore(state => state.exitExplore)
  const setSettled = useExperienceStore(state => state.setExploreSettled)
  const exiting = useExperienceStore(state => state.experienceMode === 'map')
  const settled = useExperienceStore(state => state.exploreSettled)
  const contextualMap = useExploreLayoutStore(state => state.contextualMap)
  const localInspector = useRef<InspectorHandle>(null)
  const presentation = useContext(ExplorePresentation)
  const inspector = presentation?.inspector ?? localInspector
  const onSelection = presentation?.onSelection
  const onFocusProgress = presentation?.onFocusProgress
  const section = useRef<HTMLElement>(null)
  const [selected, setSelected] = useState(false)
  const [inMotion, setInMotion] = useState(false)
  const progressActive = useRef(false)
  const focusChrome = useCallback((progress: number) => {
    section.current?.style.setProperty('--anatomy-focus', String(progress))
    const active = progress > 0
    if (progressActive.current !== active) {
      progressActive.current = active
      setInMotion(active)
    }
    onFocusProgress?.(progress)
  }, [onFocusProgress])
  const selectPart = useCallback((part: string | null) => {
    setSelected(part !== null)
    onSelection?.(part)
  }, [onSelection])
  useLayoutEffect(() => () => {
    onSelection?.(null)
    onFocusProgress?.(0)
  }, [onFocusProgress, onSelection])
  const overviewHidden = selected || inMotion
  useLayoutEffect(() => {
    if (!overviewHidden) return
    // Playback controls sit outside the Inspector and keep keyboard access.
    const dismissFocusedPart = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.repeat) return
      if (inspector.current?.back()) event.preventDefault()
    }
    window.addEventListener('keydown', dismissFocusedPart)
    return () => window.removeEventListener('keydown', dismissFocusedPart)
  }, [inspector, overviewHidden])
  const [status, setStatus] = useState<InspectorStatus>({ phase: experience.modelUrl ? 'loading' : 'unavailable' })
  const [mediaIntent] = useState(createInspectorMediaPolicy)
  const failed = status.phase === 'error' || status.phase === 'unavailable'
  const back = useRef<HTMLButtonElement>(null)
  const hasMiniature = Boolean(contextualMap)
  useLayoutEffect(() => {
    if (animated) return
    setSettled(true)
    return () => setSettled(false)
  }, [animated, setSettled])
  useLayoutEffect(() => {
    if (!animated || failed || (settled && hasMiniature)) back.current?.focus({ preventScroll: true })
  }, [animated, failed, hasMiniature, settled])

  return <section ref={section} className="atlas-explore-screen" aria-label={`Explore ${experience.name}`} onKeyDown={event => {
    if (event.key !== 'Escape' || event.defaultPrevented || event.repeat) return
    event.preventDefault()
    if (!inspector.current?.back()) close()
  }}>
    <Suspense fallback={null}>
      <InstrumentInspector ref={inspector} instrumentId={experience.instrumentId} layout={{ contextualMap, interactionExclusion: presentation?.exclusion, playbackHeight: presentation?.playbackHeight, compositionPreview: presentation?.compositionPreview, readHotspotDraft: presentation?.readHotspotDraft }} presented={settled} exiting={animated && exiting}
        externalPresentation={!!presentation} onSelection={selectPart} onFocusProgress={focusChrome} onViewSettled={presentation?.onViewSettled} onOverviewSettled={presentation?.onOverviewSettled}
        onEmptyCanvasClick={close} onFirstFrame={onModelReady} onStatus={next => {
          setStatus(next)
          if (next.phase === 'error' || next.phase === 'unavailable') onModelFailure?.()
        }} onMediaIntent={mediaIntent} />
    </Suspense>
    {!animated && <button ref={back} type="button" className="atlas-explore-back" inert={overviewHidden} onClick={close}>
      <BackArrow /> Back to map
    </button>}
    {animated && settled && contextualMap && <button ref={back} type="button" className="atlas-miniature-return"
      aria-label="Return to orchestra map" inert={overviewHidden} onClick={close} style={contextualMap} />}
    {status.phase === 'loading' && <p className="atlas-explore-status" role="status">Preparing 3D model</p>}
    {failed && <div className="atlas-explore-status">
      <p role="status">3D model unavailable</p>
      {animated && <button ref={back} type="button" className="atlas-explore-recovery" onClick={close}>Return to map</button>}
    </div>}
  </section>
}
