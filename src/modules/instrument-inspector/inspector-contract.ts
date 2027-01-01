import type { HotspotComposition } from './composition/hotspot-compositions'
import type { CameraPreset } from './content/anatomy-camera'
import type { InspectorComposition, InspectorProfile, ModelPosition } from './composition/definitions'
import type { CssPixelRect, OrchestraInstrument } from '../../domain/orchestra'
import type { Ref } from 'react'

export type InspectorLayout = {
  /** Omit either dimension to fill the host in that axis. */
  width?: number
  height?: number
  headerHeight?: number
  playbackHeight?: number
  informationOpen?: boolean
  safeArea?: { top: number; right: number; bottom: number; left: number }
  /** Development editor override. Production uses the authoritative definitions. */
  compositionPreview?: { profile: InspectorProfile; composition: InspectorComposition; reset: number; calibrationActive?: boolean; showModelOutline?: boolean; onOrbitCommit?: (model: InspectorComposition['model']) => void
    moveModel?: boolean; onModelPositionCommit?: (position: ModelPosition) => void }
  /** In-memory composition override for the selected hotspot and profile. */
  hotspotPreview?: { id: string; profile: InspectorProfile; composition: HotspotComposition }
  /** Resolve development draft fields before entering the active hotspot. */
  readHotspotDraft?: (instrumentId: OrchestraInstrument, id: string, profile: InspectorProfile) => HotspotComposition | undefined
  /** Settled miniature map rectangle in viewport (client) CSS pixels. */
  contextualMap?: CssPixelRect | null
  /** Overlay exclusion in Inspector stage CSS pixels. */
  interactionExclusion?: CssPixelRect | null
}

export type InspectorOverview = {
  revision: number
  profile: InspectorProfile
  composition: InspectorComposition
  frame: CssPixelRect
  bounds: CssPixelRect
  placement: { preferred: { x: number; y: number }; resolved: { x: number; y: number }; freedom: { x: number; y: number } }
  distance: number
  width: number
  height: number
  playback: number
  preparationMs?: number
  fitMs?: number
}

type PixelPoint = { x: number; y: number }
type Placement = { preferred: PixelPoint; resolved: PixelPoint }

export type InspectorHotspotGeometry = {
  ready: boolean
  id: string
  profile: InspectorProfile
  viewport: { width: number; height: number }
  frame: CssPixelRect
  composition: HotspotComposition
  offset: Placement
  runtimeCamera: CameraPreset
  canonicalCamera: CameraPreset
  projectedAnchor?: PixelPoint
  spotlight?: PixelPoint & { radius: number }
  description?: { placement?: Placement; bounds: CssPixelRect; frame: CssPixelRect }
}

export type InspectorGeometry = {
  instrumentId?: OrchestraInstrument
  hotspot?: InspectorHotspotGeometry
  overview?: InspectorOverview
  /** Initial geometry and hotspot visibility are settled, independently of later orbit. */
  overviewReady?: boolean
  overviewHotspots?: InspectorGeometry['hotspots']
  firstFrame?: boolean
  /** All rectangles are stage-local CSS pixels with the stage's top-left as origin. */
  /** Stage origin in viewport CSS pixels. */
  stageOrigin?: { left: number; top: number }
  modelBounds: CssPixelRect | null
  /** The existing renderer's latest frame has come to rest. */
  settled: boolean
  selectedPartId: string | null
  hotspots: readonly {
    id: string
    visible: boolean
    occluded: boolean
    presentationExcluded?: boolean
    projectedTarget?: CssPixelRect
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
  resetOverview(): void
  openPerformance(): void
  getPartInformation(): { title: string; description: string } | undefined
  getGeometry(): InspectorGeometry
  /** Development attachment to the live camera. */
  setHotspotOrbit?(onCommit?: (camera: CameraPreset) => void): void
  refreshHotspotPreview?(): void
  offsetHotspotTarget?(start: CameraPreset, dx: number, dy: number): CameraPreset
}

export type InstrumentInspectorProps = {
  ref?: Ref<InspectorHandle>
  instrumentId: OrchestraInstrument
  layout?: InspectorLayout
  /** Set false while the host is presenting its entry transition. */
  presented?: boolean
  /** Hold the last rendered model frame while the host fades it out. */
  exiting?: boolean
  /** Override the host’s dolly-zoom policy. Zoom is enabled by default. */
  allowZoom?: boolean
  /** The host supplies the visible identity and information presentation. */
  externalPresentation?: boolean
  onOverviewSettled?: () => void
  onViewSettled?: () => void
  onStatus?: (status: InspectorStatus) => void
  onEmptyCanvasClick?: () => void
  onFirstFrame?: () => void
  onFocusProgress?: (progress: number) => void
  onSelection?: (partId: string | null) => void
  onMediaIntent?: (intent: InspectorMediaIntent) => void
}
