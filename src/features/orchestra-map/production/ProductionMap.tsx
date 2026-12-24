import { useExperienceStore } from '../../../store/experience-store'
import { instrumentExperience } from '../../instrument-explorer/content/explorable-instruments'
import { bindCompositionContent } from './CompositionContent'
import { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react'
import { navigateTo, useNavigationStore } from '../../../store/navigation-store'
import { OrchestraTitle } from '../components/OrchestraTitle'
import { orchestraSceneConfig } from '../config'
import { back, sameNavigation } from '../utils/navigation'
import { historyMode, navigationPath, parseNavigationPath } from '../utils/navigation-path'
import { bindFramingGuides, bindUIPlaceholders } from './debug-overlay'
import { bindIllustrations } from './illustrations'
import type { MapFrame } from './framing'
import './production-map.css'

const ExploreScreen = lazy(() => import('../../atlas-composition/ExploreScreen'))

const config = { ...orchestraSceneConfig, showConductor: false }

export default function ProductionMap() {
  const calibration = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const navigation = useNavigationStore(state => state.navigation)
  const title = useRef<HTMLHeadingElement>(null)
  const initiallyHideTitle = useRef(navigation.level !== 'orchestra').current
  const exploring = useExperienceStore(state => state.experienceMode === 'explore')
  const experience = exploring ? instrumentExperience(navigation) : undefined
  const artwork = useRef<HTMLDivElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const placeholders = useRef<HTMLDivElement>(null)
  const guides = useRef<SVGSVGElement>(null)
  const [failed, setFailed] = useState(false)

  useLayoutEffect(() => {
    let cancelled = false
    let cleanup: (() => void) | undefined
    void import('../three/OrchestraScene').then(async ({ OrchestraScene }) => {
      const [tools, hitDebugTools, illustrationDebugTools, performanceTools] = import.meta.env.DEV && calibration.current
        ? await Promise.all([import('./camera-calibration'), import('./hit-region-debug'), import('./illustration-debug'), import('./navigation-performance')]) : []
      if (cancelled) return
      const session = tools && calibration.current ? tools.createCalibrationSession(message => {
        calibration.current?.querySelector('[data-camera-persistence]')?.replaceChildren(message)
      }) : undefined
      let scene: InstanceType<typeof OrchestraScene>
      try {
        scene = new OrchestraScene(host.current!, config, false, undefined, navigateTo,
        undefined, undefined, undefined, undefined, undefined, true)
      } catch (error) { session?.dispose(); throw error }
      const illustrations = bindIllustrations(artwork.current!)
      const monitor = import.meta.env.DEV && artwork.current?.parentElement
        ? performanceTools?.bindNavigationPerformance(artwork.current.parentElement, settings => {
          const map = artwork.current?.parentElement
          if (!map) return
          map.dataset.auditIllustrations = settings.illustrations
          map.toggleAttribute('data-audit-no-masks', !settings.masks)
          map.toggleAttribute('data-audit-no-tint', !settings.tint)
          map.toggleAttribute('data-audit-no-captions', !settings.captions)
          illustrations.setIsolation(settings)
          scene.setMapRenderIsolation(settings.bloom, settings.idle)
        }, illustrations.setObserver, listener => {
          scene.setMapCadenceObserver(listener)
          illustrations.setCadenceObserver(listener)
        }, illustrations.setExperiment) : undefined
      scene.setMapIllustrationIntent(illustrations.intent)
      const block = bindCompositionContent(content.current!, () => scene.refreshMapCaptionFrame())
      scene.setMapCaptionMeasurement(block.measure)
      const heading = title.current!
      let opacity = heading.hidden ? 0 : 1
      let fromOpacity = opacity
      let targetOpacity = opacity
      let previousProgress = 1
      let lastTitleFrame: MapFrame | undefined
      scene.setMapArtwork((frame, position, travelProgress) => {
        if (frame !== lastTitleFrame && frame.navigation.level === 'orchestra' && frame.viewport.width <= frame.viewport.height) {
          const ensembleBottom = frame.ensemble.y + frame.ensemble.height
          const gap = Math.max(0, frame.bounds.y - ensembleBottom)
          heading.style.setProperty('--portrait-title-center', `${ensembleBottom + gap / 2}px`)
          // The two legacy lines occupy just under 1.6em together.
          heading.style.setProperty('--portrait-title-size', `${gap / 1.6}px`)
          lastTitleFrame = frame
        }
        const target = frame.navigation.level === 'orchestra' ? 1 : 0
        if (target !== targetOpacity || travelProgress < previousProgress) fromOpacity = opacity
        targetOpacity = target
        previousProgress = travelProgress
        const nextOpacity = fromOpacity + (target - fromOpacity) * travelProgress
        if (nextOpacity !== opacity) {
          opacity = nextOpacity
          heading.style.opacity = String(opacity)
          heading.hidden = opacity === 0
        }
        if (import.meta.env.DEV && monitor?.enabled) {
          const start = performance.now()
          illustrations.draw(frame, position, travelProgress)
          const captionStart = performance.now()
          block.draw(frame, position, travelProgress)
          const end = performance.now()
          monitor.record(navigationPath(frame.navigation), travelProgress, end, captionStart - start, end - captionStart)
        } else {
          illustrations.draw(frame, position, travelProgress)
          block.draw(frame, position, travelProgress)
        }
      })
      const restoreLocation = () => {
        const { navigation, rest } = parseNavigationPath(location.pathname)
        navigateTo(navigation)
        const state = useExperienceStore.getState()
        if (rest[0] !== 'explore' || !state.enterExplore()) state.exitExplore()
      }
      restoreLocation()
      scene.setNavigation(useNavigationStore.getState().navigation)
      let restoring = false
      const onPopState = () => {
        restoring = true
        restoreLocation()
        restoring = false
      }
      let controls: ReturnType<NonNullable<typeof tools>['bindCameraCalibration']> | undefined
      const unsubscribe = useNavigationStore.subscribe(({ navigation }, previous) => {
        if (sameNavigation(navigation, previous.navigation)) return
        if (import.meta.env.DEV && monitor) {
          monitor.navigate(navigationPath(previous.navigation), navigationPath(navigation), monitor.recording ? illustrations.readiness(navigation) : null)
        }
        controls?.beforeNavigation()
        useExperienceStore.getState().exitExplore()
        scene.setNavigation(navigation)
        if (restoring) return
        const next = navigationPath(navigation) + location.search + location.hash
        const mode = historyMode(previous.navigation, navigation)
        if (mode === 'push') history.pushState(null, '', next)
        if (mode === 'replace') history.replaceState(null, '', next)
      })
      const unsubscribeExplore = useExperienceStore.subscribe((state, previous) => {
        if (state.experienceMode === previous.experienceMode) return
        const open = state.experienceMode === 'explore'
        scene.setActive(!open)
        if (restoring) return
        const path = navigationPath(useNavigationStore.getState().navigation) + (open ? '/explore' : '') + location.search + location.hash
        if (open) history.pushState(null, '', path)
        else history.replaceState(null, '', path)
        if (!open) content.current?.querySelector<HTMLElement>('[aria-label^="Explore "]')?.focus()
      })
      if (useExperienceStore.getState().experienceMode === 'explore') scene.setActive(false)
      window.addEventListener('popstate', onPopState)
      let onKey: ((event: KeyboardEvent) => void) | undefined
      let showCalibrationGuides: ((active: boolean) => void) | undefined
      const hitDebug = import.meta.env.DEV ? hitDebugTools?.bindHitRegionDebug(host.current!, scene, config) : undefined
      const illustrationDebug = import.meta.env.DEV && artwork.current?.parentElement
        ? illustrationDebugTools?.bindIllustrationDebug(artwork.current.parentElement, illustrations) : undefined
      if (import.meta.env.DEV && guides.current && placeholders.current) {
        const overlay = guides.current
        const ui = placeholders.current
        const draw = bindFramingGuides(overlay)
        const drawUI = bindUIPlaceholders(ui)
        let guidesOn = false
        let calibrating = false
        const updateDebug = () => {
          const showGuides = guidesOn || calibrating
          const showUI = !ui.hasAttribute('data-hidden')
          overlay.toggleAttribute('data-hidden', !showGuides)
          scene.setMapDebug(showGuides || showUI ? (frame, position) => {
            if (showGuides) draw(frame, position)
            if (showUI) drawUI(frame)
          } : undefined)
        }
        showCalibrationGuides = active => { calibrating = active; updateDebug() }
        onKey = event => {
          if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return
          if (event.key === 'Escape' && !event.defaultPrevented && useExperienceStore.getState().experienceMode === 'map') navigateTo(back(useNavigationStore.getState().navigation))
          const key = event.key.toLowerCase()
          if ((key === 'h' || key === 'i' || key === 'm') && !event.defaultPrevented && useExperienceStore.getState().experienceMode === 'map') {
            if (!(event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]'))) {
              if (key === 'h') hitDebug?.toggle()
              else if (key === 'i') illustrationDebug?.toggle()
              else monitor?.toggle()
            }
            return
          }
          if (key !== 'd' && key !== 'u') return
          if (key === 'd') guidesOn = !guidesOn
          else ui.toggleAttribute('data-hidden')
          updateDebug()
        }
        window.addEventListener('keydown', onKey)
      }
      if (tools && session && calibration.current) {
        controls = tools.bindCameraCalibration(scene, host.current!, calibration.current, session, content.current!, block.invalidate, showCalibrationGuides)
      }
      cleanup = () => {
        monitor?.dispose()
        illustrationDebug?.dispose()
        hitDebug?.dispose()
        controls?.dispose()
        session?.dispose()
        unsubscribe()
        unsubscribeExplore()
        block.dispose()
        window.removeEventListener('popstate', onPopState)
        if (onKey) window.removeEventListener('keydown', onKey)
        scene.dispose()
        illustrations.dispose()
      }
    }).catch(() => { if (!cancelled) setFailed(true) })
    return () => { cancelled = true; cleanup?.() }
  }, [])

  return <main className="production-orchestra-map" aria-label="Orchestra map">
    <div ref={artwork} className="production-orchestra-artwork" aria-hidden="true" />
    <div ref={host} className="production-orchestra-map__canvas" inert={Boolean(experience)} />
    <div ref={content} className="production-map-content" inert={Boolean(experience)} hidden />
    <h1 ref={title} className="production-orchestra-map__title" hidden={initiallyHideTitle}
      aria-hidden={navigation.level !== 'orchestra'}><OrchestraTitle /></h1>
    {experience && <Suspense fallback={null}><ExploreScreen key={experience.instrumentId} experience={experience} /></Suspense>}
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
      <path data-playback-outline stroke="#e9a1ad" strokeDasharray="4 4" />
      <path data-protected-bounds stroke="#fff1bc" strokeDasharray="2 4" />
      <text data-framing-constraint x="50%" y="100%" dy="-12" textAnchor="middle" fill="#ffb5af" />
      <path data-camera-target stroke="#fff" />
    </svg>}
    {import.meta.env.DEV && <div ref={placeholders} className="map-debug-ui" data-hidden="" aria-hidden="true">
      <div data-placeholder="ensemble">
        <span>Personal Ensemble</span>
        <span className="map-debug-ui__miniature">• • •</span>
      </div>
      <div data-placeholder="playback"><span>▶</span><span>0:00</span><i /><span>3:00</span></div>
    </div>}
  </main>
}
