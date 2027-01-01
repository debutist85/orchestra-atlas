import { useImperativeHandle, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode, type Ref } from 'react'
import { createEnsembleController, type EnsembleController } from './ensemble/ensemble'
import { OrchestraTitle } from './components/OrchestraTitle'
import type { OrchestraScene } from './rendering/OrchestraScene'
import type { MapInspection, MapMountOptions } from './contracts'
import { mountProductionMap } from './mount-production-map'
import { mapSelection } from './navigation/selection'
import { PersonalEnsemble } from './ensemble/PersonalEnsemble'
import { createMiniatureIllumination } from './ensemble/miniature-illumination'
import './production-map.css'
import './components/conductor-invitation.css'

function syncConductor(element: HTMLDivElement | null, current: OrchestraScene | null, enabled: boolean) {
  if (!element || !current) return
  if (!enabled) {
    element.inert = true
    element.removeAttribute('data-settled')
    current.setMapConductor()
    return
  }
  let previousX: number, previousY: number, previousDiameter: number
  current.setMapConductor((x, y, diameter, settled) => {
    if (x !== previousX || y !== previousY || diameter !== previousDiameter) {
      element.style.setProperty('--conductor-x', `${x}px`)
      element.style.setProperty('--conductor-y', `${y}px`)
      element.style.setProperty('--conductor-diameter', `${diameter}px`)
      previousX = x
      previousY = y
      previousDiameter = diameter
    }
    if (element.inert === settled) {
      element.inert = !settled
      element.toggleAttribute('data-settled', settled)
    }
  })
}

export type ProductionMapHandle = { refreshActivity: () => void }

