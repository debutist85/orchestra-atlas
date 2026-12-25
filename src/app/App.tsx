import { lazy, Suspense } from 'react'

const ProductionExperience = lazy(() => import('./ProductionExperience').then(module => ({ default: module.ProductionExperience })))
const DevelopmentApp = import.meta.env.DEV ? lazy(() => import('../dev/DevelopmentApp')) : null

export function App() {
  return <Suspense fallback={null}>
    {import.meta.env.DEV && DevelopmentApp ? <DevelopmentApp /> : <ProductionExperience />}
  </Suspense>
}
