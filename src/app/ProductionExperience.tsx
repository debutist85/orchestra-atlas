import { inspectorCompositionFor, type InspectorProfile } from '../modules/instrument-inspector/composition/definitions'
import { loadInspectorWorkspace } from '../dev/composition-editor/inspector-workspace'
import type { CaptionPhase } from '../components/instrument-caption/caption-motion'
import type { CaptionCalibrationFrame } from './layout/useCaptionPlacement'
import type { InspectorLayout } from '../modules/instrument-inspector'
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type Ref } from 'react'
import { createPortal } from 'react-dom'
import ProductionMap, { createMapActivitySource, type MapCaptionSlot, type MapExploration, type ProductionMapHandle } from '../modules/orchestra-map'
import { listeningEngine } from '../modules/audio-engine'
import { PlaybackControls } from '../components/playback-controls/PlaybackControls'
import { FullOrchestraLock } from '../components/playback-controls/FullOrchestraLock'
import { connectListeningEngine } from './listening-policy/listening-policy'
import { connectProductionRoute } from './routing/navigation-route'
import { InstrumentCaption } from '../components/instrument-caption/InstrumentCaption'
import { InformationOverlay } from '../components/information-overlay/InformationOverlay'
import { canExplore, instrumentExperience } from '../modules/instrument-inspector/content/explorable-instruments'
import type { InspectorHandle } from '../modules/instrument-inspector'
import { ModelCredits } from '../modules/instrument-inspector/rendering/ModelCredits'
import { useExperienceStore } from './routing/experience-store'
import { useCaptionPlacement } from './layout/useCaptionPlacement'
import { ExplorePresentation } from './transitions/explore-presentation'
import './layout/production-transport.css'

const InspectorCalibration = import.meta.env.DEV
  ? lazy(() => import('../dev/composition-editor/InspectorCalibration')) : null

const ExploreScreen = lazy(() => import('./transitions/ExploreScreen'))

const exploration: MapExploration = {
  available: canExplore,
  request: () => { useExperienceStore.getState().enterExplore() },
  render({ selection, ready, failed }) {
    const experience = instrumentExperience(selection)
    return experience && <Suspense fallback={null}>
      <ExploreScreen key={experience.instrumentId} experience={experience} animated onModelReady={ready} onModelFailure={failed} />
    </Suspense>
  },
  settled: () => useExperienceStore.getState().setExploreSettled(true),
}

function ProductionTransport({ footer }: { footer: Ref<HTMLElement> }) {
  const { status } = useSyncExternalStore(listeningEngine.subscribeLoad, listeningEngine.loadSnapshot)
  return <footer ref={footer} className="atlas-transport" aria-label="Recording playback">
    {status === 'loading' && <p className="atlas-transport-status" role="status">Loading recording</p>}
    <PlaybackControls engine={listeningEngine} onRetry={listeningEngine.retryLoad} />
    {status === 'ready' && <FullOrchestraLock />}
  </footer>
}

