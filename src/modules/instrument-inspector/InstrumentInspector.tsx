import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'

import { InstrumentExplore } from './InstrumentExplore'
import { instrumentExperienceFor } from './content/explorable-instruments'
import type { InstrumentInspectorProps } from './inspector-contract'
import { createInspectorSession, InspectorSessionContext } from './inspector-session'

const defaultLayout = {}

function InstrumentSession({
  ref, instrumentId, layout = defaultLayout, presented = true, allowZoom,
  onStatus, onFirstFrame, onSelection, onMediaIntent, retry,
}: InstrumentInspectorProps & { retry: () => void }) {
  const experience = instrumentExperienceFor(instrumentId)
  const callbacks = useRef({ onStatus, onFirstFrame, onSelection, onMediaIntent })
  const [session] = useState(() => createInspectorSession(layout, presented))
  const { anatomyStore, layoutStore } = session
  useLayoutEffect(() => {
    callbacks.current = { onStatus, onFirstFrame, onSelection, onMediaIntent }
    session.setMediaListener(onMediaIntent)
  }, [onStatus, onFirstFrame, onSelection, onMediaIntent, session])
  useLayoutEffect(() => {
    layoutStore.setState({ ...layout, exploreSettled: presented }, true)
  }, [layout, layoutStore, presented])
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
      else if (anatomy.demonstrationOpen) anatomy.closeDemonstration()
      else if (anatomy.selectedPartId) anatomy.returnToInstrument()
      else return false
      return true
    },
    retry,
    getGeometry: () => ({
      ...session.getGeometry(),
      selectedPartId: anatomyStore.getState().selectedPartId,
    }),
  }), [anatomyStore, retry, session])

  return experience && <InspectorSessionContext.Provider value={session}>
    <InstrumentExplore experience={experience} layout={layout} allowZoom={allowZoom} onModelReady={ready} onModelError={fail} />
  </InspectorSessionContext.Provider>
}

/** Mount inside a positioned host. A new instrument ID replaces the model session. */
export function InstrumentInspector(props: InstrumentInspectorProps) {
  const [attempt, setAttempt] = useState(0)
  const retry = useCallback(() => setAttempt(value => value + 1), [])
  return <InstrumentSession key={`${props.instrumentId}:${attempt}`} {...props} retry={retry} />
}
