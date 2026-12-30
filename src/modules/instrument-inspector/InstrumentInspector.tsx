import { lifecycleObservation } from '../../shared/utilities/model-observation'
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'

import { InstrumentExplore } from './InstrumentExplore'
import { anatomyDescription, anatomyLabel } from './content/instrument-anatomy'
import { configuredHotspots } from './content/hotspots'
import { instrumentExperienceFor } from './content/explorable-instruments'
import type { InstrumentInspectorProps } from './inspector-contract'
import { createInspectorSession, InspectorSessionContext } from './inspector-session'

const defaultLayout = {}

function InstrumentSession({
  ref, instrumentId, layout = defaultLayout, presented = true, exiting = false, allowZoom, externalPresentation, onViewSettled, onOverviewSettled,
  onStatus, onFirstFrame, onSelection, onFocusProgress, onMediaIntent, onEmptyCanvasClick, retry,
}: InstrumentInspectorProps & { retry: () => void }) {
  useLayoutEffect(() => { lifecycleObservation()?.('inspector:commit') }, [])
  const experience = instrumentExperienceFor(instrumentId)
  const callbacks = useRef({ onStatus, onFirstFrame, onSelection, onMediaIntent })
  const [session] = useState(() => createInspectorSession(layout, presented, exiting, configuredHotspots(instrumentId)))
  const { anatomyStore, layoutStore, hotspots } = session
  useLayoutEffect(() => {
    callbacks.current = { onStatus, onFirstFrame, onSelection, onMediaIntent }
    session.setFocusListener(onFocusProgress)
    session.setMediaListener(onMediaIntent)
    session.setSettledListener(onViewSettled)
    session.setOverviewListener(onOverviewSettled)
  }, [onStatus, onFirstFrame, onSelection, onFocusProgress, onMediaIntent, onViewSettled, onOverviewSettled, session])
  useLayoutEffect(() => {
    layoutStore.setState({ ...layout, exploreSettled: presented, exiting }, true)
  }, [exiting, layout, layoutStore, presented])
  const announced = useRef(false)
  useLayoutEffect(() => {
    if (announced.current) return
    announced.current = true
    callbacks.current.onStatus?.({ phase: experience?.modelUrl ? 'loading' : 'unavailable' })
  }, [experience])
  useEffect(() => anatomyStore.subscribe((state, previous) => {
    if (state.selectedPartId !== previous.selectedPartId) callbacks.current.onSelection?.(state.selectedPartId)
  }), [anatomyStore])

  const ready = useCallback(() => {
    callbacks.current.onStatus?.({ phase: 'ready' })
    callbacks.current.onFirstFrame?.()
  }, [])
  const fail = useCallback((error: unknown) => callbacks.current.onStatus?.({ phase: 'error', error }), [])
  useImperativeHandle(ref, () => ({
    back() {
      const anatomy = anatomyStore.getState()
      if (anatomy.performanceOpen) anatomy.closePerformance()
      else if (anatomy.selectedPartId) anatomy.returnToInstrument()
      else return session.focusActive()
      return true
    },
    retry,
    resetOverview() {
      const anatomy = anatomyStore.getState()
      if (anatomy.selectedPartId) anatomy.returnToInstrument()
      session.resetOverview()
    },
    openPerformance() {
      if (!experience?.performance) return
      const anatomy = anatomyStore.getState()
      if (anatomy.selectedPartId) anatomy.returnToInstrument()
      anatomy.openPerformance()
    },
    getPartInformation() {
      const id = anatomyStore.getState().selectedPartId
      if (!id) return
      const hotspot = hotspots.find(item => item.id === id)
      const title = hotspot?.title || anatomyLabel(id)
      if (title) return { title, description: hotspot?.description ?? anatomyDescription(id) ?? '' }
    },
    ...(import.meta.env.DEV && {
      setHotspotOrbit: handler => session.getHotspotInteraction?.().setHotspotOrbit?.(handler),
      refreshHotspotPreview: () => session.getHotspotInteraction?.().refreshHotspotPreview?.(),
      offsetHotspotTarget: (pose, dx, dy) => session.getHotspotInteraction?.().offsetHotspotTarget?.(pose, dx, dy) ?? pose,
    }),
    getGeometry: () => ({
      ...session.getGeometry(),
      instrumentId,
      selectedPartId: anatomyStore.getState().selectedPartId,
    }),
  }), [anatomyStore, experience, hotspots, instrumentId, retry, session])

  return experience && <InspectorSessionContext.Provider value={session}>
    <InstrumentExplore experience={experience} layout={layout} allowZoom={allowZoom} externalPresentation={externalPresentation} onEmptyCanvasClick={onEmptyCanvasClick} onModelReady={ready} onModelError={fail} />
  </InspectorSessionContext.Provider>
}

/** Mount inside a positioned host. A new instrument ID replaces the model session. */
export function InstrumentInspector(props: InstrumentInspectorProps) {
  const [attempt, setAttempt] = useState(0)
  const retry = useCallback(() => setAttempt(value => value + 1), [])
  return <InstrumentSession key={`${props.instrumentId}:${attempt}`} {...props} retry={retry} />
}
