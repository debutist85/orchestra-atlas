import { createContext, useContext, useState } from 'react'
import { useStore } from 'zustand'
import { createStore } from 'zustand/vanilla'

import { createAnatomyStore } from './anatomy/anatomy-store'
import { createHotspotStore } from './content/hotspot-store'
import type { InspectorGeometry, InspectorLayout, InspectorMediaIntent } from './inspector-contract'

export function createInspectorSession(
  layout: InspectorLayout,
  presented: boolean,
) {
  type GeometryReader = () => Pick<InspectorGeometry, 'modelBounds' | 'hotspots' | 'settled'>
  let readGeometry: GeometryReader | undefined
  let emitMedia: ((intent: InspectorMediaIntent) => void) | undefined
  return {
    anatomyStore: createAnatomyStore(),
    hotspotStore: createHotspotStore(),
    layoutStore: createStore(() => ({ ...layout, exploreSettled: presented })),
    setGeometryReader(reader: GeometryReader) {
      readGeometry = reader
      return () => { if (readGeometry === reader) readGeometry = undefined }
    },
    getGeometry: () => readGeometry?.() ?? { modelBounds: null, hotspots: [], settled: false },
    setMediaListener(listener: typeof emitMedia) { emitMedia = listener },
    emitMedia: (intent: InspectorMediaIntent) => emitMedia?.(intent),
  }
}

export const InspectorSessionContext = createContext<ReturnType<typeof createInspectorSession> | null>(null)

export function useInspectorSession() {
  const session = useContext(InspectorSessionContext)
  if (!session) throw new Error('Inspector session is missing')
  return session
}

export function useAnatomyStore<T>(selector: (state: ReturnType<ReturnType<typeof createAnatomyStore>['getState']>) => T) {
  return useStore(useInspectorSession().anatomyStore, selector)
}

export function useHotspotStore<T>(selector: (state: ReturnType<ReturnType<typeof createHotspotStore>['getState']>) => T) {
  return useStore(useInspectorSession().hotspotStore, selector)
}

export function createMediaActivity(kind: InspectorMediaIntent['kind'], emit: (intent: InspectorMediaIntent) => void) {
  const source = Symbol(kind)
  let active = false
  return {
    start() {
      if (active) return
      active = true
      emit({ kind, phase: 'start', source })
    },
    end() {
      if (!active) return
      active = false
      emit({ kind, phase: 'end', source })
    },
  }
}

export function useMediaActivity(kind: InspectorMediaIntent['kind']) {
  const { emitMedia } = useInspectorSession()
  const [activity] = useState(() => createMediaActivity(kind, emitMedia))
  return activity
}