export function ProductionExperience({ compositionPreview, onCalibrationFrame, showInspectorCaptionOutline }: {
  compositionPreview?: InspectorLayout['compositionPreview']
  showInspectorCaptionOutline?: boolean
  onCalibrationFrame?: (frame: CaptionCalibrationFrame) => void
} = {}) {
  const map = useRef<ProductionMapHandle>(null)
  const footer = useRef<HTMLElement>(null)
  const [playbackHeight, setPlaybackHeight] = useState<number>()
  const [activitySource] = useState(() => createMapActivitySource(listeningEngine.activity.read))
  const mode = useExperienceStore(state => state.experienceMode)
  const captionReady = useExperienceStore(state => state.exploreCaptionReady)
  const [captionSlot, setCaptionSlot] = useState<MapCaptionSlot>()
  const caption = useRef<HTMLElement>(null)
  const informationButton = useRef<HTMLButtonElement>(null)
  const inspector = useRef<InspectorHandle>(null)
  const [informationKey, setInformationKey] = useState<string>()
  const [anatomyPart, setAnatomyPart] = useState<{ title: string; description: string }>()
  const onSelection = useCallback((part: string | null) => {
    setAnatomyPart(part ? inspector.current?.getPartInformation() : undefined)
  }, [])
  const experience = captionSlot && instrumentExperience(captionSlot.selection)
  const ownerKey = experience && `${mode}:${experience.instrumentId}`
  const informationOpen = Boolean(ownerKey && informationKey === ownerKey)
  const captionPreview = import.meta.env.DEV && new URLSearchParams(location.search).has('caption-transition')
  const [previewPhase, setPreviewPhase] = useState<CaptionPhase>('map')
  const captionPhase = captionPreview && mode === 'map' ? previewPhase
    : mode === 'explore' ? captionReady ? 'explore' : 'preparing' : 'map'
  const [calibration, setCalibration] = useState<InspectorLayout['compositionPreview']>()
  const [calibrationFrame, setCalibrationFrame] = useState<CaptionCalibrationFrame>()
  const liveCalibration = import.meta.env.DEV && !onCalibrationFrame && mode === 'explore'
  const instrumentId = experience?.instrumentId
  // Apply a saved opening pose before the optional inline editor bundle loads.
  const initialCalibration = useMemo<InspectorLayout['compositionPreview']>(() => {
    if (!liveCalibration || !instrumentId) return undefined
    const profile = innerWidth < innerHeight ? 'portrait' : 'landscape'
    const composition = loadInspectorWorkspace().draft[instrumentId]?.[profile]
    return composition && { profile, composition, reset: 0 }
  }, [liveCalibration, instrumentId])
  const activePreview = compositionPreview ?? (liveCalibration ? calibration ?? initialCalibration : undefined)
  const captionAnchor = useCallback((profile: InspectorProfile) => {
    if (activePreview?.profile === profile) return activePreview.composition.caption?.position
    if (!experience) return
    const id = experience.instrumentId
    const draft = import.meta.env.DEV && !onCalibrationFrame ? loadInspectorWorkspace().draft[id]?.[profile] : undefined
    return (draft ?? inspectorCompositionFor(id, profile)).caption?.position
  }, [activePreview, experience, onCalibrationFrame])
  const { captureMapPosition, onLayout, onViewSettled, onOverviewSettled, exclusion } = useCaptionPlacement(captionSlot, captionPhase === 'explore', inspector, caption, captionAnchor,
    onCalibrationFrame ?? (liveCalibration && calibration ? setCalibrationFrame : undefined))
  const mapExploration = useMemo(() => ({
    ...exploration,
    placeCaption() {
      captureMapPosition()
      useExperienceStore.setState({ exploreCaptionReady: true })
    },
    request(selection: Parameters<MapExploration['request']>[0]) {
      captureMapPosition()
      exploration.request(selection)
    },
  }), [captureMapPosition])
  const closeInformation = useCallback(() => {
    setInformationKey(undefined)
    informationButton.current?.focus({ preventScroll: true })
  }, [])
  // Closing on a route change also prevents reopening when it is revisited.
  if (informationKey !== undefined && informationKey !== ownerKey) setInformationKey(undefined)


  useLayoutEffect(() => {
    const element = footer.current!
    const measure = () => setPlaybackHeight(element.getBoundingClientRect().height)
    const observer = new ResizeObserver(measure)
    observer.observe(element, { box: 'border-box' })
    measure()
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    // Defer setup past React's development-only effect replay. The actual
    // shell mount owns one policy connection and one engine lifetime.
    let disconnected = false
    let release: (() => void) | undefined
    queueMicrotask(() => {
      if (disconnected) return
      const stopPolicy = connectListeningEngine(listeningEngine)
      const stopActivity = listeningEngine.activity.subscribe(() => map.current?.refreshActivity())
      void listeningEngine.activity.load()
      release = () => {
        stopActivity()
        stopPolicy()
        listeningEngine.dispose()
      }
    })
    return () => {
      disconnected = true
      release?.()
    }
  }, [])

  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.repeat || event.defaultPrevented
        || document.querySelector('dialog[open]')) return
      if (informationOpen) closeInformation()
      else if (mode !== 'explore' || !inspector.current?.back()) return
      event.preventDefault()
      event.stopPropagation()
    }
    window.addEventListener('keydown', escape, true)
    return () => window.removeEventListener('keydown', escape, true)
  }, [closeInformation, informationOpen, mode])

  const style = playbackHeight === undefined ? undefined : { '--atlas-playback-height': `${playbackHeight}px` } as CSSProperties
  return <div className="production-experience" style={style} data-inspector-caption-outline={showInspectorCaptionOutline || undefined}>
    <ExplorePresentation.Provider value={{ inspector, exclusion, onSelection, onViewSettled, onOverviewSettled, playbackHeight, compositionPreview: activePreview }}>
      <ProductionMap ref={map} connectRoute={connectProductionRoute} exploration={mapExploration}
        onCaption={setCaptionSlot} onLayout={onLayout} activitySource={activitySource} playbackHeight={playbackHeight} />
    </ExplorePresentation.Provider>
    {captionSlot && createPortal(<InstrumentCaption view={captionSlot.view} phase={captionPhase} preview={captionPreview && previewPhase !== 'map'}
      onBack={useExperienceStore.getState().exitExplore} elementRef={caption} informationRef={informationButton} informationOpen={informationOpen}
      information={experience && (experience.description || experience.modelAttribution)
        ? () => setInformationKey(ownerKey) : undefined}
      performance={experience?.performance ? () => inspector.current?.openPerformance() : undefined} />, captionSlot.host)}
    {informationOpen && experience && <InformationOverlay title={experience.name} description={experience.description}
      part={mode === 'explore' ? anatomyPart : undefined}
      credits={experience.modelAttribution && <ModelCredits attribution={experience.modelAttribution} />}
      onClose={closeInformation} />}
    {liveCalibration && InspectorCalibration && experience && <Suspense fallback={null}>
      <InspectorCalibration key={experience.instrumentId} instrumentId={experience.instrumentId}
        frame={calibrationFrame} captionElement={caption} setPreview={setCalibration} />
    </Suspense>}
    {captionPreview && experience && mode === 'map' && <nav aria-label="Caption transition preview"
      style={{ position: 'absolute', top: 12, right: 12, zIndex: 8, display: 'flex', gap: 12, padding: 8, background: 'var(--color-canvas)' }}>
      <button type="button" aria-pressed={previewPhase === 'map'} onClick={() => setPreviewPhase('map')}>Navigation</button>
      <button type="button" aria-pressed={previewPhase === 'preparing'} onClick={() => setPreviewPhase('preparing')}>Prepare</button>
      <button type="button" aria-pressed={previewPhase === 'explore'} onClick={() => {
        if (previewPhase !== 'explore') captureMapPosition()
        setPreviewPhase('explore')
      }}>Handoff</button>
    </nav>}
    <ProductionTransport footer={footer} />
  </div>
}
