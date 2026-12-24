import type { ReactNode } from 'react'
import type { CssPixelRect, NavigationState } from '../../domain/orchestra'
import type { OrchestraScene } from './rendering/OrchestraScene'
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
  viewport: CssPixelRect
  safeArea: CssPixelRect
  ensemble: CssPixelRect
  playback: CssPixelRect
  captionAnchor?: { x: number; y: number }
}

export type MapExploration = {
  available: (selection: InstrumentSelection) => boolean
  request: (selection: InstrumentSelection) => void
  render?: (selection: InstrumentSelection) => ReactNode
  settled?: () => void
}

export type MapMountOptions = {
  connectRoute?: (view: ProductionRouteView) => () => void
  exploration?: MapExploration
  activitySource?: MapActivitySource
  onLayout?: (layout: MapLayout) => void
  safeInsets?: Insets
  /** Measured overlay height including its bottom safe-area padding. */
  playbackHeight?: number
}
