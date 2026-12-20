import { lazy, Suspense } from 'react'
import { AtlasExperience } from '../features/atlas-composition/AtlasExperience'
import { isActivityReview, isLiquidOrbPreview, isStylePreview } from './entry-mode'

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

export function App() {
  if (import.meta.env.DEV) {
    const query = new URLSearchParams(location.search)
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
  return <AtlasExperience />
}
