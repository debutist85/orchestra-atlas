import { performanceFullscreen } from '../modules/instrument-inspector/media/performance-layout'
import { ExploreFeature } from './transitions/explore-feature'
import { useStartupPreparation } from './startup-preparation'
import { StartupLoading } from './StartupLoading'
import { startupMark } from '../shared/utilities/startup-observation'
import { inspectorCompositionFor, type InspectorProfile } from '../modules/instrument-inspector/composition/definitions'
import type { CaptionPhase } from '../components/instrument-caption/caption-motion'
import type { CaptionCalibrationFrame } from './layout/useCaptionPlacement'
import type { InspectorLayout } from '../modules/instrument-inspector'
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentType, type CSSProperties, type Ref, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import ProductionMap, { createEnsembleController, createMapActivitySource, mapSelection, type MapLayout, type MapCaptionSlot, type MapExploration, type ProductionMapHandle } from '../modules/orchestra-map'
import { currentExcerpt, hasRecordedStem, listeningEngine } from '../modules/audio-engine'
import { PlaybackControls } from '../components/playback-controls/PlaybackControls'
import { RecordingCaption } from '../components/playback-controls/RecordingCaption'
import { FullOrchestraLock } from '../components/playback-controls/FullOrchestraLock'
import { connectListeningEngine } from './listening-policy/listening-policy'
import { connectProductionRoute } from './routing/navigation-route'
import { InstrumentCaption } from '../components/instrument-caption/InstrumentCaption'
import { canExplore, instrumentExperience } from '../modules/instrument-inspector/content/explorable-instruments'
import type { InspectorHandle } from '../modules/instrument-inspector'
import { ModelCredits } from '../modules/instrument-inspector/rendering/ModelCredits'
import { useExperienceStore } from './routing/experience-store'
import { useCaptionPlacement } from './layout/useCaptionPlacement'
import { sameNavigation } from '../domain/orchestra'
import { familyDescriptions } from '../domain/instrument-descriptions'
import { ExplorePresentation } from './transitions/explore-presentation'
import './layout/production-transport.css'

import type { DescriptionSubject } from '../components/instrument-caption/useCaptionDescription'
import type { OrchestraInstrument } from '../domain/orchestra'
import type { MapCalibrationControls } from '../modules/orchestra-map/contracts'

export type ExperienceCalibrationProps = {
  shell: RefObject<HTMLDivElement | null>
  inspector: RefObject<InspectorHandle | null>
  caption: RefObject<HTMLElement | null>
  mode: 'map' | 'explore'
  part: string | null
  hotspotTransition: boolean
  inspectorPresented: boolean
  revision: number
  frame?: CaptionCalibrationFrame
  setPreview: (value: InspectorLayout['compositionPreview']) => void
}

export type ExperienceCalibration = {
  Attachment: ComponentType<ExperienceCalibrationProps>
  registerMap: (controls: MapCalibrationControls | null) => void
  readOverview: (id: OrchestraInstrument, profile: InspectorProfile) => NonNullable<InspectorLayout['compositionPreview']>['composition'] | undefined
  readHotspot: (id: OrchestraInstrument, part: string, profile: InspectorProfile) => ReturnType<NonNullable<InspectorLayout['readHotspotDraft']>>
}

const exploration: MapExploration = {
  available: canExplore,
  request: () => { useExperienceStore.getState().enterExplore() },
  render({ selection, ready, failed }) {
    const experience = instrumentExperience(selection)
    return experience && <ExploreFeature key={experience.instrumentId} experience={experience} animated onModelReady={ready} onModelFailure={failed} />
  },
  settled: () => useExperienceStore.getState().setExploreSettled(true),
}

function introductionPhase() {
  const { status, hasStarted, hasScheduledPlayback } = listeningEngine.transportSnapshot()
  if (hasScheduledPlayback) return 'complete'
  if (status === 'playing') return 'pending'
  return hasStarted ? 'retry' : 'ready'
}

const recordingStatus = () => listeningEngine.loadSnapshot().status

function ProductionTransport({ footer, revealed, status, displayTitle }: {
  footer: Ref<HTMLElement>
  revealed: boolean
  status: ReturnType<typeof recordingStatus>
  displayTitle: string
}) {
  return <footer ref={footer} className="atlas-transport" aria-label="Recording playback"
    data-intro-hidden={!revealed || undefined} inert={!revealed} aria-hidden={!revealed || undefined}>
    <div className="atlas-transport-layout playback-width">
      <RecordingCaption title={displayTitle} />
      <div className="atlas-transport-row">
        {status === 'loading' && <p className="atlas-transport-status" role="status">Loading recording</p>}
        <PlaybackControls engine={listeningEngine} onRetry={listeningEngine.retryLoad} />
      </div>
    </div>
  </footer>
}

