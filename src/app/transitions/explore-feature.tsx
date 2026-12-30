import { Component, lazy, Suspense, useState, type ComponentProps, type ReactNode } from 'react'
import { observeModelImport } from '../../shared/utilities/model-observation'
import { startupMark } from '../../shared/utilities/startup-observation'
import { useExperienceStore } from '../routing/experience-store'

type Feature = typeof import('./ExploreScreen')
let feature: Promise<Feature> | undefined
let evaluated: Feature | undefined

function loadFeature() {
  return feature ??= import('./ExploreScreen').then(module => {
    evaluated = module
    return module
  }, (error: unknown) => {
    feature = undefined
    throw error
  })
}

export async function prepareExploreFeature() {
  startupMark('startup:feature-start')
  const module = await loadFeature()
  startupMark('startup:feature-ready')
  await Promise.all([module.prepareExploreEnvironment(), module.prepareExploreDecoder()])
}

const LazyExplore = lazy(() => {
  const resolved = observeModelImport('explore-module')
  return loadFeature().then(module => { resolved?.(); return module })
})

class FeatureBoundary extends Component<{ children: ReactNode; fail?: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.fail?.() }
  render() {
    if (!this.state.failed) return this.props.children
    return <section style={{ padding: 32 }}>
      <p role="status">Instrument exploration could not load.</p>
      <button type="button" onClick={() => useExperienceStore.getState().exitExplore()}>Return to map</button>
    </section>
  }
}

// Freeze the choice for this mounted entry so late module evaluation cannot
// replace an active component and recreate its renderer.
export function ExploreFeature(props: ComponentProps<Feature['default']>) {
  const [Screen] = useState(() => evaluated?.default ?? LazyExplore)
  return <FeatureBoundary fail={props.onModelFailure}>
    <Suspense fallback={null}><Screen {...props} /></Suspense>
  </FeatureBoundary>
}
