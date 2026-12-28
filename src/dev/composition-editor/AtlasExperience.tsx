import { connectListeningEngine } from '../../app/listening-policy/listening-policy'
import { landscapeSizingDefaults, type LandscapeSizing } from '../../modules/orchestra-map/art-direction/landscape-sizing'
import { useExperienceStore } from '../../app/routing/experience-store'
import { instrumentExperience } from '../../modules/instrument-inspector/content/explorable-instruments'
import definitionsFile from '../../modules/orchestra-map/art-direction/definitions.json'
import { readDefinitions, resolveComposition, targetKey, type Definitions, type PreviewProfile } from '../../modules/orchestra-map/art-direction/model'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { useNavigationStore, navigateTo } from '../../modules/orchestra-map/navigation/navigation-store'
import { connectNavigationRoute } from '../../app/routing/navigation-route'
import { useListeningLoadStore } from '../../components/playback-controls/listening-load-store'
import { FullOrchestraLock } from '../../components/playback-controls/FullOrchestraLock'
import { PlaybackControls } from '../../components/playback-controls/PlaybackControls'
import { hasRecordedStem, listeningEngine } from '../../modules/audio-engine'
import { OrchestraMap } from '../../modules/orchestra-map/legacy'
import { compositionDefaults, compositionRects, type CompositionFrame, type FocusDiagnostics, type Rect } from '../../modules/orchestra-map/composition/composition'
import { back, sameNavigation } from '../../modules/orchestra-map/navigation/navigation'
import { CompositionGuides, CompositionTuner } from './CompositionDebug'
import ExploreScreen from '../../app/transitions/ExploreScreen'
import { PersonalEnsemble } from '../../modules/orchestra-map'
import { createEnsembleController, type EnsembleEntry } from '../../modules/orchestra-map/ensemble/ensemble'
import { connectMapActivity } from './map-activity'
import { landscapeFramingDefaults, PORTRAIT_MEDIA_QUERY, type LandscapeFraming } from '../../modules/orchestra-map/composition/cinematic-viewport'
import '../../components/playback-controls/playback-controls.css'
import './atlas-composition.css'

const noInsets = { top: 0, left: 0, right: 0, bottom: 0 }
const zoneStyle = ({ x, y, width, height }: Rect): CSSProperties => ({ left: x, top: y, width, height })

const finalizedDefinitions = readDefinitions(definitionsFile)

