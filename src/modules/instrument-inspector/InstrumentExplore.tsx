import { modelObservation } from '../../shared/utilities/model-observation'
import { useAnatomyStore } from './inspector-session'
import { Component, type CSSProperties, type ReactNode, lazy, Suspense, useId, useState } from 'react'

import type { InspectorLayout } from './inspector-contract'
import type { InstrumentExperience } from './content/explorable-instruments'
import { PerformanceStage } from './media/PerformanceStage'
import { createInstrumentViewSignal } from './instrument-view'
import { SpatialTypography } from './typography/SpatialTypography'
import './instrument-explore.css'
import './media/demonstration.css'

class ModelBoundary extends Component<{ children: ReactNode; onError: (error: unknown) => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: unknown) { this.props.onError(error) }
  render() { return this.state.failed ? null : this.props.children }
}

type Props = {
  experience: InstrumentExperience
  layout: InspectorLayout
  allowZoom?: boolean
  externalPresentation?: boolean
  onEmptyCanvasClick?: () => void
  onModelError: (error: unknown) => void
  onModelReady: () => void
}

export function InstrumentExplore({ experience, layout, allowZoom, externalPresentation, onEmptyCanvasClick, onModelError, onModelReady }: Props) {
  const [InstrumentModel] = useState(() => lazy(() => {
    const observe = modelObservation()
    observe?.('model-module:start')
    return import('./rendering/InstrumentModel').then(module => {
      observe?.('model-module:end')
      return { default: module.InstrumentModel }
    })
  }))
  const focused = useAnatomyStore(state => state.selectedPartId !== null)
  const performanceOpen = useAnatomyStore(state => state.performanceOpen)
  // Camera angle shared by the model (writer) and the typography (reader).
  const performanceId = useId()
  const [view] = useState(createInstrumentViewSignal)
  const style = {
    width: layout.width,
    height: layout.height,
    '--map-chrome-height': layout.headerHeight === undefined ? undefined : `${layout.headerHeight}px`,
    '--map-footer-height': layout.playbackHeight === undefined ? undefined : `${layout.playbackHeight}px`,
    '--inspector-safe-top': layout.safeArea && `${layout.safeArea.top}px`,
    '--inspector-safe-right': layout.safeArea && `${layout.safeArea.right}px`,
    '--inspector-safe-bottom': layout.safeArea && `${layout.safeArea.bottom}px`,
    '--inspector-safe-left': layout.safeArea && `${layout.safeArea.left}px`,
  } as CSSProperties

  return <section style={style} className="instrument-explore absolute inset-0 col-start-1 row-[1/4] z-[1] overflow-hidden bg-(--stage-background)" aria-label={`${experience.name} exploration`} data-demo-open={performanceOpen} data-performance-open={performanceOpen}>
    <div className="instrument-explore__main absolute inset-0">
      <div className="instrument-explore__model absolute inset-0 origin-center opacity-0 will-change-[transform,opacity]">
        {experience.modelUrl
          ? <ModelBoundary onError={onModelError}><Suspense fallback={null}>
              <InstrumentModel
                instrumentId={experience.instrumentId}
                name={experience.name}
                url={experience.modelUrl}
                rotation={experience.modelRotation}
                initialCamera={experience.initialCamera}
                view={view}
                allowZoom={allowZoom}
                onEmptyCanvasClick={onEmptyCanvasClick}
                onReady={onModelReady}
                onError={onModelError}
              />
            </Suspense></ModelBoundary>
          : !experience.modelUrl && <p className="instrument-explore__status absolute top-1/2 left-1/2 m-0 text-[#aaa9a3] text-[0.72rem] tracking-[0.08em] uppercase [transform:translate(-50%,-50%)]">3D model coming soon</p>}
      </div>
      <div data-external-presentation={externalPresentation || undefined} inert={externalPresentation || focused} aria-hidden={externalPresentation || focused || undefined} className="instrument-explore__chrome pointer-events-none absolute inset-0 z-[2] opacity-0">
        <SpatialTypography
          instrumentId={experience.instrumentId}
          familyName={experience.familyName}
          instrumentName={experience.name}
          description={experience.description}
          performanceId={experience.performance ? performanceId : undefined}
          modelAttribution={experience.modelAttribution}
          view={view}
        />
      </div>
    </div>
    {experience.performance && <PerformanceStage id={performanceId} performance={experience.performance} instrumentName={experience.name} />}
  </section>
}
