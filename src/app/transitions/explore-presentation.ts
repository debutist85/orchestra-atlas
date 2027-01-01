import { createContext, type RefObject } from 'react'
import type { CssPixelRect } from '../../domain/orchestra'
import type { InspectorHandle, InspectorLayout } from '../../modules/instrument-inspector'

export const ExplorePresentation = createContext<{
  inspector: RefObject<InspectorHandle | null>
  exclusion: CssPixelRect | null
  informationOpen: boolean
  dismissDescription: () => boolean
  onFocusProgress: (progress: number) => void
  onSelection: (id: string | null) => void
  playbackHeight?: number
  compositionPreview?: InspectorLayout['compositionPreview']
  readHotspotDraft?: InspectorLayout['readHotspotDraft']
  onOverviewSettled: () => void
  onViewSettled: () => void
} | null>(null)
