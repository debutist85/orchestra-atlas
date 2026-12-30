import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { startupMark } from './shared/utilities/startup-observation'
import { App } from './app/App'
import { trackInputModality } from './shared/utilities/input-modality'

startupMark('startup:bootstrap')
const stopTrackingInputModality = trackInputModality()
if (import.meta.hot) import.meta.hot.dispose(stopTrackingInputModality)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
