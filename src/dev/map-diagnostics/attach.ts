import { registerMapDiagnostics } from '../../modules/orchestra-map/diagnostic-attachment'
import { back } from '../../modules/orchestra-map/navigation/navigation'
import { navigateTo } from '../../modules/orchestra-map/navigation/navigation-store'
import { navigationPath } from '../../modules/orchestra-map/navigation/navigation-path'
import { mapSelection } from '../../modules/orchestra-map/navigation/selection'
import { orchestraSceneConfig } from '../../modules/orchestra-map/config'
import { bindCameraCalibration, createCalibrationSession } from './camera-calibration'
import { bindHitRegionDebug } from './hit-region-debug'
import { bindIllustrationDebug } from './illustration-debug'
import { bindNavigationPerformance } from './navigation-performance'
import { bindFramingGuides, bindUIPlaceholders } from './debug-overlay'
import './map-guides.css'

registerMapDiagnostics(({ root, host, content, calibration, guides, placeholders, scene, illustrations, isExploring,
  invalidateCaption, registerCalibration }) => {
  const resources: (() => void)[] = []
  const session = calibration && createCalibrationSession(message => {
    calibration.querySelector('[data-camera-persistence]')?.replaceChildren(message)
  })
  if (session) resources.push(() => session.dispose())
  const monitor = bindNavigationPerformance(root, settings => {
    root.dataset.auditIllustrations = settings.illustrations
    root.toggleAttribute('data-audit-no-masks', !settings.masks)
    root.toggleAttribute('data-audit-no-tint', !settings.tint)
    root.toggleAttribute('data-audit-no-captions', !settings.captions)
    illustrations.setIsolation(settings)
    scene.setMapRenderIsolation(settings.bloom, settings.idle)
  }, illustrations.setObserver, listener => {
    scene.setMapCadenceObserver(listener)
    illustrations.setCadenceObserver(listener)
  }, illustrations.setExperiment)
  resources.push(() => monitor.dispose())
  let beforeNavigation: (() => void) | undefined
  let showCalibrationGuides: ((active: boolean) => void) | undefined
  const hitDebug = bindHitRegionDebug(host, scene, { ...orchestraSceneConfig, showConductor: false })
  const illustrationDebug = bindIllustrationDebug(root, illustrations)
  resources.push(() => hitDebug.dispose(), () => illustrationDebug.dispose())
  if (guides && placeholders) {
    const overlay = guides
    const ui = placeholders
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
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return
      if (event.key === 'Escape' && !event.defaultPrevented && !isExploring()) navigateTo(back(mapSelection.getSnapshot()))
      const key = event.key.toLowerCase()
      if ((key === 'h' || key === 'i' || key === 'm') && !event.defaultPrevented && !isExploring()) {
        if (!(event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]'))) {
          if (key === 'h') hitDebug.toggle()
          else if (key === 'i') illustrationDebug.toggle()
          else monitor.toggle()
        }
        return
      }
      if (event.defaultPrevented || (key !== 'd' && key !== 'u')) return
      if (key === 'd') guidesOn = !guidesOn
      else ui.toggleAttribute('data-hidden')
      updateDebug()
    }
    window.addEventListener('keydown', onKey)
    resources.push(() => window.removeEventListener('keydown', onKey))
  }
  if (calibration && session) {
    const controls = bindCameraCalibration(scene, host, calibration, session, content, invalidateCaption, showCalibrationGuides, Boolean(registerCalibration))
    registerCalibration?.(controls)
    resources.push(() => { registerCalibration?.(null); controls.dispose() })
    beforeNavigation = controls.beforeNavigation
  }
  return {
    beforeSelection(navigation, previous) {
      monitor.navigate(navigationPath(previous), navigationPath(navigation), monitor.recording ? illustrations.readiness(navigation) : null)
      beforeNavigation?.()
    },
    draw(frame, position, travelProgress, artwork, caption) {
      if (monitor.enabled) {
        const start = performance.now()
        artwork(frame, position, travelProgress)
        const captionStart = performance.now()
        caption(frame, position, travelProgress)
        const end = performance.now()
        monitor.record(navigationPath(frame.navigation), travelProgress, end, captionStart - start, end - captionStart)
      } else {
        artwork(frame, position, travelProgress)
        caption(frame, position, travelProgress)
      }
    },
    dispose() {
      for (const release of resources.splice(0).reverse()) release()
    },
  }
})
