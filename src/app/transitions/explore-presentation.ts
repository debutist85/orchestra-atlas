import { createContext, type RefObject } from 'react'
import type { CssPixelRect } from '../../domain/orchestra'
import type { InspectorHandle, InspectorLayout } from '../../modules/instrument-inspector'

export const ExplorePresentation = createContext<{
  inspector: RefObject<InspectorHandle | null>
  exclusion: CssPixelRect | null
  onSelection: (id: string | null) => void
  playbackHeight?: number
  compositionPreview?: InspectorLayout['compositionPreview']
  onOverviewSettled: () => void
  onViewSettled: () => void
} | null>(null)
