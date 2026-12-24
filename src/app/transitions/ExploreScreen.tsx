import './explore-screen.css'
import { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react'
import type { InspectorHandle, InspectorStatus, InstrumentExperience } from '../../modules/instrument-inspector'
import { useExploreLayoutStore } from '../layout/explore-layout-store'
import { createInspectorMediaPolicy } from '../listening-policy/demo-playback-coordination'
import { useExperienceStore } from '../routing/experience-store'
import { BackArrow } from '../../modules/orchestra-map/components/BackArrow'
const InstrumentInspector = lazy(() => import('../../modules/instrument-inspector')
  .then(module => ({ default: module.InstrumentInspector })))

export default function ExploreScreen({ experience, animated = false }: {
  experience: InstrumentExperience
  animated?: boolean
}) {
  const close = useExperienceStore(state => state.exitExplore)
  const setSettled = useExperienceStore(state => state.setExploreSettled)
  const settled = useExperienceStore(state => state.exploreSettled)
  const contextualMap = useExploreLayoutStore(state => state.contextualMap)
  const inspector = useRef<InspectorHandle>(null)
  const [status, setStatus] = useState<InspectorStatus>({ phase: experience.modelUrl ? 'loading' : 'unavailable' })
  const [mediaIntent] = useState(createInspectorMediaPolicy)
  const back = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    if (animated) return
    setSettled(true)
    return () => setSettled(false)
  }, [animated, setSettled])
  useLayoutEffect(() => {
    if (!animated || settled) back.current?.focus({ preventScroll: true })
  }, [animated, settled])

  return <section className="atlas-explore-screen" aria-label={`Explore ${experience.name}`} onKeyDown={event => {
    if (event.key !== 'Escape' || event.defaultPrevented || event.repeat) return
    event.preventDefault()
    if (!inspector.current?.back()) close()
  }}>
    <Suspense fallback={null}>
      <InstrumentInspector ref={inspector} instrumentId={experience.instrumentId} layout={{ contextualMap }} presented={settled}
        onStatus={setStatus} onMediaIntent={mediaIntent} />
    </Suspense>
    <button ref={back} type="button" className="atlas-explore-back" onClick={close}>
      <BackArrow /> Back to map
    </button>
    {(status.phase === 'loading' || status.phase === 'error') && <p className="atlas-explore-status" role="status">{status.phase === 'error' ? '3D model unavailable' : 'Preparing 3D model'}</p>}
  </section>
}
