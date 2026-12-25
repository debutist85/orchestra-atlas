import { lazy } from 'react'
import ProductionMap from '../modules/orchestra-map'
import { registerInspectorDiagnostics } from '../modules/instrument-inspector/diagnostic-attachment'
import { createDebugBridge } from './inspector-diagnostics/debug-bridge'
import { InstrumentDebugPanel } from './inspector-diagnostics/InstrumentDebugPanel'
import { isActivityReview, isLiquidOrbPreview, isStylePreview } from './entry-mode'
import './map-diagnostics/attach'

registerInspectorDiagnostics({ createBridge: createDebugBridge, Panel: InstrumentDebugPanel })

const CalibrationExperience = lazy(() => import('./composition-editor/CalibrationExperience'))
const InspectorLab = lazy(() => import('./instrument-inspector/InspectorLab'))
const AudioLab = lazy(() => import('./audio-lab/AudioLab'))
const StylePreview = lazy(() => import('./style-preview/StylePreview'))
const LiquidOrb = lazy(() => import('./liquid-orb-study/LiquidOrb'))
const ActivityReview = lazy(() => import('./activity-review/ActivityReview'))
const CompositionEditor = lazy(() => import('./composition-editor/CompositionEditor'))
const CompositionPreview = lazy(() => import('./composition-editor/CompositionPreview'))
const InspectorCompositionPreview = lazy(() => import('./composition-editor/InspectorCompositionPreview'))

export default function DevelopmentApp() {
  const query = new URLSearchParams(location.search)
  if (query.has('instrument-inspector')) return <InspectorLab />
  if (query.has('audio-engine')) return <AudioLab />
  if (query.has('standalone-map')) return <ProductionMap />
  if (query.has('composition-editor')) return <CompositionEditor />
  if (query.has('inspector-composition-preview')) return <InspectorCompositionPreview />
  if (query.has('composition-preview')) return <CompositionPreview />
  if (isActivityReview()) return <ActivityReview />
  if (isLiquidOrbPreview()) return <LiquidOrb />
  if (isStylePreview()) return <StylePreview />
  return <CalibrationExperience />
}