export default function ProductionMap({ connectRoute, exploration, registerCalibration, activitySource, onLayout, onCaption, safeInsets, playbackHeight, playbackIntroduction, embedded, onStartupStatus, ensemble: suppliedEnsemble, ensembleVisible = true, tutti, onEmptyCanvas, ref }: MapMountOptions & {
  embedded?: boolean
  onStartupStatus?: (status: 'ready' | 'error') => void
  ensemble?: EnsembleController
  ensembleVisible?: boolean
  tutti?: ReactNode
  ref?: Ref<ProductionMapHandle>
}) {
  const [ensemble] = useState(() => suppliedEnsemble ?? createEnsembleController())
  const entries = useSyncExternalStore(ensemble.subscribe, ensemble.getSnapshot)
  const ensembleHost = useRef<HTMLDivElement>(null)
  const root = useRef<HTMLElement>(null)
  const captions = useRef<HTMLDivElement>(null)
  const explorer = useRef<HTMLDivElement>(null)
  const [experience, setExperience] = useState<MapInspection>()
  const calibration = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const navigation = useSyncExternalStore(mapSelection.subscribe, mapSelection.getSnapshot)
  const title = useRef<HTMLHeadingElement>(null)
  const initiallyHideTitle = useRef(navigation.level !== 'orchestra').current
  const artwork = useRef<HTMLDivElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const placeholders = useRef<HTMLDivElement>(null)
  const guides = useRef<SVGSVGElement>(null)
  const [failed, setFailed] = useState(false)
  const conductor = useRef<HTMLDivElement>(null)
  const showInvitation = Boolean(playbackIntroduction && playbackIntroduction.phase !== 'complete')

  const scene = useRef<OrchestraScene>(null)
  const [miniatureIllumination] = useState(createMiniatureIllumination)
  const ensembleRevealed = useRef(true)
  const inputs = useRef({ activitySource, onLayout, showInvitation, ensembleVisible })
  useLayoutEffect(() => {
    inputs.current = { activitySource, onLayout, showInvitation, ensembleVisible }
  }, [activitySource, onLayout, showInvitation, ensembleVisible])
  useLayoutEffect(() => {
    syncConductor(conductor.current, scene.current, showInvitation)
  }, [showInvitation])
  useLayoutEffect(() => {
    scene.current?.setActivitySource(activitySource ?? null, miniatureIllumination.present)
  }, [activitySource, miniatureIllumination])
  useLayoutEffect(() => {
    if (!ensembleVisible) scene.current?.cancelEnsembleGestures()
    miniatureIllumination.setVisible(ensembleVisible && ensembleRevealed.current)
  }, [ensembleVisible, miniatureIllumination])
  useLayoutEffect(() => {
    if (activitySource && ensembleVisible && entries.length) scene.current?.refreshActivity()
  }, [activitySource, ensembleVisible, entries])
  useImperativeHandle(ref, () => ({ refreshActivity: () => scene.current?.refreshActivity() }), [])
  useLayoutEffect(() => {
    scene.current?.refreshMapConstraints()
  }, [safeInsets?.left, safeInsets?.right, safeInsets?.top, safeInsets?.bottom, playbackHeight])

  useLayoutEffect(() => mountProductionMap({
    ensembleHost: ensembleHost.current!, root: root.current!, captions: captions.current!, explorer: explorer.current!,
    calibration: calibration.current, content: content.current!, title: title.current!,
    artwork: artwork.current!, host: host.current!, placeholders: placeholders.current, guides: guides.current,
  }, {
    connectRoute, exploration, registerCalibration, ensemble, setExperience, onCaption,
    onLayout: layout => inputs.current.onLayout?.(layout),
    onEmptyCanvas,
    onEnsembleVisibility: visible => {
      ensembleRevealed.current = visible
      miniatureIllumination.setVisible(visible && inputs.current.ensembleVisible)
    },
    mounted: next => {
      scene.current = next
      ensembleRevealed.current = true
      miniatureIllumination.setVisible(inputs.current.ensembleVisible)
      next?.setActivitySource(inputs.current.activitySource ?? null, miniatureIllumination.present)
      syncConductor(conductor.current, next, inputs.current.showInvitation)
    },
    ready: () => onStartupStatus?.('ready'),
    failed: () => { setFailed(true); onStartupStatus?.('error') },
  }), [connectRoute, exploration, registerCalibration, ensemble, onCaption, miniatureIllumination, onStartupStatus, onEmptyCanvas])

  const style = {
    ...safeInsets && Object.fromEntries(Object.entries(safeInsets)
      .map(([edge, value]) => [`--map-safe-${edge}`, `${value}px`])),
    '--map-playback-height': playbackHeight === undefined ? undefined : `${playbackHeight}px`,
  } as CSSProperties

  const contentHost = <div ref={content} className="production-map-content" hidden />
  return <main ref={root} className="production-orchestra-map" data-embedded={embedded || undefined} aria-label="Orchestra map">
    <div ref={artwork} className="production-orchestra-artwork" aria-hidden="true" />
    <div ref={host} style={style} className="production-orchestra-map__canvas" />
    {playbackIntroduction && <div ref={conductor} className="conductor-invitation" inert
      data-phase={playbackIntroduction.phase} data-overview={navigation.level === 'orchestra' || undefined}>
      <button type="button" className="conductor-invitation__play" aria-labelledby="conductor-invitation-label"
        aria-disabled={playbackIntroduction.phase === 'pending' || undefined}
        onClick={event => playbackIntroduction.play(event.currentTarget)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4v16l13-8z" /></svg>
      </button>
      <span id="conductor-invitation-label" className="conductor-invitation__label" aria-live="polite">
        {playbackIntroduction.phase === 'pending' ? 'Loading recording' :
          playbackIntroduction.phase === 'retry' ? 'Retry orchestra playback' : 'Play the orchestra'}
      </span>
    </div>}
    <div ref={captions} className="production-orchestra-map__captions">
      {!onCaption && contentHost}
      <h1 ref={title} className="production-orchestra-map__title" hidden={initiallyHideTitle}
        aria-hidden={navigation.level !== 'orchestra'}><OrchestraTitle /></h1>
    </div>
    {onCaption && <div className="production-map-caption-slot">{contentHost}</div>}
    <div ref={ensembleHost} className="production-map-ensemble" inert={!ensembleVisible}
      data-hidden={!ensembleVisible || undefined}>
      <PersonalEnsemble entries={entries} members={ensemble.getSelectedInstrumentIds()} exiting={[]} onExplore={mapSelection.navigate}
        attachMiniature={activitySource ? miniatureIllumination.attach : undefined}
        tutti={tutti} onClear={() => {
          scene.current?.cancelEnsembleGestures()
          ensemble.clear()
        }} />
    </div>
    <div ref={explorer} className="production-orchestra-map__explorer">
      {experience && exploration?.render?.(experience)}
    </div>
    {import.meta.env.DEV && <div ref={calibration} className="map-camera-calibration" hidden>
      <output data-camera-readout />
      <span>C toggle · P preview · R reset · E copy · Shift+E download · Shift+R reset all</span>
      <span data-camera-persistence />
      <span role="status" data-camera-status />
      <textarea hidden readOnly aria-label="Exported camera JSON" rows={10} />
    </div>}
    {failed && <p role="status">The orchestra map could not be displayed.</p>}
    {import.meta.env.DEV && <svg ref={guides} className="production-orchestra-map__guides" data-hidden="" aria-hidden="true">
      <rect stroke="#aaa" />
      <rect stroke="#73aaff" strokeDasharray="6 4" />
      {/* Zero-padding frames can share edges with the viewport and reserved areas. */}
      <rect stroke="#75df9c" strokeWidth="4" strokeDasharray="6 4" />
      <rect stroke="#f3bd68" strokeDasharray="6 4" />
      <rect stroke="#c197e8" strokeDasharray="4 4" />
      <rect stroke="#c197e8" strokeDasharray="4 4" />
      <path data-landscape-available stroke="#a8d1d1" strokeDasharray="3 5" />
      <path data-viewport-center stroke="#a8d1d1" />
      <text data-landscape-framing x="12" y="100%" dy="-48" fill="#a8d1d1" />
      <path data-portrait-available stroke="#a8d1d1" strokeDasharray="3 5" />
      <path data-portrait-surplus stroke="#a8d1d1" />
      <text data-portrait-framing x="12" y="100%" dy="-48" fill="#a8d1d1" />
      <path data-playback-outline stroke="#e9a1ad" strokeDasharray="4 4" />
      <path data-protected-bounds stroke="#fff1bc" strokeDasharray="2 4" />
      <text data-framing-constraint x="50%" y="100%" dy="-12" textAnchor="middle" fill="#ffb5af" />
      <path data-caption-authored stroke="#ffbf9e" strokeDasharray="3 4" />
      <path data-caption-adapted stroke="#f4a8c6" />
      <path data-caption-displacement stroke="#f4a8c6" strokeDasharray="2 3" />
      <text data-framing-correction x="12" y="100%" dy="-30" fill="#f4a8c6" />
      <path data-camera-target stroke="#fff" />
    </svg>}
    {import.meta.env.DEV && <div ref={placeholders} className="map-debug-ui" data-hidden="" aria-hidden="true">
      <div data-placeholder="ensemble">
        <span className="map-debug-ui__miniature">• • •</span>
      </div>
      <div data-placeholder="playback"><span>▶</span><span>0:00</span><i /><span>3:00</span></div>
    </div>}
  </main>
}
