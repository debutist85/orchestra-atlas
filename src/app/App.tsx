import { lazy, Suspense } from 'react'
import ProductionMap from '../modules/orchestra-map'
import { isActivityReview, isLiquidOrbPreview, isStylePreview } from './entry-mode'

const ProductionExperience = lazy(() => import('./ProductionExperience').then(module => ({ default: module.ProductionExperience })))

const CalibrationExperience = import.meta.env.DEV
  ? lazy(() => import('../dev/composition-editor/CalibrationExperience')) : null

const InspectorLab = import.meta.env.DEV ? lazy(() => import('../dev/instrument-inspector/InspectorLab')) : null

const AudioLab = import.meta.env.DEV ? lazy(() => import('../dev/audio-lab/AudioLab')) : null

const StylePreview = import.meta.env.DEV
  ? lazy(() => import('../dev/style-preview/StylePreview'))
  : null

const LiquidOrb = import.meta.env.DEV
  ? lazy(() => import('../dev/liquid-orb-study/LiquidOrb'))
  : null

const ActivityReview = import.meta.env.DEV
  ? lazy(() => import('../dev/activity-review/ActivityReview'))
  : null

const CompositionEditor = import.meta.env.DEV ? lazy(() => import('../dev/composition-editor/CompositionEditor')) : null
const CompositionPreview = import.meta.env.DEV ? lazy(() => import('../dev/composition-editor/CompositionPreview')) : null

const InspectorCompositionPreview = import.meta.env.DEV ? lazy(() => import('../dev/composition-editor/InspectorCompositionPreview')) : null

export function App() {
  if (import.meta.env.DEV) {
    const query = new URLSearchParams(location.search)
    if (query.has('instrument-inspector') && InspectorLab) return <Suspense fallback={null}><InspectorLab /></Suspense>
    if (query.has('audio-engine') && AudioLab) return <Suspense fallback={null}><AudioLab /></Suspense>
    if (query.has('standalone-map')) return <ProductionMap />
    if (query.has('composition-editor') && CompositionEditor) return <Suspense fallback={null}><CompositionEditor /></Suspense>
    if (query.has('inspector-composition-preview') && InspectorCompositionPreview) return <Suspense fallback={null}><InspectorCompositionPreview /></Suspense>
    if (query.has('composition-preview') && CompositionPreview) return <Suspense fallback={null}><CompositionPreview /></Suspense>
  }
  if (isActivityReview() && ActivityReview) {
    return <Suspense fallback={<p role="status">Loading activity review</p>}><ActivityReview /></Suspense>
  }
  if (isLiquidOrbPreview() && LiquidOrb) {
    return <Suspense fallback={<p role="status">Loading liquid light study</p>}><LiquidOrb /></Suspense>
  }
  if (isStylePreview() && StylePreview) {
    return <Suspense fallback={<p role="status">Loading style preview</p>}><StylePreview /></Suspense>
  }
  if (import.meta.env.DEV && CalibrationExperience) return <Suspense fallback={null}><CalibrationExperience /></Suspense>
  return <Suspense fallback={null}><ProductionExperience /></Suspense>
}
