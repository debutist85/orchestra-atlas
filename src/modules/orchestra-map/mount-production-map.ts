import { startupMark } from '../../shared/utilities/startup-observation'
import { lifecycleObservation, modelObservation } from '../../shared/utilities/model-observation'
import { navigateTo } from './navigation/navigation-store'
import { orchestraSceneConfig } from './config'
import type { Rect } from './composition/composition'
import type { OrchestraScene } from './rendering/OrchestraScene'
import { bindCompositionContent } from './CompositionContent'
import { attachMapDiagnostics } from './diagnostic-attachment'
import { bindIllustrations } from './illustrations/illustrations'
import { bindExploreTransition } from './explore-transition'
import { anchorPoint } from './art-direction/typography'
import { contentProjection } from './composition/protected-framing'
import type { MapFrame } from './composition/framing'
import type { MapInspection, MapLayout, MapMountOptions, ProductionRouteView } from './contracts'
import { mapSelection } from './navigation/selection'
import type { EnsembleController } from './ensemble/ensemble'
import { bindEnsembleRemoval } from './ensemble/ensemble-removal'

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
}, { connectRoute, exploration, registerCalibration, ensemble, onLayout, onCaption, onEmptyCanvas, onEnsembleVisibility, setExperience, mounted, failed, ready }: Pick<MapMountOptions, 'connectRoute' | 'exploration' | 'onCaption' | 'onEmptyCanvas' | 'registerCalibration'> & {
  ensemble: EnsembleController
  onLayout: (layout: MapLayout) => void
  onEnsembleVisibility: (visible: boolean) => void
  setExperience: (selection: MapInspection | undefined) => void
  mounted: (scene: OrchestraScene | null) => void
  failed: () => void
  ready: () => void
}) {
  let cancelled = false
  const resources: (() => void)[] = []
  const dispose = () => {
    for (const release of resources.splice(0).reverse()) release()
  }
  void import('./rendering/OrchestraScene').then(({ OrchestraScene }) => {
    if (cancelled) return
    const scene = new OrchestraScene(host, config, false, undefined, navigateTo,
      undefined, undefined, undefined, undefined, undefined, true)
    scene.setEmptyMapAction(onEmptyCanvas)
    resources.push(() => scene.dispose())
    mounted(scene)
    resources.push(() => mounted(null))
    const illustrations = bindIllustrations(artwork)
    resources.push(() => illustrations.dispose())
    scene.setMapIllustrationIntent(illustrations.intent)
    const block = bindCompositionContent(content, () => scene.refreshMapCaptionFrame(), ensemble, exploration, onCaption)
    resources.push(() => block.dispose())
    scene.setMapCaptionMeasurement(block.measure)
    let exploring = false
    const diagnostics = import.meta.env.DEV ? attachMapDiagnostics({
      root, host, content, calibration, guides, placeholders, scene, illustrations,
      isExploring: () => exploring, invalidateCaption: block.invalidate, registerCalibration,
    }) : undefined
    if (import.meta.env.DEV && diagnostics) resources.push(() => diagnostics.dispose())
    const heading = title
    let opacity = heading.hidden ? 0 : 1
    let fromOpacity = opacity
    let targetOpacity = opacity
    let previousProgress = 1
    let lastTitleFrame: MapFrame | undefined
    const panel = ensembleHost.firstElementChild as HTMLElement
    let panelBounds: Rect | undefined
    let panelPortrait = false
    const removal = bindEnsembleRemoval(panel, () => scene.ensembleDirection(), group => ensemble.setPinned(group, false))
    resources.push(removal.dispose)
    scene.setEnsembleAddition({
      direction: () => panelBounds && !ensembleHost.inert && !ensembleHost.hasAttribute('data-handoff')
        && !host.hasAttribute('data-calibrating') && !document.querySelector('[role="dialog"], dialog[open]')
        ? (panelPortrait ? 'up' : 'right') : undefined,
      feedback(state) {
        if (state) ensembleHost.dataset.ensembleAddition = state
        else delete ensembleHost.dataset.ensembleAddition
      },
      canPin: ensemble.canPin,
      add: group => ensemble.setPinned(group, true),
      cancelRemoval: removal.cancel,
    })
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
      onLayout({ selection: frame.navigation, subject: rect(frame.bounds), viewport: rect(frame.viewport), safeArea: rect(frame.safe),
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
          if (panelBounds && panelPortrait !== portrait) scene.cancelEnsembleGestures()
          host.dataset.ensembleDirection = portrait ? 'up' : 'right'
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
      if (import.meta.env.DEV && diagnostics) {
        diagnostics.draw(frame, position, travelProgress, illustrations.draw, block.draw)
      } else {
        illustrations.draw(frame, position, travelProgress)
        block.draw(frame, position, travelProgress)
      }
    })
    const transition = bindExploreTransition(root, host, captions, explorer, ensembleHost, scene)
    resources.push(() => transition.dispose())
    let handoff = 0
    let focusFrame = 0
    resources.push(() => cancelAnimationFrame(focusFrame))
    const showExperience = (open: boolean, instant: boolean, restoreFocus = true) => {
      const selection = mapSelection.getSnapshot()
      if (open && (!exploration?.render || selection.level !== 'instrument')) return
      cancelAnimationFrame(focusFrame)
      exploring = open
      ensembleHost.setAttribute('data-handoff', '')
      onEnsembleVisibility(!open)
      if (onCaption) content.inert = true
      const request = ++handoff
      const observe = open ? modelObservation(true) : undefined
      const onSettled = () => {
        if (onCaption) content.inert = false
        if (open) {
          observe?.('reveal:settled')
          exploration?.settled?.()
        }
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
        const lifecycle = lifecycleObservation()
        transition.prepare(instant, lifecycle)
        lifecycle?.('experience-slot:request')
        setExperience({
          selection,
          ready: () => {
            if (request === handoff && !cancelled) {
              observe?.('public:ready')
              observe?.('reveal:start')
              transition.transition(true, instant, onSettled, exploration?.placeCaption, lifecycle)
            }
          },
          failed: () => {
            if (request === handoff && !cancelled) {
              observe?.('public:error')
              transition.showFailure()
            }
          },
        })
      } else {
        transition.transition(false, instant, onSettled)
      }
    }
    const view: ProductionRouteView = {
      beforeSelection(navigation, previous) {
        if (import.meta.env.DEV) diagnostics?.beforeSelection(navigation, previous)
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

    void scene.firstFrame.then(() => {
      if (cancelled) return
      startupMark('startup:map-first-frame')
      ready()
    })

  }).catch(() => {
    dispose()
    if (!cancelled) failed()
  })
  return () => { cancelled = true; dispose() }
}