export function AtlasExperience({ drafts = finalizedDefinitions, profile = 'auto', freeAspect = false, landscapeFraming, landscapeSizing, onPreviewFrame }: {
  drafts?: Definitions
  profile?: PreviewProfile
  freeAspect?: boolean
  landscapeFraming?: LandscapeFraming
  landscapeSizing?: LandscapeSizing
  onPreviewFrame?: (frame: FocusDiagnostics) => void
} = {}) {
  const navigation = useNavigationStore(state => state.navigation)
  const experienceMode = useExperienceStore(state => state.experienceMode)
  const enterExplore = useExperienceStore(state => state.enterExplore)
  const experience = experienceMode === 'explore' ? instrumentExperience(navigation) : undefined
  const wasExploring = useRef(false)
  const map = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!experience && wasExploring.current) {
      const action = map.current?.querySelector<HTMLElement>('.map-context:not(.map-context--outgoing) [data-explore-instrument]')
      const heading = map.current?.querySelector<HTMLElement>('.map-context:not(.map-context--outgoing) h1')
      const target = action ?? heading
      target?.focus({ preventScroll: true })
    }
    wasExploring.current = Boolean(experience)
  }, [experience])
  const loadStatus = useListeningLoadStore(state => state.status)
  const [ensembleController] = useState(() => createEnsembleController(hasRecordedStem))
  const ensemble = useSyncExternalStore(ensembleController.subscribe, ensembleController.getSnapshot)
  const [exiting, setExiting] = useState<EnsembleEntry[]>([])
  const [settings, setSettings] = useState(compositionDefaults)
  const [guides, setGuides] = useState(false)
  const [frame, setFrame] = useState<FocusDiagnostics | null>(null)
  const [ready, setReady] = useState(false)
  const [viewport, setViewport] = useState({ width: 1, height: 1, playbackHeight: 0, portrait: false, insets: noInsets })
  const cinematic = !(import.meta.env.DEV && freeAspect)
  const framing = (import.meta.env.DEV && landscapeFraming) || landscapeFramingDefaults
  const stage = useRef<HTMLDivElement>(null)
  const safeArea = useRef<HTMLDivElement>(null)
  const playback = useRef<HTMLElement>(null)
  const explored = navigation.level !== 'orchestra'
  const reserved = explored || ensemble.length > 0
  const pinned = navigation.level === 'family' ? ensembleController.getFamilyMembership(navigation.familyId) === 'full'
    : navigation.level === 'instrument' && ensembleController.isInstrumentSelected(navigation.instrumentId)
  const pinnedEntry = ensemble.find(entry => sameNavigation(entry.group, navigation))

  useLayoutEffect(() => connectNavigationRoute(), [])
  useEffect(() => connectListeningEngine(listeningEngine, ensembleController), [ensembleController])

  useLayoutEffect(() => {
    const stageElement = stage.current!
    const playbackElement = playback.current!
    const orientation = matchMedia(PORTRAIT_MEDIA_QUERY)
    const update = () => {
      const safe = getComputedStyle(safeArea.current!)
      const { width, height } = stageElement.getBoundingClientRect()
      const playbackHeight = playbackElement.offsetHeight
      const insets = { left: parseFloat(safe.paddingLeft), right: parseFloat(safe.paddingRight),
        top: parseFloat(safe.paddingTop), bottom: playbackHeight }
      setViewport(previous => {
        const sameInsets = previous.insets.left === insets.left && previous.insets.right === insets.right && previous.insets.top === insets.top
          && previous.insets.bottom === insets.bottom
        if (previous.width === width && previous.height === height && previous.playbackHeight === playbackHeight
          && previous.portrait === orientation.matches && sameInsets) return previous
        return { width, height, playbackHeight, portrait: orientation.matches, insets: sameInsets ? previous.insets : insets }
      })
    }
    const observer = new ResizeObserver(update)
    observer.observe(stageElement)
    observer.observe(playbackElement)
    observer.observe(safeArea.current!)
    orientation.addEventListener('change', update)
    update()
    return () => { observer.disconnect(); orientation.removeEventListener('change', update) }
  }, [])

  useEffect(() => {
    if (!exiting.length) return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = window.setTimeout(() => setExiting([]), reduced ? 0 : settings.transitionDuration * 1000)
    return () => window.clearTimeout(timer)
  }, [exiting, settings.transitionDuration])

  const { width, height, portrait, insets, playbackHeight } = viewport
  const tune = import.meta.env.DEV && new URLSearchParams(location.search).has('composition')
  const onFrame = tune ? setFrame : onPreviewFrame
  const artFor = useCallback((state: typeof navigation) => resolveComposition(drafts, targetKey(state), width, height, profile, cinematic && !portrait),
    [drafts, width, height, profile, cinematic, portrait])
  const art = useMemo(() => artFor(navigation), [artFor, navigation])
  const preferredAspect = cinematic && !portrait && framing.adaptive ? framing.aspectRatio : undefined
  const screenSizing = portrait ? undefined : (import.meta.env.DEV && landscapeSizing) || landscapeSizingDefaults
  const composition = useMemo<CompositionFrame>(() => ({
    settings, portrait, insets, reserved, onFrame, art, preferredAspect, screenSizing,
  }), [settings, portrait, insets, reserved, onFrame, art, preferredAspect, screenSizing])
  const rects = compositionRects(width, height, composition)
  const goBack = () => navigateTo(back(navigation))

  return (
    <div className="atlas-viewport" data-cinematic={cinematic}
      style={{ '--atlas-aspect': framing.aspectRatio,
        '--atlas-min-height': framing.adaptive ? `${100 - 2 * framing.maxLetterbox}cqh` : '0px' } as CSSProperties}>
      <div className="atlas-experience" data-orientation={portrait ? 'portrait' : 'landscape'}
        onKeyDown={event => {
          if (!event.defaultPrevented && event.key === 'Escape' && !event.repeat && explored && !experience) {
            event.preventDefault()
            goBack()
          }
        }}
        style={{ '--atlas-transition': `${settings.transitionDuration}s`,
          '--atlas-playback-height': `${playbackHeight}px` } as CSSProperties}>
        <div className="atlas-stage" ref={stage}>
          <div ref={safeArea} className="atlas-safe-area" aria-hidden="true" />
          <div className="atlas-map-layer" ref={map} inert={Boolean(experience)}>
            <OrchestraMap height="100%" active={!experience} onExplore={enterExplore} navigation={navigation} onNavigate={navigateTo} composition={composition}
              artFor={artFor} connectActivity={connectMapActivity} onReady={setReady} pinned={pinned}
              pinDisabled={navigation.level !== 'orchestra' && !ensembleController.canPin(navigation)}
              onTogglePin={navigation.level !== 'orchestra' ? () => {
                if (pinnedEntry) setExiting(entries => [...entries, pinnedEntry])
                else setExiting(entries => entries.filter(entry => !sameNavigation(entry.group, navigation)))
                ensembleController.toggle(navigation)
              } : undefined} />
            {import.meta.env.DEV && onPreviewFrame && <div hidden data-editor-layout={JSON.stringify({
              stage: rects.stage, safe: rects.safe, focus: rects.padded, available: rects.available,
              ensemble: rects.ensemble, playback: { x: 0, y: height - playbackHeight, width, height: playbackHeight },
            })} />}
            {ready && (reserved || exiting.length > 0) && <PersonalEnsemble entries={ensemble} members={ensembleController.getSelectedInstrumentIds()} exiting={exiting}
              style={zoneStyle(rects.ensemble)} onExplore={navigateTo} tutti={<FullOrchestraLock />}
              onClear={() => {
                setExiting([])
                ensembleController.clear()
              }} />}
          </div>
          {experience && <ExploreScreen key={experience.instrumentId} experience={experience} />}
        </div>
        <footer ref={playback} className="atlas-transport" aria-label="Recording playback">
          {loadStatus === 'loading' && <span className="atlas-transport-status" role="status">Loading recording</span>}
          <PlaybackControls />
        </footer>
        {tune && guides && <CompositionGuides rects={rects} playbackHeight={playbackHeight} frame={frame} />}
        {tune && <CompositionTuner settings={settings} guides={guides} setGuides={setGuides}
          onChange={(key, value) => setSettings(previous => {
            const next = { ...previous, [key]: value }
            if (key === 'ensembleMinWidth') next.ensembleMaxWidth = Math.max(value, next.ensembleMaxWidth)
            if (key === 'ensembleMaxWidth') next.ensembleMinWidth = Math.min(value, next.ensembleMinWidth)
            return next
          })}
          onReset={() => setSettings(compositionDefaults)} />}
      </div>
    </div>
  )
}
