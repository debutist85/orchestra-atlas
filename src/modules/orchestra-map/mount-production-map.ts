import { navigateTo } from './navigation/navigation-store'
import { orchestraSceneConfig } from './config'
import { back } from './navigation/navigation'
import { navigationPath } from './navigation/navigation-path'
import type { Rect } from './composition/composition'
import type { OrchestraScene } from './rendering/OrchestraScene'
import { bindCompositionContent } from './CompositionContent'
import { bindFramingGuides, bindUIPlaceholders } from './diagnostics/debug-overlay'
import { bindIllustrations } from './illustrations/illustrations'
import { bindExploreTransition } from './explore-transition'
import { anchorPoint } from './art-direction/typography'
import { contentProjection } from './composition/protected-framing'
import type { MapFrame } from './composition/framing'
import type { MapInspection, MapLayout, MapMountOptions, ProductionRouteView } from './contracts'
import { mapSelection } from './navigation/selection'
import type { EnsembleController } from './ensemble/ensemble'

const config = { ...orchestraSceneConfig, showConductor: false }

export function mountProductionMap({
  ensembleHost, root, captions, explorer, calibration, content, title, artwork, host, placeholders, guides,
}: {
  ensembleHost: HTMLDivElement
  root: HTMLElement
  captions: HTMLDivElement
  explorer: HTMLDivElement
  calibration: HTMLDivElement | null
  content: HTMLDivElement
  title: HTMLHeadingElement
  artwork: HTMLDivElement
  host: HTMLDivElement
  placeholders: HTMLDivElement | null
  guides: SVGSVGElement | null
}, { connectRoute, exploration, registerCalibration, ensemble, onLayout, onCaption, setExperience, mounted, failed }: Pick<MapMountOptions, 'connectRoute' | 'exploration' | 'onCaption' | 'registerCalibration'> & {
  ensemble: EnsembleController
  onLayout: (layout: MapLayout) => void
  setExperience: (selection: MapInspection | undefined) => void
  mounted: (scene: OrchestraScene | null) => void
  failed: () => void
}) {
  let cancelled = false
  const resources: (() => void)[] = []
  const dispose = () => {
    for (const release of resources.splice(0).reverse()) release()
  }
  void import('./rendering/OrchestraScene').then(async ({ OrchestraScene }) => {
    const [tools, hitDebugTools, illustrationDebugTools, performanceTools] = import.meta.env.DEV && calibration
      ? await Promise.all([import('./diagnostics/camera-calibration'), import('./diagnostics/hit-region-debug'), import('./diagnostics/illustration-debug'), import('./diagnostics/navigation-performance')]) : []
    if (cancelled) return
    const session = tools && calibration ? tools.createCalibrationSession(message => {
      calibration?.querySelector('[data-camera-persistence]')?.replaceChildren(message)
    }) : undefined
    if (session) resources.push(() => session.dispose())
    const scene = new OrchestraScene(host, config, false, undefined, navigateTo,
      undefined, undefined, undefined, undefined, undefined, true)
    resources.push(() => scene.dispose())
    mounted(scene)
    resources.push(() => mounted(null))
    const illustrations = bindIllustrations(artwork)
    resources.push(() => illustrations.dispose())
    const monitor = import.meta.env.DEV && artwork?.parentElement
      ? performanceTools?.bindNavigationPerformance(artwork.parentElement, settings => {
        const map = artwork?.parentElement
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
    if (monitor) resources.push(() => monitor.dispose())
    scene.setMapIllustrationIntent(illustrations.intent)
    const block = bindCompositionContent(content, () => scene.refreshMapCaptionFrame(), ensemble, exploration, onCaption)
    resources.push(() => block.dispose())
    scene.setMapCaptionMeasurement(block.measure)
    const heading = title
    let opacity = heading.hidden ? 0 : 1
    let fromOpacity = opacity
    let targetOpacity = opacity
    let previousProgress = 1
    let lastTitleFrame: MapFrame | undefined
    const panel = ensembleHost.firstElementChild as HTMLElement
    let panelBounds: Rect | undefined
    let panelPortrait = false
    const resizePanel = new ResizeObserver(([entry]) => {
      const size = entry.borderBoxSize[0]
      // Landscape width is assigned by the frame. Feeding it back as a
      // measured minimum would carry the last viewport's reservation forward.
      if (!panelBounds || !size || !panelPortrait) return
      scene.setMapEnsembleExtent(true, size.blockSize)
    })
    resizePanel.observe(panel)
    resources.push(() => resizePanel.disconnect())
    const publishLayout = (frame: MapFrame) => {
      const rect = ({ x, y, width, height }: Rect) => ({ left: x, top: y, width, height })
      const caption = frame.navigation.level === 'orchestra' ? undefined : contentProjection(frame, {
        x: frame.position[0], y: frame.position[1], z: frame.position[2],
      })
      const attachment = caption && anchorPoint({ x: 0, y: 0, width: 1, height: 1 }, caption.content.elementPoint)
      onLayout({ selection: frame.navigation, viewport: rect(frame.viewport), safeArea: rect(frame.safe),
        ensemble: rect(frame.ensemble), playback: rect(frame.playback),
        captionAnchor: caption && attachment && { x: caption.x, y: caption.y, alignX: attachment.x, alignY: attachment.y } })
    }
    if (onCaption) scene.setContextualMapLayout(publishLayout)
    let lastLayoutFrame: MapFrame | undefined
    scene.setMapArtwork((frame, position, travelProgress) => {
      if (frame !== lastLayoutFrame) {
        lastLayoutFrame = frame
        const { ensemble, viewport, playback } = frame
        const portrait = viewport.width <= viewport.height
        // The portrait panel measures its natural height against a cap
        // independent of the last measurement, so content can also shrink.
        const panelTop = portrait ? ensemble.y : viewport.y
        const panelHeight = portrait ? (playback.y - ensemble.y) * .27 : viewport.height
        if (!panelBounds || panelBounds.x !== ensemble.x || panelBounds.y !== panelTop
          || panelBounds.width !== ensemble.width || panelBounds.height !== panelHeight || panelPortrait !== portrait) {
          panelBounds = { ...ensemble, y: panelTop, height: panelHeight }
          panelPortrait = portrait
          ensembleHost.dataset.orientation = portrait ? 'portrait' : 'landscape'
          ensembleHost.dataset.ready = ''
          Object.assign(ensembleHost.style, {
            left: `${ensemble.x}px`, top: `${panelTop}px`,
            width: `${ensemble.width}px`, height: `${panelHeight}px`,
          })
        }
        publishLayout(frame)
      }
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
    const transition = bindExploreTransition(root, host, captions, explorer, ensembleHost, scene)
    resources.push(() => transition.dispose())
    let exploring = false
    let handoff = 0
    let focusFrame = 0
    resources.push(() => cancelAnimationFrame(focusFrame))
    const showExperience = (open: boolean, instant: boolean, restoreFocus = true) => {
      const selection = mapSelection.getSnapshot()
      if (open && (!exploration?.render || selection.level !== 'instrument')) return
      cancelAnimationFrame(focusFrame)
      exploring = open
      ensembleHost.setAttribute('data-handoff', '')
      if (onCaption) content.inert = true
      const request = ++handoff
      const onSettled = () => {
        if (onCaption) content.inert = false
        if (open) exploration?.settled?.()
        else {
          setExperience(undefined)
          ensembleHost.removeAttribute('data-handoff')
          if (restoreFocus) {
            const focusExplore = () => content.querySelector<HTMLElement>('[aria-label^="Explore "]')?.focus({ preventScroll: true })
            if (onCaption) focusFrame = requestAnimationFrame(focusExplore)
            else focusExplore()
          }
        }
      }
      if (open && selection.level === 'instrument') {
        transition.prepare(instant)
        setExperience({
          selection,
          ready: () => {
            if (request === handoff && !cancelled) transition.transition(true, instant, onSettled, exploration?.placeCaption)
          },
          failed: () => {
            if (request === handoff && !cancelled) transition.showFailure()
          },
        })
      } else {
        transition.transition(false, instant, onSettled)
      }
    }
    let controls: ReturnType<NonNullable<typeof tools>['bindCameraCalibration']> | undefined
    const view: ProductionRouteView = {
      beforeSelection(navigation, previous) {
        if (import.meta.env.DEV && monitor) {
          monitor.navigate(navigationPath(previous), navigationPath(navigation), monitor.recording ? illustrations.readiness(navigation) : null)
        }
        controls?.beforeNavigation()
      },
      selection: navigation => scene.setNavigation(navigation),
      experience: showExperience,
      returning: () => root.hasAttribute('data-exploring'),
    }
    if (connectRoute) resources.push(connectRoute(view))
    else {
      view.selection(mapSelection.getSnapshot())
      resources.push(mapSelection.subscribe((next, previous) => {
        view.beforeSelection(next, previous)
        view.selection(next)
      }))
    }
    let onKey: ((event: KeyboardEvent) => void) | undefined
    let showCalibrationGuides: ((active: boolean) => void) | undefined
    const hitDebug = import.meta.env.DEV ? hitDebugTools?.bindHitRegionDebug(host, scene, config) : undefined
    const illustrationDebug = import.meta.env.DEV && artwork?.parentElement
      ? illustrationDebugTools?.bindIllustrationDebug(artwork.parentElement, illustrations) : undefined
    if (hitDebug) resources.push(() => hitDebug.dispose())
    if (illustrationDebug) resources.push(() => illustrationDebug.dispose())
    if (import.meta.env.DEV && guides && placeholders) {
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
      onKey = event => {
        if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return
        if (event.key === 'Escape' && !event.defaultPrevented && !exploring) navigateTo(back(mapSelection.getSnapshot()))
        const key = event.key.toLowerCase()
        if ((key === 'h' || key === 'i' || key === 'm') && !event.defaultPrevented && !exploring) {
          if (!(event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]'))) {
            if (key === 'h') hitDebug?.toggle()
            else if (key === 'i') illustrationDebug?.toggle()
            else monitor?.toggle()
          }
          return
        }
        if (event.defaultPrevented || (key !== 'd' && key !== 'u')) return
        if (key === 'd') guidesOn = !guidesOn
        else ui.toggleAttribute('data-hidden')
        updateDebug()
      }
      window.addEventListener('keydown', onKey)
      const listener = onKey
      resources.push(() => window.removeEventListener('keydown', listener))
    }
    if (tools && session && calibration) {
      controls = tools.bindCameraCalibration(scene, host, calibration, session, content, block.invalidate, showCalibrationGuides, Boolean(registerCalibration))
    }
    if (controls) {
      registerCalibration?.(controls)
      resources.push(() => {
        registerCalibration?.(null)
        controls?.dispose()
      })
    }
  }).catch(() => {
    dispose()
    if (!cancelled) failed()
  })
  return () => { cancelled = true; dispose() }
}
