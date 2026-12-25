import './explore-screen.css'
import { lazy, Suspense, useContext, useLayoutEffect, useRef, useState } from 'react'
import type { InspectorHandle, InspectorStatus, InstrumentExperience } from '../../modules/instrument-inspector'
import { ExplorePresentation } from './explore-presentation'
import { useExploreLayoutStore } from '../layout/explore-layout-store'
import { createInspectorMediaPolicy } from '../listening-policy/demo-playback-coordination'
import { useExperienceStore } from '../routing/experience-store'
import { BackArrow } from '../../components/BackArrow'
const InstrumentInspector = lazy(() => import('../../modules/instrument-inspector')
  .then(module => ({ default: module.InstrumentInspector })))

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
  useLayoutEffect(() => () => onSelection?.(null), [onSelection])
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

  return <section className="atlas-explore-screen" aria-label={`Explore ${experience.name}`} onKeyDown={event => {
    if (event.key !== 'Escape' || event.defaultPrevented || event.repeat) return
    event.preventDefault()
    if (!inspector.current?.back()) close()
  }}>
    <Suspense fallback={null}>
      <InstrumentInspector ref={inspector} instrumentId={experience.instrumentId} layout={{ contextualMap, interactionExclusion: presentation?.exclusion, playbackHeight: presentation?.playbackHeight, compositionPreview: presentation?.compositionPreview }} presented={settled} exiting={animated && exiting}
        externalPresentation={!!presentation} onSelection={onSelection} onViewSettled={presentation?.onViewSettled} onOverviewSettled={presentation?.onOverviewSettled}
        onEmptyCanvasClick={close} onFirstFrame={onModelReady} onStatus={next => {
          setStatus(next)
          if (next.phase === 'error' || next.phase === 'unavailable') onModelFailure?.()
        }} onMediaIntent={mediaIntent} />
    </Suspense>
    {!animated && <button ref={back} type="button" className="atlas-explore-back" onClick={close}>
      <BackArrow /> Back to map
    </button>}
    {animated && settled && contextualMap && <button ref={back} type="button" className="atlas-miniature-return"
      aria-label="Return to orchestra map" onClick={close} style={contextualMap} />}
    {status.phase === 'loading' && <p className="atlas-explore-status" role="status">Preparing 3D model</p>}
    {failed && <div className="atlas-explore-status">
      <p role="status">3D model unavailable</p>
      {animated && <button ref={back} type="button" className="atlas-explore-recovery" onClick={close}>Return to map</button>}
    </div>}
  </section>
}
