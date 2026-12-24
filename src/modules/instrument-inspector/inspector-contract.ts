import type { CssPixelRect, OrchestraInstrument } from '../../domain/orchestra'
import type { Ref } from 'react'

export type InspectorLayout = {
  /** Omit either dimension to fill the host in that axis. */
  width?: number
  height?: number
  headerHeight?: number
  playbackHeight?: number
  safeArea?: { top: number; right: number; bottom: number; left: number }
  /** Settled miniature map rectangle in viewport (client) CSS pixels. */
  contextualMap?: CssPixelRect | null
}

export type InspectorGeometry = {
  /** All rectangles are stage-local CSS pixels with the stage's top-left as origin. */
  modelBounds: CssPixelRect | null
  /** The existing renderer's latest frame has come to rest. */
  settled: boolean
  selectedPartId: string | null
  hotspots: readonly {
    id: string
    visible: boolean
    occluded: boolean
    markerBounds: CssPixelRect | null
    interactionBounds: CssPixelRect | null
  }[]
}

export type InspectorStatus =
  | { phase: 'loading' | 'ready' | 'unavailable' }
  | { phase: 'error'; error: unknown }

export type InspectorMediaIntent = {
  kind: 'technique-audio' | 'technique-video' | 'performance'
  phase: 'start' | 'end'
  source: symbol
}

export type InspectorHandle = {
  back(): boolean
  retry(): void
  getGeometry(): InspectorGeometry
}

export type InstrumentInspectorProps = {
  ref?: Ref<InspectorHandle>
  instrumentId: OrchestraInstrument
  layout?: InspectorLayout
  /** Set false while the host is presenting its entry transition. */
  presented?: boolean
  /** Enable host-requested dolly zoom, including in the standalone lab. */
  allowZoom?: boolean
  onStatus?: (status: InspectorStatus) => void
  onFirstFrame?: () => void
  onSelection?: (partId: string | null) => void
  onMediaIntent?: (intent: InspectorMediaIntent) => void
}
