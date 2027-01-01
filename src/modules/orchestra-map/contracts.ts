import type { ReactNode } from 'react'
import type { CssPixelRect, NavigationState } from '../../domain/orchestra'
import type { OrchestraScene } from './rendering/OrchestraScene'
import type { InstrumentCaptionView } from '../../components/instrument-caption/InstrumentCaption'
import type { Insets } from './composition/composition'

export type InstrumentSelection = Extract<NavigationState, { level: 'instrument' }>

export type ProductionRouteView = {
  beforeSelection: (next: NavigationState, previous: NavigationState) => void
  selection: (navigation: NavigationState) => void
  experience: (open: boolean, instant: boolean, restoreFocus: boolean) => void
  returning: () => boolean
}

export type MapActivitySource = NonNullable<Parameters<OrchestraScene['setActivitySource']>[0]>

export type MapLayout = {
  selection: NavigationState
  subject: CssPixelRect
  viewport: CssPixelRect
  safeArea: CssPixelRect
  ensemble: CssPixelRect
  playback: CssPixelRect
  captionAnchor?: { x: number; y: number; alignX: number; alignY: number }
}

export type MapInspection = {
  selection: InstrumentSelection
  ready: () => void
  failed: () => void
}

export type MapExploration = {
  available: (selection: InstrumentSelection) => boolean
  request: (selection: InstrumentSelection) => void
  render?: (inspection: MapInspection) => ReactNode
  placeCaption?: () => void
  settled?: () => void
}

export type MapCaptionSlot = { host: HTMLElement; view: InstrumentCaptionView; selection: NavigationState }

export type MapCalibrationControls = {
  setState(state: { active: boolean; preview: boolean; guides: boolean }): void
  command(event: KeyboardEvent): void
  exportDrafts(): unknown
  reportExport(status: string): void
}

export type MapMountOptions = {
  playbackIntroduction?: {
    phase: 'ready' | 'pending' | 'retry' | 'complete'
    play: (button: HTMLButtonElement) => void
  }
  registerCalibration?: (controls: MapCalibrationControls | null) => void
  onEmptyCanvas?: () => boolean
  onCaption?: (slot: MapCaptionSlot | undefined) => void
  connectRoute?: (view: ProductionRouteView) => () => void
  exploration?: MapExploration
  activitySource?: MapActivitySource
  onLayout?: (layout: MapLayout) => void
  safeInsets?: Insets
  /** Measured overlay height including its bottom safe-area padding. */
  playbackHeight?: number
}
