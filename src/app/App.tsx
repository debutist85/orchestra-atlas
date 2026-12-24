import { lazy, Suspense } from 'react'
import ProductionMap from '../modules/orchestra-map'
import { useExperienceStore } from './routing/experience-store'
import { canExplore, instrumentExperience } from '../modules/instrument-inspector/content/explorable-instruments'
import type { MapExploration } from '../modules/orchestra-map'
import { isActivityReview, isLiquidOrbPreview, isStylePreview } from './entry-mode'

const ProductionExperience = lazy(() => import('./ProductionExperience').then(module => ({ default: module.ProductionExperience })))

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

const ExploreScreen = lazy(() => import('./transitions/ExploreScreen'))

const mapExploration: MapExploration = {
  available: canExplore,
  request: () => { useExperienceStore.getState().enterExplore() },
  render(selection) {
    const experience = instrumentExperience(selection)
    return experience && <Suspense fallback={null}>
      <ExploreScreen key={experience.instrumentId} experience={experience} animated />
    </Suspense>
  },
  settled: () => useExperienceStore.getState().setExploreSettled(true),
}

export function App() {
  if (import.meta.env.DEV) {
    const query = new URLSearchParams(location.search)
    if (query.has('instrument-inspector') && InspectorLab) return <Suspense fallback={null}><InspectorLab /></Suspense>
    if (query.has('audio-engine') && AudioLab) return <Suspense fallback={null}><AudioLab /></Suspense>
    if (query.has('standalone-map')) return <ProductionMap />
    if (query.has('composition-editor') && CompositionEditor) return <Suspense fallback={null}><CompositionEditor /></Suspense>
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
  return <Suspense fallback={null}><ProductionExperience exploration={mapExploration} /></Suspense>
}
