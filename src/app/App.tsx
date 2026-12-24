import { lazy, Suspense } from 'react'
import ProductionMap from '../features/orchestra-map/production'
import { useExperienceStore } from '../store/experience-store'
import { canExplore, instrumentExperience } from '../features/instrument-explorer/content/explorable-instruments'
import type { MapExploration } from '../features/orchestra-map/production'
import { isActivityReview, isLiquidOrbPreview, isStylePreview } from './entry-mode'

const ProductionExperience = lazy(() => import('./ProductionExperience').then(module => ({ default: module.ProductionExperience })))

const AudioLab = import.meta.env.DEV ? lazy(() => import('./AudioLab')) : null

const StylePreview = import.meta.env.DEV
  ? lazy(() => import('./StylePreview'))
  : null

const LiquidOrb = import.meta.env.DEV
  ? lazy(() => import('../features/liquid-orb/LiquidOrb'))
  : null

const ActivityReview = import.meta.env.DEV
  ? lazy(() => import('../features/activity-review/ActivityReview'))
  : null

const CompositionEditor = import.meta.env.DEV ? lazy(() => import('../features/atlas-composition/editor/CompositionEditor')) : null
const CompositionPreview = import.meta.env.DEV ? lazy(() => import('../features/atlas-composition/editor/CompositionPreview')) : null

const ExploreScreen = lazy(() => import('../features/atlas-composition/ExploreScreen'))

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
