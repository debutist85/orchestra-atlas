import { useLayoutEffect, useRef, useState } from 'react'
import { navigateTo, useNavigationStore } from '../../../store/navigation-store'
import { orchestraSceneConfig } from '../config'
import { back, sameNavigation } from '../utils/navigation'
import { historyMode, navigationPath, parseNavigationPath } from '../utils/navigation-path'
import { bindFramingGuides, bindUIPlaceholders } from './debug-overlay'
import './production-map.css'

const config = { ...orchestraSceneConfig, showConductor: false }

export default function ProductionMap() {
  const host = useRef<HTMLDivElement>(null)
  const placeholders = useRef<HTMLDivElement>(null)
  const guides = useRef<SVGSVGElement>(null)
  const [failed, setFailed] = useState(false)

  useLayoutEffect(() => {
    let cancelled = false
    let cleanup: (() => void) | undefined
    void import('../three/OrchestraScene').then(({ OrchestraScene }) => {
      if (cancelled) return
      const scene = new OrchestraScene(host.current!, config, false, undefined, navigateTo,
        undefined, undefined, undefined, undefined, undefined, true)
      const restoreLocation = () => navigateTo(parseNavigationPath(location.pathname).navigation)
      restoreLocation()
      scene.setNavigation(useNavigationStore.getState().navigation)
      let restoring = false
      const onPopState = () => {
        restoring = true
        restoreLocation()
        restoring = false
      }
      const unsubscribe = useNavigationStore.subscribe(({ navigation }, previous) => {
        if (sameNavigation(navigation, previous.navigation)) return
        scene.setNavigation(navigation)
        if (restoring) return
        const next = navigationPath(navigation) + location.search + location.hash
        const mode = historyMode(previous.navigation, navigation)
        if (mode === 'push') history.pushState(null, '', next)
        if (mode === 'replace') history.replaceState(null, '', next)
      })
      window.addEventListener('popstate', onPopState)
      let onKey: ((event: KeyboardEvent) => void) | undefined
      if (import.meta.env.DEV && guides.current && placeholders.current) {
        const overlay = guides.current
        const ui = placeholders.current
        const draw = bindFramingGuides(overlay)
        const drawUI = bindUIPlaceholders(ui)
        onKey = event => {
          if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return
          if (event.key === 'Escape') navigateTo(back(useNavigationStore.getState().navigation))
          const key = event.key.toLowerCase()
          if (key !== 'd' && key !== 'u') return
          const layer = key === 'd' ? overlay : ui
          layer.toggleAttribute('data-hidden')
          const showGuides = !overlay.hasAttribute('data-hidden')
          const showUI = !ui.hasAttribute('data-hidden')
          scene.setMapDebug(showGuides || showUI ? (frame, position) => {
            if (showGuides) draw(frame, position)
            if (showUI) drawUI(frame)
          } : undefined)
        }
        window.addEventListener('keydown', onKey)
      }
      cleanup = () => {
        unsubscribe()
        window.removeEventListener('popstate', onPopState)
        if (onKey) window.removeEventListener('keydown', onKey)
        scene.dispose()
      }
    }).catch(() => { if (!cancelled) setFailed(true) })
    return () => { cancelled = true; cleanup?.() }
  }, [])

  return <main className="production-orchestra-map" aria-label="Orchestra map">
    <div ref={host} className="production-orchestra-map__canvas" />
    {failed && <p role="status">The orchestra map could not be displayed.</p>}
    {import.meta.env.DEV && <svg ref={guides} className="production-orchestra-map__guides" data-hidden="" aria-hidden="true">
      <rect stroke="#aaa" />
      <rect stroke="#73aaff" strokeDasharray="6 4" />
      <rect stroke="#75df9c" strokeDasharray="6 4" />
      <rect stroke="#f3bd68" strokeDasharray="6 4" />
      <rect stroke="#c197e8" strokeDasharray="4 4" />
      <rect stroke="#c197e8" strokeDasharray="4 4" />
      <path data-playback-outline stroke="#e9a1ad" strokeDasharray="4 4" />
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
