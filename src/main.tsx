import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { App } from './app/App'
import { trackInputModality } from './shared/utilities/input-modality'

const stopTrackingInputModality = trackInputModality()
if (import.meta.hot) import.meta.hot.dispose(stopTrackingInputModality)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
