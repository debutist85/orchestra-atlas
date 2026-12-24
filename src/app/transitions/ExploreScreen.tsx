import './explore-screen.css'
import { lazy, Suspense, useCallback, useLayoutEffect, useRef, useState } from 'react'
import { useAnatomyStore } from '../../modules/instrument-inspector/anatomy/anatomy-store'
import { useExperienceStore } from '../routing/experience-store'
import { BackArrow } from '../../modules/orchestra-map/components/BackArrow'
import type { InstrumentExperience } from '../../modules/instrument-inspector/content/explorable-instruments'
const InstrumentExplore = lazy(() => import('../../modules/instrument-inspector')
  .then(module => ({ default: module.InstrumentExplore })))

export default function ExploreScreen({ experience, animated = false }: {
  experience: InstrumentExperience
  animated?: boolean
}) {
  const close = useExperienceStore(state => state.exitExplore)
  const setSettled = useExperienceStore(state => state.setExploreSettled)
  const settled = useExperienceStore(state => state.exploreSettled)
  const [loading, setLoading] = useState(Boolean(experience.modelUrl))
  const [failed, setFailed] = useState(false)
  const handleReady = useCallback(() => setLoading(false), [])
  const handleError = useCallback(() => { setFailed(true); setLoading(false) }, [])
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
    const anatomy = useAnatomyStore.getState()
    if (anatomy.performanceOpen) anatomy.closePerformance()
    else if (anatomy.demonstrationOpen) anatomy.closeDemonstration()
    else if (anatomy.selectedPartId) anatomy.returnToInstrument()
    else close()
  }}>
    <Suspense fallback={null}>
      <InstrumentExplore experience={experience} loadModel onModelReady={handleReady} onModelError={handleError} />
    </Suspense>
    <button ref={back} type="button" className="atlas-explore-back" onClick={close}>
      <BackArrow /> Back to map
    </button>
    {(loading || failed) && <p className="atlas-explore-status" role="status">{failed ? '3D model unavailable' : 'Preparing 3D model'}</p>}
  </section>
}