export function ProductionExperience({ compositionPreview, onCalibrationFrame, showInspectorCaptionOutline, editor }: {
  editor?: ExperienceCalibration
  compositionPreview?: InspectorLayout['compositionPreview']
  showInspectorCaptionOutline?: boolean
  onCalibrationFrame?: (frame: CaptionCalibrationFrame) => void
} = {}) {
  const shell = useRef<HTMLDivElement>(null)
  const descriptionId = useId()
  const [descriptionPresented, setDescriptionPresented] = useState(false)
  const descriptionPresentedRef = useRef(false)
  const onDescriptionPresented = useCallback((active: boolean) => {
    descriptionPresentedRef.current = active
    setDescriptionPresented(active)
  }, [])
  const mapLayout = useRef<MapLayout>(null)
  const [focusActive, setFocusActive] = useState(false)
  const focusActiveRef = useRef(false)
  const onFocusProgress = useCallback((progress: number) => {
    shell.current?.style.setProperty('--anatomy-focus', String(progress))
    const active = progress > 0
    if (focusActiveRef.current === active) return
    focusActiveRef.current = active
    setFocusActive(active)
  }, [])
  const map = useRef<ProductionMapHandle>(null)
  const [ensemble] = useState(() => createEnsembleController(hasRecordedStem))
  const footer = useRef<HTMLElement>(null)
  const startPhase = useSyncExternalStore(listeningEngine.subscribeTransport, introductionPhase)
  const loadStatus = useSyncExternalStore(listeningEngine.subscribeLoad, recordingStatus)
  const startup = useStartupPreparation(loadStatus)
  const gate = startup.gateOpen
  const connectRoute = useCallback((view: Parameters<typeof connectProductionRoute>[0]) =>
    connectProductionRoute(view, () => gate.current), [gate])
  useEffect(() => { startupMark('startup:app-mounted') }, [])
  useEffect(() => {
    if (startPhase === 'complete') startupMark('startup:playback-scheduled')
  }, [startPhase])

  const phase = startPhase === 'ready' && loadStatus === 'error' ? 'retry' : startPhase
  const focusPlay = useRef<HTMLButtonElement | null>(null)
  const playFromConductor = (button: HTMLButtonElement) => {
    const current = introductionPhase()
    if (current === 'pending' || current === 'complete' || button.closest('[inert]')) return
    focusPlay.current = button.matches(':focus-visible') ? button : null
    if (listeningEngine.loadSnapshot().status === 'error') void listeningEngine.retryLoad()
    listeningEngine.play()
  }
  useLayoutEffect(() => {
    if (phase !== 'complete') return
    const button = focusPlay.current
    focusPlay.current = null
    if (button?.closest('[data-overview]') && (document.activeElement === button || document.activeElement === document.body)) {
      footer.current?.querySelector<HTMLButtonElement>('.playback__toggle')?.focus({ preventScroll: true })
    }
  }, [phase])
  const [playbackHeight, setPlaybackHeight] = useState<number>()
  const [activitySource] = useState(() => createMapActivitySource(listeningEngine.activity.read))
  const mode = useExperienceStore(state => state.experienceMode)
  const inspectorPresented = useExperienceStore(state => state.exploreSettled)
  const captionReady = useExperienceStore(state => state.exploreCaptionReady)
  const [captionSlot, setCaptionSlot] = useState<MapCaptionSlot>()
  const caption = useRef<HTMLElement>(null)
  const inspector = useRef<InspectorHandle>(null)
  const [informationKey, setInformationKey] = useState<string>()
  const informationRequested = useRef(false)
  const [mapCalibrating, setMapCalibrating] = useState(false)
  const navigation = useSyncExternalStore(mapSelection.subscribe, mapSelection.getSnapshot)
  const [partSelected, setPartSelected] = useState(false)
  const [descriptionToHotspot, setDescriptionToHotspot] = useState(false)
  const [selectedPart, setSelectedPart] = useState<string | null>(null)
  const [editorRevision, setEditorRevision] = useState(0)
  const onSelection = useCallback((part: string | null) => {
    if (import.meta.env.DEV && editor) setSelectedPart(part)
    setPartSelected(part !== null)
    setDescriptionToHotspot(Boolean(part && (informationRequested.current || descriptionPresentedRef.current)))
    if (part) setInformationKey(undefined)
  }, [editor])
  const experience = captionSlot && instrumentExperience(captionSlot.selection)
  const ownerKey = navigation.level === 'orchestra' ? undefined
    : `${mode}:${navigation.familyId}:${navigation.level === 'instrument' ? navigation.instrumentId : ''}`
  const informationOpen = Boolean(ownerKey && informationKey === ownerKey)
  const captionPreview = import.meta.env.DEV && new URLSearchParams(location.search).has('caption-transition')
  const [previewPhase, setPreviewPhase] = useState<CaptionPhase>('map')
  const captionPhase = captionPreview && mode === 'map' ? previewPhase
    : mode === 'explore' ? captionReady ? 'explore' : 'preparing' : 'map'
  const [calibration, setCalibration] = useState<InspectorLayout['compositionPreview']>()
  const [calibrationFrame, setCalibrationFrame] = useState<CaptionCalibrationFrame>()
  const liveCalibration = import.meta.env.DEV && editor && !onCalibrationFrame && mode === 'explore'
  const instrumentId = experience?.instrumentId
  // Apply a saved opening pose before the optional inline editor bundle loads.
  const initialCalibration = useMemo<InspectorLayout['compositionPreview']>(() => {
    if (!liveCalibration || !instrumentId) return undefined
    const profile = innerWidth < innerHeight ? 'portrait' : 'landscape'
    const composition = editor?.readOverview(instrumentId, profile)
    return composition && { profile, composition, reset: 0, calibrationActive: false }
  }, [editor, liveCalibration, instrumentId])
  const activePreview = compositionPreview ?? (liveCalibration ? calibration ?? initialCalibration : undefined)
  const captionAnchor = useCallback((profile: InspectorProfile) => {
    if (activePreview?.profile === profile) return activePreview.composition.caption?.position
    if (!experience) return
    const id = experience.instrumentId
    const draft = import.meta.env.DEV ? editor?.readOverview(id, profile) : undefined
    return (draft ?? inspectorCompositionFor(id, profile)).caption?.position
  }, [activePreview, editor, experience])
  const { captureMapPosition, onLayout, onViewSettled, onOverviewSettled, exclusion } = useCaptionPlacement(captionSlot, captionPhase === 'explore', inspector, caption, captionAnchor,
    onCalibrationFrame ?? (liveCalibration && calibration ? setCalibrationFrame : undefined))
  const readHotspotDraft = import.meta.env.DEV ? editor?.readHotspot : undefined
  const notifyViewSettled = useCallback(() => {
    onViewSettled()
    if (import.meta.env.DEV && editor) setEditorRevision(value => value + 1)
  }, [editor, onViewSettled])
  const mapExploration = useMemo(() => ({
    ...exploration,
    placeCaption() {
      captureMapPosition()
      useExperienceStore.setState({ exploreCaptionReady: true })
    },
    request(selection: Parameters<MapExploration['request']>[0]) {
      if (!gate.current) return
      captureMapPosition()
      exploration.request(selection)
    },
  }), [captureMapPosition, gate])
  const closeInformation = useCallback(() => {
    informationRequested.current = false
    setInformationKey(undefined)
    if (document.getElementById(descriptionId)?.contains(document.activeElement)) {
      caption.current?.querySelector<HTMLButtonElement>('[data-caption-book]')?.focus({ preventScroll: true })
    }
  }, [descriptionId])
  const dismissDescription = useCallback(() => {
    if (!informationRequested.current) return false
    closeInformation()
    return true
  }, [closeInformation])
  const calibrating = Boolean(mapCalibrating || activePreview?.calibrationActive)
  if (informationKey !== undefined && (informationKey !== ownerKey || calibrating)) setInformationKey(undefined)
  useLayoutEffect(() => {
    if (!import.meta.env.DEV || !editor || !shell.current) return
    const root = shell.current
    const readCalibration = () => setMapCalibrating(root.hasAttribute('data-calibration-layer'))
    const observer = new MutationObserver(readCalibration)
    observer.observe(root, { attributes: true, attributeFilter: ['data-calibration-layer'] })
    readCalibration()
    return () => observer.disconnect()
  }, [editor])
  useLayoutEffect(() => { informationRequested.current = informationOpen }, [informationOpen])
  const information = captionSlot && sameNavigation(captionSlot.selection, navigation)
    && (experience?.description || experience?.modelAttribution || navigation.level === 'family') && !calibrating
    ? () => {
      if (dismissDescription()) return
      informationRequested.current = true
      setInformationKey(ownerKey)
    } : undefined
  const captionSelection = captionSlot?.selection
  const description = captionSlot && {
    id: descriptionId, family: experience?.familyName,
    copy: experience?.description ?? (captionSelection?.level === 'family'
      ? familyDescriptions[captionSelection.familyId]
      : undefined),
    credits: mode === 'explore' && experience?.modelAttribution && <ModelCredits attribution={experience.modelAttribution} />,
  }
  const publishLayout = useCallback((layout: MapLayout) => {
    mapLayout.current = layout
    onLayout(layout)
  }, [onLayout])
  const readDescriptionSubject = useCallback(({ x, y }: { x: number; y: number }): DescriptionSubject => {
    const root = shell.current
    if (!root) return { layers: [] }
    if (mode === 'explore') {
      const layer = root.querySelector<HTMLElement>('.instrument-explore__model')
      const geometry = inspector.current?.getGeometry()
      const box = geometry?.modelBounds
      return {
        layers: layer ? [layer] : [],
        bounds: geometry?.stageOrigin && box ? { ...box, left: box.left + geometry.stageOrigin.left - x,
          top: box.top + geometry.stageOrigin.top - y } : undefined,
      }
    }
    const bounds = mapLayout.current?.subject
    const origin = root.getBoundingClientRect()
    return {
      layers: [...root.querySelectorAll<HTMLElement>('.production-orchestra-map__canvas, .production-orchestra-artwork')],
      bounds: bounds && { ...bounds, left: origin.left + bounds.left, top: origin.top + bounds.top },
    }
  }, [mode])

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
      const stopPolicy = connectListeningEngine(listeningEngine, ensemble)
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
  }, [ensemble])

  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.repeat || event.defaultPrevented
        || document.querySelector('dialog[open]')) return
      if (performanceFullscreen()) { event.stopPropagation(); return }
      if (informationOpen) closeInformation()
      else if (mode !== 'explore' || !inspector.current?.back()) return
      event.preventDefault()
      event.stopPropagation()
    }
    window.addEventListener('keydown', escape, true)
    return () => window.removeEventListener('keydown', escape, true)
  }, [closeInformation, informationOpen, mode])

  const style = playbackHeight === undefined ? undefined : { '--atlas-playback-height': `${playbackHeight}px` } as CSSProperties
  return <><div ref={shell} inert={startup.blocked} className="production-experience" data-anatomy-focus={focusActive || undefined} style={style} data-inspector-caption-outline={showInspectorCaptionOutline || undefined}>
    <ExplorePresentation.Provider value={{ inspector, exclusion: descriptionPresented || informationOpen ? null : exclusion, informationOpen: informationOpen || descriptionPresented, dismissDescription, onSelection, onFocusProgress, onViewSettled: notifyViewSettled, onOverviewSettled, playbackHeight, compositionPreview: activePreview, readHotspotDraft }}>
      <ProductionMap key={startup.mapAttempt} onStartupStatus={startup.mapStatus} ref={map} ensemble={ensemble} registerCalibration={import.meta.env.DEV ? editor?.registerMap : undefined} connectRoute={connectRoute} exploration={mapExploration}
        onCaption={setCaptionSlot} onLayout={publishLayout} activitySource={activitySource} playbackHeight={playbackHeight}
        onEmptyCanvas={dismissDescription}
        tutti={<FullOrchestraLock />} playbackIntroduction={{ phase, play: playFromConductor }} />
    </ExplorePresentation.Provider>
    {captionSlot && createPortal(<InstrumentCaption view={captionSlot.view} phase={captionPhase} suspended={(focusActive || partSelected) && !(descriptionToHotspot && descriptionPresented)} preview={captionPreview && previewPhase !== 'map'}
      onBack={useExperienceStore.getState().exitExplore} elementRef={caption} informationOpen={informationOpen}
      description={description} descriptionOwner={calibrating ? undefined : ownerKey} closingToHotspot={descriptionToHotspot} information={information}
      readDescriptionSubject={readDescriptionSubject} onDescriptionPresented={onDescriptionPresented}
      performance={experience?.performance ? () => {
        setInformationKey(undefined)
        inspector.current?.openPerformance()
      } : undefined} />, captionSlot.host)}
    {import.meta.env.DEV && editor && <editor.Attachment shell={shell} inspector={inspector} caption={caption}
      mode={mode} part={selectedPart} hotspotTransition={focusActive} inspectorPresented={inspectorPresented}
      revision={editorRevision} frame={calibrationFrame} setPreview={setCalibration} />}
    {captionPreview && experience && mode === 'map' && <nav aria-label="Caption transition preview"
      style={{ position: 'absolute', top: 12, right: 12, zIndex: 8, display: 'flex', gap: 12, padding: 8, background: 'var(--color-canvas)' }}>
      <button type="button" aria-pressed={previewPhase === 'map'} onClick={() => setPreviewPhase('map')}>Navigation</button>
      <button type="button" aria-pressed={previewPhase === 'preparing'} onClick={() => setPreviewPhase('preparing')}>Prepare</button>
      <button type="button" aria-pressed={previewPhase === 'explore'} onClick={() => {
        if (previewPhase !== 'explore') captureMapPosition()
        setPreviewPhase('explore')
      }}>Handoff</button>
    </nav>}
    <ProductionTransport footer={footer} revealed={phase === 'complete'} status={loadStatus} displayTitle={currentExcerpt.metadata.displayTitle} />
  </div>
    {startup.blocked && <StartupLoading completed={startup.completed} status={startup.status} failed={startup.failed} retry={startup.retry} />}
  </>
}
