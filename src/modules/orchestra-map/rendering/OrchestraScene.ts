import { navigationPath } from '../navigation/navigation-path'
import { frameMap, type MapFrame } from '../composition/framing'
import { fitProtectedComposition } from '../composition/protected-framing'
import { fittedTitleScale, landscapeControlSizes } from '../art-direction/landscape-sizing'
import { actionDefaults } from '../art-direction/model'
import { compositionCamera, compositionSpace, designUnit } from '../art-direction/space'
import { anchorPoint, rectUnion, textElements, type CompositionElement, type TextMeasurement } from '../art-direction/typography'
import { localArtwork, suppressionEllipses } from '../art-direction/render'
import { compositionDefaults, actionButtonDiameter, minimumActionTarget, compositionCaptionLayout, compositionRects, fitComposition, groupBounds, nodesForTarget, type CompositionCaption, type CompositionFrame, type FocusDiagnostics, type GroupReference, type Rect } from '../composition/composition'
import * as THREE from 'three'
import type { MapCadenceObserver } from '../diagnostic-attachment'
import { gsap } from 'gsap'
import { labelCornerFor, layoutEntities, pickEntityNearMarks, union, type EntityLayout } from '../utils/entity-layout'
import { layoutOrchestraFamilyLabels } from '../utils/orchestra-family-label-layout'
import { NavigationMotion, type MotionUI, type MotionValue } from './navigation-motion'
import { familySelection, highlightedInstrumentIds } from '../catalog'
import { frameOutsideCaption } from './caption-framing'
import { cameraFocus, contextualOverviewFocus, projectedNodeBounds } from './camera-focus'
import { acceptCanvasNavigation, clickDestination, familySections, mapLabels, sameNavigation, sectionFamily, travelingTargetId, type FamilyId, type NavigationState } from '../navigation/navigation'
import { placeCaption, resolveCaptionGap, projectWorldCircle } from '../../../lib/spatial-layout'
import { composedCaptionAnchor, identityCaptionPlacement } from '../identity-layout'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { LayerRenderPass } from './layer-render-pass'
import { CachedBloomPass, RenderInputCache } from './cached-bloom'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js'

import type { OrchestraSceneConfig, OrchestraSectionId, OrchestraInstrument } from '../config'
import { createOrchestraVisualState, type OrchestraVisualState, type SectionVisualState } from './visual-state'
import { createOrchestraPositions, ringPoint } from './seating'
import { createNodeMaterial, nodeSeed } from './node-material'
import { disposeGroup } from './dispose-group'
import { createLiquidNodes } from './liquid-node-material'
import { liquidOrbConfig } from '../activity-visualization/config'
import { configureOrbBloom, configureOrbBloomSource } from '../activity-visualization/bloom'
import { sectionNodeColors } from './section-palette'
import { idleAppearance } from './idle-animation'
import { ghostFocusFor, ghostLiveWeight, ghostPresentFor } from './ghost-idle'
import { createNodeGhosts } from './node-ghost'
import { createAudioHighlight, ringTarget, type AudibleActivity } from './audio-highlight'
import { easeLoadingWeight, loadingWaveLift, loadingWavePeriod, loadingWavePhases, stepLoadingWeight } from './loading-wave'
import type { OrchestraPosition } from './seating'
import { createOrchestraFloor } from './floor'
import { captureConstellation } from './constellation-capture'
import type { MiniatureFrame } from '../utils/constellation-miniature'
import { constellationScope } from '../utils/constellation-scope'
import { findFreeSpot, type SpotAnchor, type SpotRect } from '../utils/free-spot'
import { convexHull, SHAPE_MIN_LIGHTS, withinShape, type ShapePoint } from '../navigation/light-shape'
import { createGroupHitRegions, eligibleGroupHitRegions, resolveGroupHit } from '../navigation/group-hit-regions'

import { directionalGesture, tapDistance, type EnsembleDirection } from '../ensemble/directional-gesture'

type EnsembleAddition = {
  direction: () => EnsembleDirection | undefined
  feedback: (state?: 'tracking' | 'ready') => void
  canPin: (group: GroupReference) => boolean
  add: (group: GroupReference) => void
  cancelRemoval?: () => void
}

// Floating overlays the scene finds room for in the stage (free-spot.ts):
// the onboarding illustration and the preparing indicator. Placed in this
// order, each keeping off those placed before it.
export const OVERLAY_IDS = ['illustration', 'preparing'] as const
export type OverlayId = typeof OVERLAY_IDS[number]
// What an overlay needs: its size (px) and the anchors it favours, in order.
export type OverlayRequest = { width: number; height: number; prefer: readonly SpotAnchor[] }
// Where an overlay goes (container px, top-left) and its size.
export type OverlayPlacement = { x: number; y: number; width: number; height: number }

// The overlays' inset from the stage edges, header and footer.
const OVERLAY_EDGE_MARGIN = 16

type PaletteGroup = {
  nodes: OrchestraPosition[]
  geometry: THREE.BufferGeometry
  colors: THREE.Color[]
  mesh: THREE.InstancedMesh
  idleAmount: number
  idleWeights: number[]
}

const conductorColor = new THREE.Color('#50555a')
// The conductor's light while the orchestra plays: almost gone.
const CONDUCTOR_PLAYING_OPACITY = 0.06

// Page-layout top of an element: offsetTop ignores CSS transforms.
function layoutTop(element: HTMLElement) {
  let top = 0
  for (let node: HTMLElement | null = element; node; node = node.offsetParent as HTMLElement | null) top += node.offsetTop
  return top
}

// Adaptive render quality: nothing else in this scene detects device/GPU
// capability, so a weak-but-not-ancient GPU (older laptop integrated
// graphics, especially) gets the exact same bloom + FXAA + pixel-ratio
// workload as a flagship phone — even though bloom's multi-pass full-screen
// blur is disproportionately expensive on exactly that kind of hardware
// relative to modern mobile GPUs, which are comparatively well-suited to
// this fill-rate-bound workload. These thresholds are a first pass, not
// tuned against real struggling hardware — retune after a real-world test.
// Bloom isn't just decorative here: node-material.ts's emphasis is a pure
// brightness multiplier, and the whole highlight/neutral distinction relies
// on crossing the bloom threshold (see interaction.*Intensity in config.ts's
// comment "reserve HDR headroom for highlighting") — so bloom is never
// turned off. Step 1 shrinks its internal working resolution (cheap: still a
// real glow, just a smaller/softer one); step 2 keeps that and also drops
// MSAA and caps the pixel ratio at 1.
const ADAPTIVE_WARMUP_FRAMES = 15 // shader-compile/pipeline warm-up frames to ignore
const ADAPTIVE_WINDOW_FRAMES = 60 // processed frames between step-down checks
const ADAPTIVE_SLOW_FACTOR = 1.4 // sustained avg frame time vs target before stepping down
const ADAPTIVE_MAX_STEP = 2
const ADAPTIVE_BLOOM_RESOLUTION_SCALE = 0.5 // steps 1-2: bloom's internal working resolution

type MapHitDebugDraw = (frame: MapFrame, regions: ReturnType<typeof eligibleGroupHitRegions>,
  projection: ReturnType<typeof compositionCamera>) => void

export type MapActivityFrame = { activity: ReadonlyMap<OrchestraInstrument, AudibleActivity>; position: number; playing: boolean; epoch: number }
type ActivityPresentation = (frame: MapActivityFrame, time: number, delta: number, reducedMotion: boolean) => boolean

export class OrchestraScene {
  readonly #container: HTMLElement
  readonly #scene = new THREE.Scene()
  readonly #camera = new THREE.PerspectiveCamera()
  readonly #renderCamera = new THREE.PerspectiveCamera()
  readonly #renderProjectionScale = new THREE.Matrix4()
  readonly #mapOnly: boolean
  #mapHitRegions: ReturnType<typeof createGroupHitRegions> = new Map()
  #mapHitDebug?: MapHitDebugDraw
  #mapIllustrationIntent?: (navigation?: NavigationState) => void
  #mapPointerId: number | undefined
  #ensembleAddition?: EnsembleAddition
  #adding?: { group: GroupReference; direction: EnsembleDirection; track: ReturnType<typeof directionalGesture>; feedback?: 'tracking' | 'ready' }
  #mapFrame?: MapFrame
  #ensembleExtent?: { portrait: boolean; extent: number }
  #mapConstraintsPending = false
  #measureMapCaption?: (frame: MapFrame) => MapFrame['captionSize']
  #mapCalibration?: (frame: MapFrame, position: THREE.Vector3) => boolean
  #mapIdleAnimation = true
  #mapCadence?: MapCadenceObserver
  #mapCadencePose?: { position: THREE.Vector3; rotation: THREE.Quaternion }
  #mapCadenceAutoReset = true
  #mapArtwork?: (frame: MapFrame, position: Readonly<THREE.Vector3>, travelProgress: number) => void
  #mapConductor?: (x: number, y: number, diameter: number, settled: boolean) => void
  #conductorNode?: OrchestraPosition
  #onContextualMapLayout?: (frame: MapFrame) => void
  #mapDebug?: (frame: MapFrame, position: Readonly<THREE.Vector3>) => void
  readonly #mapGroupBounds = new Map<string, { nodes: NonNullable<ReturnType<typeof groupBounds>>; glow: NonNullable<ReturnType<typeof groupBounds>> }>()
  #renderWidth = 0
  #renderHeight = 0
  readonly #renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true })
  readonly #composer: EffectComposer
  readonly #scenePass: RenderPass
  readonly #bloomPass: CachedBloomPass
  readonly #outputPass: OutputPass
  readonly #antialiasPass: ShaderPass
  readonly #resizeObserver: ResizeObserver
  #resizedWidth = 0
  #resizedHeight = 0
  #refitAfterTravel = false
  #multisampleCounts: number[] | null = null
  #group = new THREE.Group()
  #controls: OrbitControls | null = null
  #config: OrchestraSceneConfig
  #debug: boolean
  readonly #onHoveredSectionsChange?: (sections: OrchestraSectionId[], instrument?: OrchestraInstrument) => void
  readonly #onNavigate?: (state: NavigationState) => void
  readonly #onLabelPosition?: (id: string, x: number, y: number) => void
  readonly #onConductorPosition?: (x: number, y: number, diameter: number) => void
  readonly #onQualityStep?: (step: 0 | 1 | 2) => void
  readonly #onOverlayPlacement?: (id: OverlayId, placement: OverlayPlacement | null) => void
  // The overlays to place while they are shown (setOverlay).
  readonly #overlays = new Map<OverlayId, OverlayRequest>()
  #annotationResize: ResizeObserver | undefined
  #annotationMutation: MutationObserver | undefined
  #annotationUI: MotionUI | undefined
  #entityLayouts: EntityLayout[] = []
  readonly #motion = new NavigationMotion()
  #experienceCameraTimeline: gsap.core.Timeline | undefined
  #conductorPresence: gsap.core.Tween | undefined
  #experienceOverview = false
  #miniatureContextOpacity = 0
  // Ghost twins' visibility for the Explore miniature: eased 1 → 0 as the
  // map shrinks into it and back as it returns, on the same timeline as the
  // camera, instead of switching off in one frame.
  #ghostOverviewVisibility = { value: 1 }
  #disposed = false
  #active = true
  #contextualQuality = false
  #navigationFocus = new Map<string, { value: number }>()
  #initializedNavigation = false
  #navigation: NavigationState = { level: 'orchestra' }
  // Holds the navigation ghost intensity levels are computed from, one travel
  // behind #navigation: it only catches up once the camera has actually
  // arrived (see the `handoff` callback in setNavigation), so a group that
  // stays present across the whole trip — the family/instrument being zoomed
  // into or out of — keeps its pre-travel look throughout, in either
  // direction. Fades (outgoing dimming, incoming fade-ins for groups that
  // were not present before) are unaffected and stay immediate.
  #ghostFocusNavigation: NavigationState = { level: 'orchestra' }
  #labelNavigation: NavigationState = { level: 'orchestra' }
  #travelingTargetId: string | undefined
  #labelsFollowTravel = false
  // #render()'s label reflow (mapLabels/project/layoutEntities plus a forced
  // getBoundingClientRect layout pass) only needs to rerun when something it
  // reads has actually changed — camera travel, navigation, container/label
  // resize — not on every frame idle material animation keeps rendering.
  // Seeded true so the first frame always computes positions.
  #labelLayoutDirty = true
  #composition: CompositionFrame | undefined
  readonly #suppression = new Map<string, number>()
  readonly #suppressionDestination = new Map<string, number>()
  readonly #suppressionFrom = new Map<string, number>()
  #travelProgress = 1
  #renderedSuppressionProgress = 1
  readonly #maskPose = new THREE.Vector3(Infinity, Infinity, Infinity)
  #maskFrame: CompositionFrame | undefined
  #maskNavigation: NavigationState | undefined
  #maskWidth = 0
  #maskHeight = 0
  #captionMeasurements = new WeakMap<HTMLElement, CompositionCaption>()
  #canonicalLayouts = new WeakMap<HTMLElement, {
    framingCaption?: CompositionCaption
    space: ReturnType<typeof compositionSpace>; caption: CompositionCaption
    elements: { node: HTMLElement; id: TextMeasurement['id']; rect: Rect }[]
    anchor: { x: number; y: number }; artwork?: ReturnType<typeof localArtwork>
  }>()
  #destinationFrame?: FocusDiagnostics
  #cameraCenter = new THREE.Vector3()
  #cameraDestination = new THREE.Vector3()
  #centerDestination = new THREE.Vector3()
  #positions: OrchestraPosition[] = []
  // Each instrument's selection shape (light-shape.ts), built on first use
  // and dropped with the lights in #rebuild; null for up to three lights.
  readonly #lightShapes = new Map<OrchestraInstrument, { hull: ShapePoint[]; margin: number } | null>()
  #labels: { element: HTMLSpanElement; position: THREE.Vector3 }[] = []
  readonly #motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
  // Mirrors the CSS `@media (orientation: portrait)` breakpoint that used to
  // pick which set of identity-layout CSS variables applied; read on demand
  // (not listened to) since positionIdentity() already reruns every frame
  // while travel/resize keeps #render() scheduled.
  readonly #orientationQuery = window.matchMedia('(orientation: portrait)')
  #animationFrame: number | null = null
  #materialTime = 0
  #lastFrameTime: number | null = null
  // See ADAPTIVE_* constants above. #qualityStep only ever increases within a
  // session (reset on reload) — forceQuality lets any device preview a step
  // without a real struggling machine to measure on.
  #qualityStep: 0 | 1 | 2 = import.meta.env.DEV ? (() => {
    const forced = Number(new URLSearchParams(window.location.search).get('forceQuality'))
    return forced === 1 || forced === 2 ? forced : 0
  })() : 0
  #adaptiveFrameMs = 0
  #adaptiveFrameCount = 0
  readonly #pointerClient = new THREE.Vector2()
  readonly #pointerNdc = new THREE.Vector2()
  readonly #pointerPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1))
  readonly #pointerWorld = new THREE.Vector3()
  readonly #pointerPoint = new THREE.Vector2()
  #pointerDirty = false
  #pointerStartedOnCanvas = false
  #pointerOrigin = new THREE.Vector2()
  #pointerDragged = false
  #navigationBlocked = false
  #floor: ReturnType<typeof createOrchestraFloor> | null = null
  #state: OrchestraVisualState
  #targetState: OrchestraVisualState
  #mapHoveredInstrument: OrchestraInstrument | undefined
  // What clicking the selected instrument's own lights does at instrument
  // depth (entering Explore); null where there is nothing to open.
  #selectionAction: (() => void) | null = null
  #labelHoveredInstrument: OrchestraInstrument | undefined
  #mapHoveredSection: OrchestraSectionId | null = null
  #navigationHoveredSections = new Set<OrchestraSectionId>()
  #hoveredSections = new Set<OrchestraSectionId>()
  #hoveredInstrument: OrchestraInstrument | undefined
  // One entry per real, visible node (never a hand-drawn/convex-hull polygon
  // per section or instrument): hover/click always targets whichever real
  // node is nearest, within `padding` of its own edge — so hovering empty
  // space between sparse/non-convex node clusters (e.g. the gap inside a
  // section's own curved seating arc) never claims a section or instrument
  // that isn't actually there, at any navigation depth.
  #sectionHoverNodes: { id: string; sectionId: OrchestraSectionId; point: THREE.Vector2; radius: number }[] = []
  #instrumentHoverNodes: { id: string; sectionId: OrchestraSectionId; instrument: OrchestraInstrument; point: THREE.Vector2; radius: number }[] = []
  #sectionMaterials = new Map<OrchestraSectionId, Omit<ReturnType<typeof createNodeMaterial>, 'material'> & { material: THREE.Material }>()
  #activitySource: (() => MapActivityFrame) | null = null
  #activityPresentation?: ActivityPresentation
  #activityEpoch = -1
  #activityPlaying = false
  #bloomInputs = new RenderInputCache()
  #activityTime: number | null = null
  #orbDiscScene = new THREE.Scene()
  #orbDiscGroup = new THREE.Group()
  #orbDiscPass: LayerRenderPass
  #backgroundDiscPass: LayerRenderPass
  #foregroundPriority = false
  #orbBloomScene = new THREE.Scene()
  #orbBloomGroup = new THREE.Group()
  #orbBloomTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })
  #liquidNodes = new Map<OrchestraSectionId, ReturnType<typeof createLiquidNodes>>()
  #pickable: THREE.InstancedMesh[] = []
  #paletteGroups: PaletteGroup[] = []
  #ghosts = new Map<OrchestraSectionId, ReturnType<typeof createNodeGhosts>>()
  #audioHighlights = new Map<OrchestraSectionId, ReturnType<typeof createAudioHighlight>>()
  // Which instrument(s) are genuinely audible right now (0–1 per instrument),
  // pushed in from outside via setAudibleActivity; empty until playback starts.
  #audibleActivity: ReadonlyMap<OrchestraInstrument, AudibleActivity> = new Map()
  #idleHighlightFamily: FamilyId | null = null
  #idleHighlightInstrument: OrchestraInstrument | null = null
  // The instrument whose 3D model is preparing (setLoadingInstrument), and
  // the one whose lights are still moving: it outlives the former by the
  // blend-out, so ready/cancel settle the lights instead of snapping them.
  #loadingInstrument: OrchestraInstrument | null = null
  #wavingInstrument: OrchestraInstrument | null = null
  #loadingWeight = 0
  #loadingTime = 0
  // Per node id; projected once per loading start and again after a resize.
  #loadingPhases = new Map<string, number>()
  #loadingPeriod = 0
  // Reported once minimumCycles of the wave have played (see setLoadingInstrument).
  #loadingCycleStart = 0
  #onLoadingCycle: (() => void) | undefined
  #loadingPhasesDirty = true
  readonly #loadingOffset = new THREE.Vector3()
  readonly #loadingForward = new THREE.Vector3()
  readonly #raycaster = new THREE.Raycaster()
  readonly #nodeMatrix = new THREE.Matrix4()
  readonly #projectScratch = new THREE.Vector3()

  constructor(
    container: HTMLElement,
    config: OrchestraSceneConfig,
    debug: boolean,
    onHoveredSectionsChange?: (sections: OrchestraSectionId[], instrument?: OrchestraInstrument) => void,
    onNavigate?: (state: NavigationState) => void,
    onLabelPosition?: (id: string, x: number, y: number) => void,
    onConductorPosition?: (x: number, y: number, diameter: number) => void,
    onQualityStep?: (step: 0 | 1 | 2) => void,
    onOverlayPlacement?: (id: OverlayId, placement: OverlayPlacement | null) => void,
    composition?: CompositionFrame,
    mapOnly = false,
  ) {
    this.#mapOnly = mapOnly
    this.#composition = composition
    this.#container = container
    this.#config = config
    this.#debug = import.meta.env.DEV && debug
    this.#onHoveredSectionsChange = onHoveredSectionsChange
    this.#onNavigate = onNavigate
    this.#onLabelPosition = onLabelPosition
    this.#onConductorPosition = onConductorPosition
    this.#onQualityStep = onQualityStep
    this.#onOverlayPlacement = onOverlayPlacement
    if (this.#qualityStep > 0) onQualityStep?.(this.#qualityStep)
    this.#state = createOrchestraVisualState(config.sections)
    this.#targetState = createOrchestraVisualState(config.sections)
    // Empty canvas pixels stay transparent so the host controls the stage background.
    this.#scene.background = null
    this.#renderer.setClearColor(0x000000, 0)
    this.#renderer.setPixelRatio(1)
    this.#renderer.outputColorSpace = THREE.SRGBColorSpace
    this.#renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.#renderer.toneMappingExposure = config.visuals.exposure
    // Keep linear HDR values until bloom has extracted the bright surfaces.
    // OutputPass applies tone mapping and the display color conversion once.
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })
    target.samples = 0
    this.#composer = new EffectComposer(this.#renderer, target)
    this.#scenePass = new RenderPass(this.#scene, this.#renderCamera)
    this.#bloomPass = new CachedBloomPass(new THREE.Vector2(1, 1), 0, 0, 1)
    if (liquidOrbConfig.constellation.enabled) configureOrbBloom(this.#bloomPass)
    this.#orbDiscScene.add(this.#orbDiscGroup)
    this.#backgroundDiscPass = new LayerRenderPass(this.#orbDiscScene, this.#renderCamera, 1 << 1)
    this.#backgroundDiscPass.enabled = false
    this.#orbDiscPass = new LayerRenderPass(this.#orbDiscScene, this.#renderCamera, (1 << 1) | (1 << 2))
    this.#orbBloomScene.add(this.#orbBloomGroup)
    configureOrbBloomSource(this.#bloomPass, this.#orbBloomTarget.texture)
    this.#outputPass = new OutputPass()
    this.#composer.addPass(this.#scenePass)
    this.#composer.addPass(this.#backgroundDiscPass)
    this.#composer.addPass(this.#bloomPass)
    // With priority nodes, inactive discs are restored before bloom, and only
    // the priority surface is restored afterward. Its halo then crosses peers.
    this.#composer.addPass(this.#orbDiscPass)
    this.#composer.addPass(this.#outputPass)
    // Display-space fallback for hardware without multisampled HDR support.
    this.#antialiasPass = new ShaderPass(FXAAShader)
    this.#composer.addPass(this.#antialiasPass)
    this.#renderCamera.matrixAutoUpdate = false
    this.#renderCamera.matrixWorldAutoUpdate = false
    this.#renderer.domElement.setAttribute('aria-hidden', 'true')
    container.append(this.#renderer.domElement)

    container.addEventListener('click', this.#handleClick)
    container.addEventListener('pointermove', this.#handlePointerMove)
    container.addEventListener('pointerleave', this.#handlePointerLeave)
    document.addEventListener('pointerdown', this.#handlePointerDown, true)
    if (mapOnly) {
      document.addEventListener('pointermove', this.#trackMapDrag, true)
      document.addEventListener('pointerup', this.#endMapPointer, true)
      document.addEventListener('pointercancel', this.#endMapPointer, true)
      this.#renderer.domElement.addEventListener('lostpointercapture', this.#endMapPointer)
      window.addEventListener('blur', this.#blurMapPointer)
    }
    this.#motionPreference.addEventListener('change', this.#handleMotionPreference)
    document.addEventListener('visibilitychange', this.#handleVisibility)

    this.#scene.add(new THREE.HemisphereLight(0xc5d0de, 0x16131a, 0.65))
    const light = new THREE.DirectionalLight(0xffffff, 2)
    light.position.set(-8, 12, 5)
    this.#scene.add(light)
    this.#rebuild()
    this.#resizeObserver = new ResizeObserver(entries => {
      const virtual = entries.find(entry => entry.target === container)?.contentRect
      if (virtual && (virtual.width !== this.#resizedWidth || virtual.height !== this.#resizedHeight)) {
        this.#resize(true, virtual.width, virtual.height)
      } else if (this.#resizeRenderTarget()) {
        this.#renderScene(true)
      }
    })
    this.#resizeObserver.observe(container)
    this.#resizeObserver.observe(this.#renderer.domElement)
    this.#resize()
  }

  update(config: OrchestraSceneConfig, debug: boolean) {
    this.#config = config
    this.#debug = import.meta.env.DEV && debug
    this.#rebuild()
    this.#resize()
  }

  setSectionVisualState(section: OrchestraSectionId, patch: Partial<SectionVisualState>) {
    const target = this.#targetState[section]
    for (const key of ['opacity', 'emphasis', 'activity'] as const) {
      const value = patch[key]
      if (value !== undefined && Number.isFinite(value)) {
        target[key] = THREE.MathUtils.clamp(value, key === 'emphasis' ? -1 : 0, 1)
      }
    }
    this.#scheduleFrame()
  }

  // The conductor's light recedes once the orchestra plays (its Play
  // invitation has served its purpose) and stays faint. Tweened here: at the
  // full orchestra section states otherwise follow their target instantly,
  // as hover does.
  setConductorPresence(present: boolean) {
    const opacity = present ? 1 : CONDUCTOR_PLAYING_OPACITY
    this.#conductorPresence?.kill()
    const presence = { value: this.#targetState.conductor.opacity }
    const apply = () => this.setSectionVisualState('conductor', { opacity: presence.value })
    if (this.#motionPreference.matches || presence.value === opacity) {
      presence.value = opacity
      apply()
      return
    }
    this.#conductorPresence = gsap.to(presence, { value: opacity, duration: 0.45, ease: 'power1.out', onUpdate: apply })
  }

  setSelectionAction(action: (() => void) | null) {
    this.#selectionAction = action
    if (!action && this.#navigation.level === 'instrument') this.#renderer.domElement.style.cursor = ''
  }

  setHoveredSection(section: OrchestraSectionId | null) {
    this.setHoveredSections(section ? [section] : [])
  }

  setHoveredTarget(target: NavigationState | null) {
    this.#labelHoveredInstrument = target?.level === 'instrument' ? target.instrumentId : undefined
    this.setHoveredSections(target && target.level !== 'orchestra' ? familySections(target.familyId) : [])
    this.#scheduleFrame()
  }

  setHoveredSections(sections: OrchestraSectionId[]) {
    this.#navigationHoveredSections = new Set(sections)
    this.#applyHoveredSections()
  }

  #setMapHoveredSection(section: OrchestraSectionId | null) {
    this.#mapHoveredSection = section
    this.#applyHoveredSections()
  }

  #applyHoveredSections() {
    const next = this.#navigationHoveredSections.size
      ? new Set(this.#navigationHoveredSections)
      : new Set(this.#mapHoveredSection ? [this.#mapHoveredSection] : [])
    const instrument = this.#labelHoveredInstrument ?? this.#mapHoveredInstrument
    if (next.size === this.#hoveredSections.size
      && [...next].every(section => this.#hoveredSections.has(section))
      && instrument === this.#hoveredInstrument) return
    this.#hoveredSections = next
    this.#hoveredInstrument = instrument
    this.#renderer.domElement.style.cursor = this.#navigation.level !== 'instrument' && [...next].some(id => sectionFamily(id)) ? 'pointer' : ''
    this.#onHoveredSectionsChange?.([...next], instrument)
    this.#scheduleFrame()
  }

  // Client coordinates in, semantic IDs out; navigation remains application state.
  pickNode(clientX: number, clientY: number): { nodeId: string; sectionId: OrchestraSectionId } | null {
    return this.#preparePointerRay(clientX, clientY) ? this.#pickNodeFromRay() : null
  }

  #preparePointerRay(clientX: number, clientY: number) {
    const renderBounds = this.#renderer.domElement.getBoundingClientRect()
    if (!renderBounds.width || !renderBounds.height || clientX < renderBounds.left || clientX > renderBounds.right
      || clientY < renderBounds.top || clientY > renderBounds.bottom) return false
    const bounds = this.#container.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return false
    this.#camera.updateMatrixWorld()
    this.#group.updateMatrixWorld(true)
    this.#pointerNdc.set(
      (clientX - bounds.left) / bounds.width * 2 - 1,
      1 - (clientY - bounds.top) / bounds.height * 2,
    )
    this.#raycaster.setFromCamera(this.#pointerNdc, this.#camera)
    return true
  }

  #pickNodeFromRay(): { nodeId: string; sectionId: OrchestraSectionId } | null {
    for (const hit of this.#raycaster.intersectObjects(this.#pickable, false)) {
      const sectionId = hit.object.userData.sectionId as OrchestraSectionId
      if (hit.instanceId === undefined || this.#state[sectionId].opacity < 0.01) continue
      const nodeId = hit.object.userData.nodeIds[hit.instanceId] as string
      if ((this.#suppression.get(nodeId) ?? 1) <= .01) continue
      return { nodeId, sectionId }
    }
    return null
  }

  dispose() {
    if (this.#disposed) return
    this.#disposed = true
    this.#active = false
    this.#annotationResize?.disconnect()
    this.#annotationMutation?.disconnect()
    this.#activitySource = null
    this.#activityPresentation = undefined
    this.#motion.dispose()
    this.#conductorPresence?.kill()
    this.#experienceCameraTimeline?.kill()
    this.#resizeObserver.disconnect()
    this.#container.removeEventListener('click', this.#handleClick)
    this.#container.removeEventListener('pointermove', this.#handlePointerMove)
    this.#container.removeEventListener('pointerleave', this.#handlePointerLeave)
    document.removeEventListener('pointerdown', this.#handlePointerDown, true)
    if (this.#mapOnly) {
      document.removeEventListener('pointermove', this.#trackMapDrag, true)
      document.removeEventListener('pointerup', this.#endMapPointer, true)
      document.removeEventListener('pointercancel', this.#endMapPointer, true)
      this.#renderer.domElement.removeEventListener('lostpointercapture', this.#endMapPointer)
      window.removeEventListener('blur', this.#blurMapPointer)
      this.#blurMapPointer()
    }
    this.#motionPreference.removeEventListener('change', this.#handleMotionPreference)
    document.removeEventListener('visibilitychange', this.#handleVisibility)
    if (this.#animationFrame !== null) cancelAnimationFrame(this.#animationFrame)
    this.#controls?.dispose()
    this.#clear()
    this.#scenePass.dispose()
    this.#orbDiscPass.dispose()
    this.#backgroundDiscPass.dispose()
    this.#bloomPass.dispose()
    this.#outputPass.dispose()
    this.#antialiasPass.dispose()
    this.#composer.dispose()
    this.#orbBloomTarget.dispose()
    this.#renderer.dispose()
    this.#renderer.domElement.remove()
  }

  #clear() {
    this.#floor?.dispose()
    this.#floor = null
    if (this.#animationFrame !== null) cancelAnimationFrame(this.#animationFrame)
    this.#animationFrame = null
    this.#lastFrameTime = null
    this.#sectionMaterials.clear()
    for (const orbs of this.#liquidNodes.values()) {
      orbs.bloomMesh.material.dispose()
      orbs.discMesh.material.dispose()
      orbs.discMesh.geometry.dispose()
      orbs.discMesh.dispose()
      orbs.foreground.bloomMesh.material.dispose()
      orbs.foreground.discMesh.material.dispose()
      orbs.foreground.discMesh.dispose()
    }
    this.#orbBloomGroup.traverse(object => {
      if (object instanceof THREE.InstancedMesh) object.dispose()
    })
    this.#orbBloomGroup.clear()
    this.#orbDiscGroup.clear()
    this.#foregroundPriority = false
    this.#backgroundDiscPass.enabled = false
    this.#orbDiscPass.layerMask = (1 << 1) | (1 << 2)
    this.#liquidNodes.clear()
    this.#pickable = []
    this.#paletteGroups = []
    this.#pointerDirty = false
    this.#sectionHoverNodes = []
    this.#ghosts.clear()
    this.#audioHighlights.clear()
    this.#labels.forEach(({ element }) => element.remove())
    this.#labels = []
    this.#group.removeFromParent()
    disposeGroup(this.#group)
  }

  #rebuild() {
    this.#bloomPass.dirty = true
    this.#motion.finish()
    this.#experienceCameraTimeline?.kill()
    this.#controls?.dispose()
    this.#controls = null
    this.#clear()
    this.#group = new THREE.Group()
    this.#scene.add(this.#group)
    const config = this.#config
    this.#renderer.toneMappingExposure = config.visuals.exposure
    this.#bloomPass.enabled = config.visuals.glow.enabled && !this.#debug
    this.#bloomPass.strength = liquidOrbConfig.constellation.enabled ? .1 : config.visuals.glow.strength
    this.#bloomPass.radius = liquidOrbConfig.constellation.enabled ? liquidOrbConfig.filled.bloomRadius : config.visuals.glow.radius
    this.#bloomPass.threshold = liquidOrbConfig.constellation.enabled ? liquidOrbConfig.filled.bloomThreshold : config.visuals.glow.threshold
    const positions = createOrchestraPositions(config)
    if (this.#mapOnly) this.#mapHitRegions = createGroupHitRegions(config, positions)
    this.#pointerPlane.constant = -config.conductorOrigin[2]
    if (config.sectionHoverRegions.enabled) {
      this.#sectionHoverNodes = positions
        .filter(node => node.visible !== false && node.sectionId !== 'conductor')
        .map(node => ({
          id: node.id, sectionId: node.sectionId,
          point: new THREE.Vector2(node.position[0], node.position[1]),
          radius: node.radius,
        }))
    }
    this.#instrumentHoverNodes = Object.entries(config.instrumentGroups).flatMap(([sectionId, groups]) =>
      groups.flatMap(group => positions
        .filter(node => node.visible !== false && group.nodeIds.includes(node.id))
        .map(node => ({
          id: node.id,
          sectionId: sectionId as OrchestraSectionId,
          instrument: group.instrument,
          point: new THREE.Vector2(node.position[0], node.position[1]),
          radius: node.radius,
        }))),
    )
    this.#mapGroupBounds.clear()

    this.#positions = positions
    this.#conductorNode = positions.find(node => node.id === 'conductor')
    this.#lightShapes.clear()
    this.#navigationFocus = new Map(positions.map(node => [node.id, this.#navigationFocus.get(node.id) ?? { value: 1 }]))
    if (config.visuals.floor.enabled) {
      this.#floor = createOrchestraFloor(config, positions)
      this.#floor.setVisible(!this.#experienceOverview)
      this.#group.add(this.#floor.group)
    }
    if (import.meta.env.DEV && config.showNodeNumbers) {
      // Number in stable polar-grid order, independent of camera position or preset scale.
      positions.forEach((node, index) => {
        if (node.visible === false) return
        const element = document.createElement('span')
        element.className = 'map-node-debug-label map-node-debug-label--number'
        element.textContent = String(index + 1)
        element.dataset.nodeId = node.id
        element.setAttribute('aria-label', `Node ${index + 1}: ${node.sectionName}, ${node.id}`)
        this.#container.append(element)
        this.#labels.push({ element, position: new THREE.Vector3(...node.position) })
      })
    }
    const groups = [...new Set(positions.map((node) => node.sectionId))]
    for (const group of groups) {
      if (!config.showConductor && group === 'conductor') continue
      const nodes = positions.filter((node) => node.sectionId === group && node.visible !== false)
      if (nodes.length === 0) continue
      // The upright formation faces +Z. Thin cylinders keep visible edges
      // during camera tilt and retain a back face for reflections/inspection.
      const geometry = config.visuals.nodes.shape === 'disk'
        ? new THREE.CylinderGeometry(1, 1, Math.max(0.01, config.visuals.nodes.diskThickness), 64, 1)
          .rotateX(Math.PI / 2)
        : new THREE.SphereGeometry(1, 24, 16)
      const color = config.sections[group].color
      geometry.setAttribute('nodeSeed', new THREE.InstancedBufferAttribute(
        new Float32Array(nodes.map((node) => nodeSeed(node.id))), 1,
      ))
      const palette = this.#sectionPalette(nodes)
      const liquid = liquidOrbConfig.constellation.enabled && group !== 'conductor'
      if (config.visuals.nodes.ghost.enabled && (!liquid || liquidOrbConfig.constellation.legacyGhosts)) {
        const ghosts = createNodeGhosts(nodes, config, palette)
        this.#ghosts.set(group, ghosts)
        this.#group.add(ghosts.mesh)
      }
      if (config.visuals.nodes.audioHighlight.enabled && (!liquid || liquidOrbConfig.constellation.legacyActivityRings)) {
        const audioHighlight = createAudioHighlight(nodes, config, geometry)
        this.#audioHighlights.set(group, audioHighlight)
        this.#group.add(audioHighlight.mesh)
      }
      geometry.setAttribute('nodeFocus', new THREE.InstancedBufferAttribute(
        new Float32Array(nodes.length).fill(1), 1,
      ))
      geometry.setAttribute('nodePalette', new THREE.InstancedBufferAttribute(
        new Float32Array(palette.flatMap(color => color.toArray())), 3,
      ))
      geometry.setAttribute('nodeIdle', new THREE.InstancedBufferAttribute(
        new Float32Array(nodes.length).fill(1), 1,
      ))
      // Filled nodes need the original geometry for picking, not the legacy
      // physically lit material. The conductor and fallback retain that look.
      const appearance = liquid ? {
        material: new THREE.MeshBasicMaterial(),
        setState: () => {}, setTime: () => {},
      } : createNodeMaterial('#ffffff', config.visuals, group !== 'conductor')
      appearance.setState(this.#state[group])
      this.#floor?.setSectionState(group, this.#state[group])
      this.#sectionMaterials.set(group, appearance)
      appearance.setTime(this.#materialTime)
      const material = appearance.material
      const mesh = new THREE.InstancedMesh(geometry, material, nodes.length)
      nodes.forEach((node, index) => {
        mesh.setMatrixAt(index, new THREE.Matrix4()
          .makeScale(node.radius, node.radius, node.radius)
          .setPosition(...node.position))
      })
      mesh.instanceMatrix.needsUpdate = true
      mesh.userData.sectionId = group
      mesh.userData.nodeIds = nodes.map(node => node.id)
      this.#paletteGroups.push({
        nodes, geometry, colors: palette, mesh, idleAmount: 0, idleWeights: nodes.map(() => 0),
      })
      this.#pickable.push(mesh)
      this.#group.add(mesh)
      if (liquid) {
        const orbs = createLiquidNodes(mesh, nodes, config.visuals.interaction)
        mesh.visible = false
        orbs.setPixelRatio(this.#renderer.getPixelRatio())
        orbs.update(0, this.#state[group], this.#motionPreference.matches, this.#audibleActivity)
        this.#liquidNodes.set(group, orbs)
        this.#group.add(orbs.mesh, orbs.foreground.mesh)
        this.#orbBloomGroup.add(orbs.bloomMesh, orbs.foreground.bloomMesh)
        this.#orbDiscGroup.add(orbs.discMesh, orbs.foreground.discMesh)
      } else if (liquidOrbConfig.constellation.enabled) {
        // Keep the conductor's existing playback-marker emission in bloom.
        const marker = new THREE.InstancedMesh(geometry, material, nodes.length)
        marker.instanceMatrix = mesh.instanceMatrix
        marker.frustumCulled = false
        this.#orbBloomGroup.add(marker)
      }
      if (import.meta.env.DEV && this.#debug) {
        const bounds = new THREE.Box3()
        nodes.forEach((node) => {
          const center = new THREE.Vector3(...node.position)
          bounds.expandByPoint(center.clone().addScalar(node.radius))
          bounds.expandByPoint(center.clone().addScalar(-node.radius))
        })
        this.#group.add(new THREE.Box3Helper(bounds, new THREE.Color(color)))
        const element = document.createElement('span')
        element.className = 'map-node-debug-label map-node-debug-label--section'
        element.textContent = nodes[0].sectionName
        this.#container.append(element)
        const position = bounds.getCenter(new THREE.Vector3())
        position.y = bounds.max.y + 0.35
        this.#labels.push({ element, position })
      }
    }
    if (import.meta.env.DEV && this.#debug) {
      if (config.polarGrid.showGuides) {
        const grid = config.polarGrid
        const outer = grid.innerRadius + (grid.ringCount - 1) * grid.radialSpacing
        const material = new THREE.LineBasicMaterial({ color: '#84909c', transparent: true, opacity: 0.35, depthWrite: false })
        for (let spoke = 0; spoke < grid.spokeCount; spoke++) {
          const angle = THREE.MathUtils.degToRad(grid.fanStartAngle
            + (grid.fanEndAngle - grid.fanStartAngle) * spoke / (grid.spokeCount - 1))
          const points = [new THREE.Vector3(...config.conductorOrigin), new THREE.Vector3(...ringPoint(config, outer, angle))]
          this.#group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), material))
        }
        for (let ring = 0; ring < grid.ringCount; ring++) {
          const radius = grid.innerRadius + ring * grid.radialSpacing
          const points = Array.from({ length: 129 }, (_, index) => new THREE.Vector3(...ringPoint(
            config, radius, THREE.MathUtils.degToRad(grid.fanStartAngle + (grid.fanEndAngle - grid.fanStartAngle) * index / 128),
          )))
          this.#group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), material))
        }
      }
      const grid = new THREE.GridHelper(36, 36, 0x565b54, 0x24282a)
      const axes = new THREE.AxesHelper(2)
      grid.position.set(...config.conductorOrigin)
      axes.position.set(...config.conductorOrigin)
      const origin = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 12, 8),
        new THREE.MeshBasicMaterial({ color: '#ffffff' }),
      )
      origin.position.set(...config.conductorOrigin)
      this.#group.add(grid, axes, origin)
    }
    this.#updateNodeSemanticStates()
    const bounds = new THREE.Box3().setFromPoints(positions.map((node) => new THREE.Vector3(...node.position)))
    const target = new THREE.Vector3(
      config.conductorOrigin[0],
      (bounds.max.y + config.conductorOrigin[1]) / 2,
      config.conductorOrigin[2],
    ).add(new THREE.Vector3(...config.camera.target))
    this.#camera.fov = config.camera.fov
    this.#camera.near = 0.1
    this.#camera.far = 200
    this.#camera.position.copy(target).add(new THREE.Vector3(...config.camera.position))
    this.#camera.up.set(0, 1, 0)
    this.#camera.lookAt(target)
    if (import.meta.env.DEV && this.#debug) {
      this.#controls = new OrbitControls(this.#camera, this.#renderer.domElement)
      this.#controls.target.copy(target)
      this.#controls.enableDamping = false
      this.#controls.addEventListener('change', () => {
        this.#labelLayoutDirty = true
        this.#render()
      })
      this.#controls.update()
    }
    this.#applyGhostActivity()
    this.#scheduleFrame()
  }

  // Pixel ratio / MSAA samples / FXAA-enabled, kept separate from #resize()
  // so #applyAdaptiveQuality() can reapply quality alone — #resize() also
  // calls #motion.finish() and repositions the camera, which would snap an
  // in-progress navigation-travel animation if run mid-zoom purely to react
  // to a quality step-down.
  #applyRenderQuality(width: number, height: number) {
    const quality = this.#config.visuals.performance
    // Canvas antialiasing does not cover EffectComposer's offscreen targets.
    // Intersect color/depth support instead of assuming MAX_SAMPLES applies to HDR.
    if (!this.#multisampleCounts) {
      const gl = this.#renderer.getContext() as WebGL2RenderingContext
      const colorSamples = Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) as Int32Array)
      const depthSamples = Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, gl.SAMPLES) as Int32Array)
      this.#multisampleCounts = colorSamples.filter(n => n > 1 && depthSamples.includes(n))
    }
    const samples = quality.antialias && this.#qualityStep < 2 && !this.#contextualQuality
      ? Math.max(0, ...this.#multisampleCounts.filter(n => n <= quality.antialiasSamples)) : 0
    for (const target of [this.#composer.renderTarget1, this.#composer.renderTarget2]) {
      if (target.samples !== samples) {
        target.dispose()
        target.samples = samples
      }
    }
    const maxPixelRatio = this.#qualityStep < 2 ? quality.maxPixelRatio : Math.min(1, quality.maxPixelRatio)
    const activeRatio = Math.min(window.devicePixelRatio, Math.max(0.5, maxPixelRatio),
      Math.sqrt(Math.max(1, quality.maxRenderPixels) / (width * height)))
    const ratio = this.#contextualQuality ? Math.min(0.5, activeRatio) : activeRatio
    this.#renderer.setPixelRatio(ratio)
    for (const orbs of this.#liquidNodes.values()) orbs.setPixelRatio(ratio)
    this.#composer.setPixelRatio(ratio)
    this.#renderer.setSize(width, height, false)
    this.#composer.setSize(width, height)
    this.#orbBloomTarget.setSize(Math.round(width * ratio), Math.round(height * ratio))
    // EffectComposer.setSize() above just reset bloomPass back to its full
    // working resolution (it propagates to every pass that implements
    // setSize) — override it from step 1 on to shrink bloom's own downsample/blur
    // chain. Its composite step already upsamples back onto the full-size
    // scene regardless of this resolution (that's how the mip chain always
    // works), so this only costs blur quality, not presence.
    if (this.#qualityStep >= 1) {
      this.#bloomPass.setSize(
        Math.max(1, Math.round(width * ADAPTIVE_BLOOM_RESOLUTION_SCALE)),
        Math.max(1, Math.round(height * ADAPTIVE_BLOOM_RESOLUTION_SCALE)),
      )
    }
    // EffectComposer routes its last enabled pass to the screen. FXAA is
    // only needed when the scene target is not multisampled.
    this.#antialiasPass.enabled = quality.antialias && samples === 0
    this.#antialiasPass.uniforms.resolution.value.set(
      1 / this.#composer.readBuffer.width, 1 / this.#composer.readBuffer.height,
    )
  }

  #resizeRenderTarget(force = false) {
    // The standalone canvas fills its host. Its Explore transform is purely
    // visual and must not feed back into the camera or render-target size.
    const { width, height } = this.#mapOnly
      ? { width: this.#resizedWidth, height: this.#resizedHeight }
      : this.#renderer.domElement.getBoundingClientRect()
    if (!width || !height || (!force && width === this.#renderWidth && height === this.#renderHeight)) return false
    this.#renderWidth = width
    this.#renderHeight = height
    this.#renderProjectionScale.makeScale(this.#resizedWidth / width, this.#resizedHeight / height, 1)
    this.#applyRenderQuality(width, height)
    this.#bloomPass.dirty = true
    return true
  }

  #resize(preserveTravel = false, width?: number, height?: number) {
    if (width === undefined || height === undefined) {
      if (this.#mapOnly) {
        width = this.#container.clientWidth
        height = this.#container.clientHeight
      } else {
        ({ width, height } = this.#container.getBoundingClientRect())
      }
    }
    if (!width || !height) return
    if ((width <= height) !== (this.#resizedWidth <= this.#resizedHeight)) this.cancelEnsembleGestures()
    this.#resizedWidth = width
    this.#resizedHeight = height
    this.#labelLayoutDirty = true
    this.#captionMeasurements = new WeakMap()
    this.#loadingPhasesDirty = true
    const mapTraveling = preserveTravel && this.#mapOnly && this.#motion.traveling
    const traveling = preserveTravel && Boolean(this.#annotationUI?.identity.dataset.traveling)
    if (!traveling && !mapTraveling) this.#motion.finish()
    this.#experienceCameraTimeline?.kill()
    this.#floor?.setVisible(!this.#experienceOverview)
    this.#resizeRenderTarget(true)
    this.#camera.aspect = width / height
    this.#camera.fov = this.#config.camera.fov
    this.#camera.clearViewOffset()
    this.#camera.updateProjectionMatrix()
    if (mapTraveling) {
      this.setNavigation(this.#navigation)
      return
    }
    if (traveling) {
      this.#refitAfterTravel = true
      this.#scheduleFrame()
      return
    }
    this.#applyResizedFocus(width, height)
    // Commit the final opacity to the instance buffers before the miniature
    // sleeps. The last tween update may have queued a frame that was canceled.
    if (!this.#active && this.#experienceOverview) this.#animateFrame(performance.now(), true)
    else this.#renderScene(true)
  }

  #applyResizedFocus(width: number, height: number) {
    this.#refitAfterTravel = false
    this.#updateCameraFocus()
    const presentationFocus = this.#experienceOverview
      ? contextualOverviewFocus(
        this.#positions,
        this.#camera.aspect,
        this.#camera.fov,
        width,
        height,
        this.#config.camera.desktopOccupancy,
      )
      : { position: this.#cameraDestination, center: this.#centerDestination }
    this.#camera.position.copy(presentationFocus.position)
    this.#cameraCenter.copy(presentationFocus.center)
    this.#camera.lookAt(this.#cameraCenter)
  }

  // Per-instance metadata exposes focus and the zoom-derived mix without
  // treating luminosity as the audio source of truth.
  #updateNodeSemanticStates() {
    const highlighted = highlightedInstrumentIds(this.#navigation)
    for (const mesh of this.#pickable) {
      mesh.userData.nodeStates = (mesh.userData.nodeIds as string[]).map(id => {
        const node = this.#positions.find(position => position.id === id)!
        const family = sectionFamily(node.sectionId)
        return {
          nodeId: id, instrumentId: node.instrument,
          focused: this.#navigation.level !== 'orchestra' && family === this.#navigation.familyId
            && (this.#navigation.level !== 'instrument' || node.instrument === this.#navigation.instrumentId),
          selectedForListening: !!node.instrument && highlighted.includes(node.instrument),
          familySelection: family ? familySelection(family, highlighted) : 'none',
        }
      })
    }
  }

  bindMotionUI(ui: MotionUI) {
    this.#annotationUI = ui
    this.#motion.bind({ ...ui, settled: () => {
      if (this.#refitAfterTravel) this.#applyResizedFocus(this.#resizedWidth, this.#resizedHeight)
      this.#labelLayoutDirty = true
      this.#scheduleFrame()
      this.#refreshCaptionFit()
      ui.settled()
    } })
    this.#annotationResize?.disconnect()
    this.#annotationMutation?.disconnect()
    this.#annotationResize = new ResizeObserver(() => {
      this.#maskFrame = undefined
      this.#refreshCaptionFit()
      if (!this.#composition && !this.#experienceOverview && !this.#experienceCameraTimeline?.isActive() && !ui.identity.dataset.traveling) {
        this.#updateCameraFocus()
        this.#camera.position.copy(this.#cameraDestination)
        this.#cameraCenter.copy(this.#centerDestination)
        this.#camera.lookAt(this.#cameraCenter)
      }
      this.#labelLayoutDirty = true
      this.#scheduleFrame()
    })
    this.#annotationResize.observe(ui.identity.querySelector('.map-identity-content') ?? ui.identity)
    if (ui.actions.parentElement) this.#annotationResize.observe(ui.actions.parentElement)
    // Ignore GSAP/style changes; observe semantic label content only so
    // reduced motion still relayouts when captions change.
    this.#annotationMutation = new MutationObserver(() => {
      this.#labelLayoutDirty = true
      this.#scheduleFrame()
    })
    this.#annotationMutation.observe(ui.labels, {
      childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ['data-label-corner'],
    })
  }

  // The scene owns sampling cadence; React wakes it only on playback/seek changes.
  setActivitySource(source: (() => MapActivityFrame) | null, present?: ActivityPresentation) {
    if (this.#disposed) return
    if (this.#activitySource && !source) this.#audibleActivity = new Map()
    this.#activitySource = source
    this.#activityPresentation = present
    this.refreshActivity()
  }

  refreshActivity() { this.#scheduleFrame() }

  // Explicit activity updates remain available for previews and clearing the
  // contextual map; live playback is sampled by #animateFrame.
  setAudibleActivity(activity: ReadonlyMap<OrchestraInstrument, AudibleActivity>, position?: number) {
    if (!this.#active) return
    const seek = position !== undefined && this.#activityTime !== null
      && (position < this.#activityTime - .01 || position - this.#activityTime > .5)
    if (position !== undefined) this.#activityTime = position
    if (seek) for (const orbs of this.#liquidNodes.values()) orbs.reset()
    let changed = seek || activity.size !== this.#audibleActivity.size
    for (const [id, next] of activity) {
      const previous = this.#audibleActivity.get(id)
      if (!previous || previous.active !== next.active || previous.intensity !== next.intensity || previous.attack !== next.attack) {
        changed = true
        break
      }
    }
    this.#audibleActivity = activity
    if (changed) this.#scheduleFrame()
  }

  #sectionPalette(nodes: OrchestraPosition[], seconds = 0, idleAmount = 0) {
    const colors = sectionNodeColors(nodes, this.#config, seconds, idleAmount)
    if (nodes[0]?.sectionId === 'conductor') {
      colors[0] = conductorColor.clone()
    }
    return colors
  }

  setIdleHighlightFamily(family: FamilyId | null) {
    if (this.#idleHighlightFamily === family) return
    this.#idleHighlightFamily = family
    this.#scheduleFrame()
  }

  setIdleHighlightInstrument(instrument: OrchestraInstrument | null) {
    if (this.#idleHighlightInstrument === instrument) return
    this.#idleHighlightInstrument = instrument
    this.#scheduleFrame()
  }

  // The contextual map is a static navigation aid. Keep one lower-resolution
  // frame in GPU memory, then stop its animation and interaction work until
  // the full map becomes active again.
  setActive(active: boolean) {
    if (this.#disposed) return
    if (active === this.#active) return
    this.#active = active
    if (!active) this.cancelEnsembleGestures()
    this.#contextualQuality = !active
    this.#pointerDirty = false
    this.#lastFrameTime = null
    if (this.#animationFrame !== null) cancelAnimationFrame(this.#animationFrame)
    this.#animationFrame = null
    if (!active) {
      // The miniature keeps one frame with no transient pointer feedback.
      for (const orbs of this.#liquidNodes.values()) orbs.clearHover()
      // Keep released legacy rings from freezing mid-fade.
      if (this.#audibleActivity.size === 0) {
        for (const group of this.#paletteGroups) {
          this.#audioHighlights.get(group.nodes[0].sectionId)?.setActivity(group.nodes.map(() => 0), 0, true)
        }
      }
      this.#mapHoveredInstrument = undefined
      this.#mapHoveredSection = null
      this.#hoveredSections.clear()
      this.#hoveredInstrument = undefined
      this.#renderer.domElement.style.cursor = ''
      this.#onHoveredSectionsChange?.([])
    }
    this.#resize()
    if (active && this.#activitySource) this.refreshActivity()
  }

  refreshAnnotationLayout() {
    const identity = this.#annotationUI?.identity
    const layout = identity && this.#canonicalLayouts.get(identity)
    if (identity && layout) {
      layout.artwork = localArtwork(identity.querySelector<HTMLImageElement>('.map-identity-figure'), layout.anchor)
    }
    this.#maskFrame = undefined
    this.#labelLayoutDirty = true
    this.#scheduleFrame()
  }

  overviewBounds(viewport: { width: number; height: number }) {
    return projectedNodeBounds(this.#positions, { level: 'orchestra' }, viewport,
      this.#camera.fov, this.#config.camera.desktopOccupancy)
  }

  // Presentation only. Picking and navigation still use the original suppression.
  setMiniatureContextOpacity(opacity: number) {
    if (this.#miniatureContextOpacity === opacity) return
    this.#miniatureContextOpacity = opacity
    this.#scheduleFrame()
  }

  // Explore mode is a visual overview only. The semantic navigation and its
  // instrument highlighting stay untouched while the full formation is framed.
  setExperienceOverview(active: boolean, instant = false) {
    this.#experienceOverview = active
    // Update even settled sections: changing presentation does not change
    // their semantic emphasis, but the miniature needs brighter context.
    const interaction = this.#config.visuals.interaction
    for (const [id, appearance] of this.#sectionMaterials) {
      appearance.setState(this.#state[id], active ? interaction.minimapDimmedIntensity : interaction.dimmedIntensity)
    }
    if (active) this.#floor?.setVisible(false)
    this.#motion.finish()
    this.#experienceCameraTimeline?.kill()
    const focus = active
      ? contextualOverviewFocus(
        this.#positions,
        this.#camera.aspect,
        this.#camera.fov,
        this.#resizedWidth,
        this.#resizedHeight,
        this.#config.camera.desktopOccupancy,
      )
      : this.#navigationCameraFocus()
    const settle = () => {
      this.#camera.position.copy(focus.position)
      this.#cameraCenter.copy(focus.center)
      this.#camera.lookAt(this.#cameraCenter)
      if (!active) this.#floor?.setVisible(true)
      // The caption and figure are projected from this camera. Follow it
      // back from the wide exploration framing, or they stay where that
      // framing left them.
      this.#labelLayoutDirty = true
      this.#scheduleFrame()
    }
    const ghostVisibility = active ? 0 : 1
    if (instant || this.#motionPreference.matches || this.#debug) {
      this.#ghostOverviewVisibility.value = ghostVisibility
      settle()
      return
    }
    this.#experienceCameraTimeline = gsap.timeline({
      onUpdate: () => {
        this.#camera.lookAt(this.#cameraCenter)
        this.#labelLayoutDirty = true
        this.#scheduleFrame()
      },
      onComplete: settle,
    })
      .to(this.#camera.position, { ...focus.position, duration: 0.76, ease: 'power2.inOut' }, 0.05)
      .to(this.#cameraCenter, { ...focus.center, duration: 0.76, ease: 'power2.inOut' }, 0.05)
      .to(this.#ghostOverviewVisibility, { value: ghostVisibility, duration: 0.76, ease: 'power2.inOut' }, 0.05)
  }

  setNavigation(state: NavigationState, composition?: CompositionFrame) {
    const updatingComposition = this.#initializedNavigation && this.#composition !== composition &&
      Boolean(this.#composition || composition) && this.#composition?.groups === composition?.groups
      && sameNavigation(state, this.#navigation)
    this.#composition = composition
    if (updatingComposition && this.#annotationUI?.identity.dataset.traveling) {
      this.#refitAfterTravel = true
      return
    }
    if (updatingComposition) {
      this.#updateCameraFocus()
      this.#camera.position.copy(this.#cameraDestination)
      this.#cameraCenter.copy(this.#centerDestination)
      this.#camera.lookAt(this.#cameraCenter)
      this.#labelLayoutDirty = true
      this.#scheduleFrame()
      return
    }
    this.#entityLayouts = []
    if (!sameNavigation(state, this.#navigation)) {
      this.cancelEnsembleGestures()
      this.#canonicalLayouts = new WeakMap()
    }
    const previous = this.#navigation
    const interaction = this.#config.visuals.interaction
    const familyEmphasis = (interaction.familyIntensity - interaction.neutralIntensity)
      / Math.max(0.001, interaction.highlightedIntensity - interaction.neutralIntensity)
    const values: MotionValue[] = []
    const union = composition?.groups?.length
      ? new Set(nodesForTarget(this.#positions, { level: 'multiple', groups: composition.groups })) : null
    const unionSections = union && new Set([...union].map(node => node.sectionId))
    for (const id of Object.keys(this.#config.sections) as OrchestraSectionId[]) {
      const focused = unionSections ? unionSections.has(id) : state.level !== 'orchestra' && familySections(state.familyId).includes(id)
      values.push({ target: this.#targetState[id], values: { emphasis: state.level === 'orchestra' && !union ? 0 : focused ? familyEmphasis : -1 }, focused })
    }
    for (const node of this.#positions) {
      const inFamily = state.level !== 'orchestra' && familySections(state.familyId).includes(node.sectionId)
      const focused = union ? union.has(node) : state.level === 'instrument' && inFamily && node.instrument === state.instrumentId
      // The selected instrument keeps the family view's glow (its peers dim
      // around it); brighter levels are left to hover alone (in #animateFrame).
      const intensity = (union ? !focused : state.level === 'instrument' && inFamily && !focused)
        ? interaction.dimmedIntensity : interaction.familyIntensity
      values.push({ target: this.#navigationFocus.get(node.id)!, values: { value: intensity / Math.max(interaction.familyIntensity, 0.001) }, focused })
    }
    // Apply the selected highlight before hover is cleared so the family does
    // not fall back to neutral for the first beats of travel.
    for (const value of values) {
      if (value.focused && !composition && !this.#mapOnly) Object.assign(value.target, value.values)
    }
    this.#navigation = state
    if (this.#mapOnly) {
      this.#suppressionDestination.clear()
      if (state.level !== 'orchestra') {
        const active = new Set(nodesForTarget(this.#positions, state))
        for (const node of this.#positions) {
          if (!active.has(node)) this.#suppressionDestination.set(node.id, 0)
        }
      }
      this.#renderedSuppressionProgress = -1
    }
    this.#labelLayoutDirty = true
    this.#updateNodeSemanticStates()
    this.#mapHoveredInstrument = undefined
    this.#labelHoveredInstrument = undefined
    this.setHoveredSections([])
    this.#setMapHoveredSection(null)
    const heading = this.#annotationUI?.identity.querySelector('h1')
    heading?.style.removeProperty('--identity-tracking')
    heading?.removeAttribute('data-tracking-single-line')
    this.#updateCameraFocus()
    const reduced = this.#motionPreference.matches || this.#debug || !this.#initializedNavigation
    this.#labelNavigation = reduced ? state : previous
    this.#travelingTargetId = reduced ? undefined : travelingTargetId(previous, state)
    this.#labelsFollowTravel = !reduced
    // Keep the last rendered suppression when travel is interrupted. The
    // destination mask is derived separately from its canonical geometry.
    this.#suppressionFrom.clear()
    if (!reduced) for (const [id, opacity] of this.#suppression) this.#suppressionFrom.set(id, opacity)
    this.#travelProgress = reduced ? 1 : 0
    const departingLabel = this.#travelingTargetId
      ? this.#annotationUI?.labels.querySelector<HTMLElement>(`[data-target="${this.#travelingTargetId}"]`) ?? undefined
      : undefined
    // The preview caption needs an initial projection after React commits it.
    // The production map prepares its caption during fitting and submits the
    // first scene on the navigation ticker (or once after a reduced-motion snap).
    if (!this.#mapOnly && !(import.meta.env.DEV && this.#mapCalibration)) this.#render()
    this.#motion.travel({
      from: previous, to: state,
      camera: this.#camera.position, center: this.#cameraCenter,
      destination: this.#cameraDestination.clone(), destinationCenter: this.#centerDestination.clone(),
      values, reduced,
      planar: this.#mapOnly || Boolean(composition),
      cameraDuration: this.#mapOnly ? compositionDefaults.cameraDuration : composition?.settings.cameraDuration,
      departingLabel,
      settled: () => {
        if (this.#mapConstraintsPending) this.refreshMapConstraints()
      },
      onTravelProgress: progress => { this.#travelProgress = progress },
      handoff: () => {
        this.#labelNavigation = state
        this.#ghostFocusNavigation = state
        this.#travelingTargetId = undefined
        this.#labelsFollowTravel = false
        this.#labelLayoutDirty = true
      },
      update: fromTicker => {
        this.#camera.lookAt(this.#cameraCenter)
        if (import.meta.env.DEV && this.#mapCadence) this.#observeMapCamera()
        if (this.#mapOnly && fromTicker && this.#active && !document.hidden) {
          // The GSAP tick already runs on the browser animation clock. Render
          // this pose now instead of enqueueing it for a later browser frame.
          if (this.#animationFrame !== null) cancelAnimationFrame(this.#animationFrame)
          this.#animateFrame(performance.now(), true)
        } else this.#scheduleFrame()
      },
    })
    if (reduced) this.#render()
    this.#initializedNavigation = true
    this.#scheduleFrame()
  }

  // A node present under both the live and the not-yet-arrived navigation is
  // the same group being zoomed into or out of, rather than one fading in or
  // out. For it, take the lower of the live and not-yet-arrived focus: a
  // level increase (approaching a stronger look) is held at the lower,
  // pre-travel value until arrival, while a level decrease (withdrawing to a
  // weaker look) is already the lower value live, so it eases down through
  // the travel instead of holding then dropping abruptly on arrival. A node
  // present under only one of the two is fading in or out and always reacts
  // to the live navigation immediately.
  #ghostFocusForNode(node: Pick<OrchestraPosition, 'sectionId' | 'instrument'>) {
    const liveFocus = ghostFocusFor(this.#navigation, node)
    if (ghostPresentFor(this.#ghostFocusNavigation, node) <= 0 || ghostPresentFor(this.#navigation, node) <= 0) return liveFocus
    return Math.min(liveFocus, ghostFocusFor(this.#ghostFocusNavigation, node))
  }

  #applyGhostActivity() {
    const interaction = this.#config.visuals.interaction
    for (const group of this.#paletteGroups) {
      const ghosts = this.#ghosts.get(group.nodes[0].sectionId)
      if (!ghosts) continue
      const emphasis = this.#state[group.nodes[0].sectionId].emphasis
      ghosts.setActivity(
        group.nodes.map(node => ghostLiveWeight(
          node, this.#navigationFocus.get(node.id)?.value ?? 1, emphasis, interaction,
        )),
        group.nodes.map(node => this.#ghostFocusForNode(node)),
      )
      ghosts.update(this.#materialTime, this.#motionPreference.matches ? 0 : this.#ghostOverviewVisibility.value)
    }
  }

  #captionFrame(state: NavigationState, element = this.#annotationUI?.identity) {
    if (state.level === 'orchestra' || !element) return undefined
    const content = element.querySelector<HTMLElement>('.map-identity-content')
    if (!content) return undefined
    const width = this.#resizedWidth, height = this.#resizedHeight
    // Layout offsets, not client rects: around Explore the stage holding this
    // container is scaled and moved into the miniature (the bars are not), and
    // a frame measured then would stick to the camera after returning.
    const origin = layoutTop(this.#container)
    const header = element.closest('main')?.querySelector<HTMLElement>('.map-chrome--top')
    const footer = this.#annotationUI?.actions.parentElement
    const top = Math.max(0, header ? layoutTop(header) + header.offsetHeight - origin : 0) + 16
    const bottom = Math.min(height, footer ? layoutTop(footer) - origin : height) - 16
    const safe = { x: 16, y: top, width: Math.max(1, width - 32), height: Math.max(1, bottom - top) }
    const orientation = this.#orientationQuery.matches ? 'portrait' : 'landscape'
    const config = identityCaptionPlacement(state, orientation)
    const outside = config.side === 'outside' && config.edge !== 'center'
    const horizontalEdge = config.edge === 'left' || config.edge === 'right'
    // Leave room for both text and lights even on very short/narrow stages.
    // Gap affects edge separation, never the text box dimensions.
    // Only the text stack scrolls in exceptional cases; artwork stays free.
    const maxWidth = outside && horizontalEdge ? Math.max(1, safe.width / 2) : safe.width
    const maxHeight = outside && !horizontalEdge ? Math.max(1, safe.height / 2) : safe.height
    content.style.setProperty('--caption-max-width', `${maxWidth}px`)
    content.style.setProperty('--caption-max-height', `${maxHeight}px`)
    return { ...config, gap: resolveCaptionGap(config.edge, config.gap, { width, height }), safe, size: { width: content.offsetWidth, height: content.offsetHeight } }
  }

  #preferredFrameHeight() {
    const { preferredAspect } = this.#composition ?? {}
    return preferredAspect ? Math.min(this.#resizedHeight, this.#resizedWidth / preferredAspect) : this.#resizedHeight
  }

  #overviewDistance(width: number, height: number, playbackHeight: number) {
    const framingHeight = Math.max(1, height - playbackHeight)
    const overview = cameraFocus(this.#positions, { level: 'orchestra' }, width / framingHeight, this.#camera.fov,
      width, framingHeight, this.#config.camera.desktopOccupancy)
    return (overview.position.z - overview.center.z) * height / framingHeight
  }

  #measureCompositionCaption(state: NavigationState, element: HTMLElement | null | undefined, useScreenSizing = true) {
    if (state.level === 'orchestra' || !element || !this.#composition) return
    const content = element.querySelector<HTMLElement>('.map-identity-content')
    if (!content) return
    const profile = element.dataset.compositionProfile === 'portrait' ? 'portrait' : 'landscape'
    const width = this.#resizedWidth, height = this.#preferredFrameHeight()
    const { available } = compositionRects(width, height, this.#composition)
    const anchor = composedCaptionAnchor(state, profile)
    content.style.setProperty('--composition-group-unit', `${designUnit}px`)
    const authored = element.dataset.textLayout ? JSON.parse(element.dataset.textLayout) : undefined
    const typography = authored?.typography
    const customText = element.dataset.customText === 'true'
    const { edge } = anchor
    const horizontal = edge === 'left' || edge === 'right'
    const widthShare = (typography?.width as number | undefined) ?? 1
    const maxWidth = Math.max(1, available.width * (horizontal ? .48 : .95))
    content.style.setProperty('--caption-max-width', `${Math.min(maxWidth, Math.max(148, widthShare * 520))}px`)
    const sizing = useScreenSizing ? this.#composition.screenSizing : undefined
    const sizes = sizing && landscapeControlSizes(sizing, width, this.#resizedHeight, height)
    content.toggleAttribute('data-screen-sizing', Boolean(sizes))
    content.style.setProperty('--map-art-short-side', `${Math.min(width, height)}px`)
    if (sizes) {
      content.style.setProperty('--map-title-base', `${sizes.title}px`)
      content.style.setProperty('--map-breadcrumb-base', `${sizes.breadcrumb}px`)
      content.style.setProperty('--map-action-visible', `${sizes.diameter}px`)
      content.style.setProperty('--map-action-target', `${Math.max(minimumActionTarget, sizes.diameter)}px`)
      content.style.setProperty('--map-action-icon', `${sizes.icon}px`)
      content.style.setProperty('--map-action-border', `${sizes.border}px`)
      content.style.setProperty('--map-action-glow', String(sizes.glow))
      content.style.setProperty('--map-action-gap', `${sizes.spacing}px`)
    }
    const text: TextMeasurement[] = []
    const nodes = textElements.flatMap(id => {
      const node = content.querySelector<HTMLElement>(`[data-map-text="${id}"]`)
      if (!node) return []
      const options = customText && authored?.[id]
      if (options) {
        node.style.setProperty('--element-font-scale', String(options.scale))
        node.style.setProperty('--element-max-width', `${options.width * designUnit}px`)
      } else {
        node.style.removeProperty('--element-font-scale')
        node.style.removeProperty('--element-max-width')
        node.style.removeProperty('--element-x')
        node.style.removeProperty('--element-y')
      }
      return [{ id, node, options }]
    })
    const title = sizes && nodes.find(({ id }) => id === 'title')?.node
    if (title) {
      title.style.setProperty('--map-title-fit', '1')
      const intrinsicWidth = title.offsetWidth
      const widthLimit = Math.min(maxWidth, Number(authored?.title.width ?? 1.3) * designUnit)
      title.style.setProperty('--map-title-fit', String(fittedTitleScale(intrinsicWidth, widthLimit)))
    }
    const elements = nodes.flatMap(({ id, node, options }) => {
      const rect = { x: node.offsetLeft, y: node.offsetTop, width: node.offsetWidth, height: node.offsetHeight }
      if (!rect.width || !rect.height) return []
      if (options && id !== 'parent') text.push({ id, width: rect.width, height: rect.height, target: options.target,
        targetPoint: options.targetPoint, elementPoint: options.elementPoint, x: options.x, y: options.y })
      return [{ node, id, rect }]
    })

    const gap = Math.min(Math.max(8, resolveCaptionGap(edge, anchor.gap, { width, height })),
      (horizontal ? available.width : available.height) * 0.1)
    const size = { width: content.offsetWidth, height: content.offsetHeight }
    const shiftX = (Number(typography?.x) || 0) * designUnit * 1.3
    const shiftY = (Number(typography?.y) || 0) * designUnit
    const count = Number(content.querySelector<HTMLElement>('[data-map-actions]')?.dataset.mapActions)
    const actions = (authored?.actions ?? actionDefaults()) as ReturnType<typeof actionDefaults>
    const actionLayout = count ? {
      diameter: sizes ? Math.max(minimumActionTarget, sizes.diameter) : actionButtonDiameter(width, height),
      visibleDiameter: sizes?.diameter,
      spacing: sizes ? Math.max(0, sizes.spacing * Number(actions.spacing) / .04 -
        Math.max(0, minimumActionTarget - sizes.diameter)) : Number(actions.spacing),
      count, vertical: actions.arrangement === 'vertical', besideTitle: state.level === 'family',
    } : undefined
    const caption: CompositionCaption = { edge, align: anchor.align, gap, size, actions: actionLayout, text: customText ? text : undefined, offsetUnit: designUnit, screenSized: Boolean(sizes),
      flow: { elements, align: typography?.align },
      offsetX: edge === 'left' ? Math.min(0, shiftX) : edge === 'right' ? Math.max(0, shiftX) : shiftX,
      offsetY: edge === 'top' ? Math.min(0, shiftY) : edge === 'bottom' ? Math.max(0, shiftY) : shiftY }
    this.#captionMeasurements.set(element, caption)
    return { caption, elements }
  }

  #resolveCompositionLayout(state: NavigationState, element: HTMLElement, world: NonNullable<ReturnType<typeof groupBounds>>) {
    const framingCaption = this.#composition?.screenSizing && element === this.#annotationUI?.identity
      ? this.#measureCompositionCaption(state, element, false)?.caption : undefined
    const measured = this.#measureCompositionCaption(state, element)
    if (!measured) return
    const { caption, elements } = measured
    const space = compositionSpace(world)
    const anchor = anchorPoint(space.group, element.dataset.artworkAnchor ?? 'center')
    const content = element.querySelector<HTMLElement>('.map-identity-content')!
    content.style.setProperty('--group-artwork-x', `${anchor.x}px`)
    content.style.setProperty('--group-artwork-y', `${anchor.y}px`)
    const artwork = localArtwork(element.querySelector<HTMLImageElement>('.map-identity-figure'), anchor)
    const result = { space, caption, elements, anchor, artwork, framingCaption }
    this.#canonicalLayouts.set(element, result)
    if (element === this.#annotationUI?.identity) this.#maskFrame = undefined
    return result
  }

  #refreshCaptionFit() {
    const identity = this.#annotationUI?.identity
    if (!this.#composition || !identity || identity.dataset.traveling || this.#navigation.level === 'orchestra') return
    const content = identity.querySelector<HTMLElement>('.map-identity-content')
    const measurement = this.#captionMeasurements.get(identity)
    if (!content || !measurement || (content.offsetWidth === measurement.size.width && content.offsetHeight === measurement.size.height)) return
    this.#updateCameraFocus()
    this.#camera.position.copy(this.#cameraDestination)
    this.#cameraCenter.copy(this.#centerDestination)
    this.#camera.lookAt(this.#cameraCenter)
    this.#labelLayoutDirty = true
    this.#scheduleFrame()
  }

  #selectionScale(composition: CompositionFrame) {
    return Math.min(1, composition.settings.selectionScale * (Number(composition.art?.sections.focus.zoom) || 1))
  }

  setMapCalibration(draw?: (frame: MapFrame, position: THREE.Vector3) => boolean) {
    if (!import.meta.env.DEV) return
    this.#motion.finish()
    this.#mapCalibration = draw
    this.#applyResizedFocus(this.#resizedWidth, this.#resizedHeight)
    if (draw && this.#mapFrame) draw(this.#mapFrame, this.#camera.position)
    this.#scheduleFrame()
  }

  requestMapCalibrationFrame() {
    if (import.meta.env.DEV) this.#scheduleFrame()
  }

  setMapCaptionMeasurement(measure: (frame: MapFrame) => MapFrame['captionSize']) {
    this.#measureMapCaption = measure
  }

  setMapEnsembleExtent(portrait: boolean, extent: number) {
    if (this.#ensembleExtent?.portrait === portrait && Math.abs(this.#ensembleExtent.extent - extent) < .5) return
    this.#ensembleExtent = { portrait, extent }
    this.refreshMapConstraints()
  }

  refreshMapConstraints() {
    if (this.#disposed || (import.meta.env.DEV && this.#mapCalibration) || this.#experienceOverview) return
    if (this.#motion.traveling) {
      this.#mapConstraintsPending = true
      return
    }
    this.#mapConstraintsPending = false
    this.#applyResizedFocus(this.#resizedWidth, this.#resizedHeight)
    this.#scheduleFrame()
  }

  refreshMapCaptionFrame() {
    if (this.#disposed || (import.meta.env.DEV && this.#mapCalibration) || !this.#mapFrame?.protectedFit) return
    this.#motion.finish()
    this.#applyResizedFocus(this.#resizedWidth, this.#resizedHeight)
    this.#scheduleFrame()
  }

  setContextualMapLayout(notify: (frame: MapFrame) => void) {
    this.#onContextualMapLayout = notify
  }

  setMapArtwork(draw: (frame: MapFrame, position: Readonly<THREE.Vector3>, travelProgress: number) => void) {
    this.#mapArtwork = draw
    if (this.#mapFrame) draw(this.#mapFrame, this.#camera.position, this.#travelProgress)
  }

  setMapConductor(draw?: (x: number, y: number, diameter: number, settled: boolean) => void) {
    this.#mapConductor = draw
    if (draw) this.#scheduleFrame()
  }

  setMapCadenceObserver(observe?: MapCadenceObserver) {
    if (!import.meta.env.DEV) return
    if (observe && !this.#mapCadence) {
      this.#mapCadenceAutoReset = this.#renderer.info.autoReset
      this.#renderer.info.autoReset = false
    } else if (!observe && this.#mapCadence) {
      this.#renderer.info.autoReset = this.#mapCadenceAutoReset
    }
    this.#mapCadence = observe
    this.#mapCadencePose = undefined
  }

  #observeMapCamera() {
    const { position, quaternion } = this.#camera
    const previous = this.#mapCadencePose
    if (!previous) {
      this.#mapCadencePose = { position: position.clone(), rotation: quaternion.clone() }
    } else if (!previous.position.equals(position) || !previous.rotation.equals(quaternion)) {
      previous.position.copy(position)
      previous.rotation.copy(quaternion)
      this.#mapCadence?.('cameraPoseChanges')
    }
  }

  setMapRenderIsolation(bloom: boolean, idle: boolean) {
    if (!import.meta.env.DEV) return
    this.#bloomPass.enabled = bloom && this.#config.visuals.glow.enabled && !this.#debug
    this.#bloomPass.dirty = true
    this.#mapIdleAnimation = idle
    this.#scheduleFrame()
  }

  setMapIllustrationIntent(listener: (navigation?: NavigationState) => void) {
    this.#mapIllustrationIntent = listener
  }

  setMapDebug(draw?: (frame: MapFrame, position: Readonly<THREE.Vector3>) => void) {
    if (!import.meta.env.DEV) return
    this.#mapDebug = draw
    if (draw && this.#mapFrame) draw(this.#mapFrame, this.#camera.position)
  }

  setMapHitDebug(draw?: MapHitDebugDraw) {
    if (!import.meta.env.DEV) return
    this.#mapHitDebug = draw
    if (draw && this.#mapFrame) this.#drawMapHitDebug(this.#mapFrame)
  }

  #mapHitProjection(frame: MapFrame) {
    return compositionCamera(frame.viewport, this.#camera.fov, this.#camera.position, -this.#pointerPlane.constant)
  }

  #drawMapHitDebug(frame: MapFrame) {
    this.#mapHitDebug?.(frame, eligibleGroupHitRegions(this.#mapHitRegions, this.#navigation), this.#mapHitProjection(frame))
  }

  mapNavigationAt(clientX: number, clientY: number) {
    const frame = this.#mapFrame
    if (!this.#active || this.#debug || this.#navigationBlocked || !frame) return
    const bounds = this.#renderer.domElement.getBoundingClientRect()
    if (!bounds.width || !bounds.height || clientX < bounds.left || clientX > bounds.right
      || clientY < bounds.top || clientY > bounds.bottom) return
    const { scale, translation } = this.#mapHitProjection(frame)
    if (!Number.isFinite(scale) || scale <= 0) return
    const x = (clientX - bounds.left) * frame.viewport.width / bounds.width
    const y = (clientY - bounds.top) * frame.viewport.height / bounds.height
    const point = { x: (x - translation.x) / scale, y: (translation.y - y) / scale }
    return resolveGroupHit(eligibleGroupHitRegions(this.#mapHitRegions, this.#navigation), this.#navigation, point)
  }

  #navigationCameraFocus() {
    const width = this.#resizedWidth, height = this.#resizedHeight
    if (this.#mapOnly && width > 0 && height > 0) {
      const key = navigationPath(this.#navigation)
      let bounds = this.#mapGroupBounds.get(key)
      if (!bounds) {
        const nodes = nodesForTarget(this.#positions, this.#navigation)
        const geometry = groupBounds(nodes)
        const glow = groupBounds(nodes, 1.35)
        if (geometry && glow) {
          bounds = { nodes: geometry, glow }
          this.#mapGroupBounds.set(key, bounds)
        }
      }
      if (bounds) {
        const style = getComputedStyle(this.#container)
        const inset = (edge: string) => parseFloat(style.getPropertyValue(`--map-safe-${edge}`)) || 0
        const safe = { left: inset('left'), right: inset('right'), top: inset('top'), bottom: inset('bottom') }
        const playbackHeight = parseFloat(style.getPropertyValue('--map-playback-height'))
        const frame = frameMap(width, height, this.#config.camera.fov, this.#config.camera.desktopOccupancy,
          this.#positions, bounds.nodes, this.#navigation, safe, bounds.glow, undefined,
          this.#ensembleExtent?.portrait === (width <= height) ? this.#ensembleExtent.extent : undefined,
          Number.isFinite(playbackHeight) ? Math.max(0, playbackHeight) : undefined)
        if (this.#navigation.level !== 'orchestra') {
          frame.captionSize = this.#measureMapCaption?.(frame)
          frame.protectedFit = !import.meta.env.DEV || !this.#mapCalibration
          if (frame.protectedFit) fitProtectedComposition(frame)
        }
        this.#mapFrame = frame
        if (this.#experienceOverview) this.#onContextualMapLayout?.(frame)
        this.#camera.fov = frame.renderFov
        this.#camera.updateProjectionMatrix()
        return { position: new THREE.Vector3(...frame.position), center: new THREE.Vector3(...frame.center) }
      }
    }
    const base = () => cameraFocus(this.#positions, this.#navigation, this.#camera.aspect, this.#camera.fov,
      width, height, this.#config.camera.desktopOccupancy)
    const composition = this.#composition
    if (composition && width > 0 && height > 0) {
      const target = composition.groups?.length ? { level: 'multiple' as const, groups: composition.groups } : this.#navigation
      const bounds = groupBounds(nodesForTarget(this.#positions, target))
      if (!bounds) return base()
      const { stage, padded, placement } = compositionRects(width, height, composition)
      const overviewDistance = this.#overviewDistance(width, height, composition.insets.bottom)
      const identity = this.#annotationUI?.identity
      const layout = identity && this.#resolveCompositionLayout(this.#navigation, identity, bounds)
      const maxZoom = target.level === 'orchestra' ? 1 :
        (composition.art?.sections.focus.maxZoom as number | undefined) ?? composition.settings.maxZoom
      const selectionScale = target.level === 'orchestra' ? 1 : this.#selectionScale(composition)
      const framingCaption = layout?.framingCaption ?? layout?.caption
      const preferredHeight = this.#preferredFrameHeight()
      let canonical: Parameters<typeof fitComposition>[8]
      if (framingCaption && preferredHeight + .02 < height) {
        const preferred = compositionRects(width, preferredHeight, composition)
        const overview = this.#overviewDistance(width, preferredHeight, composition.insets.bottom)
        const fit = fitComposition(bounds, preferred.stage, preferred.padded, this.#camera.fov, overview,
          maxZoom, selectionScale, framingCaption)
        const group = { x: 0, y: 0, width: fit.bounds.width, height: fit.bounds.height }
        const { block, text } = compositionCaptionLayout(group, framingCaption)
        const desiredDistance = (fit.position[2] - bounds.depth) * height / preferredHeight *
          Math.min(1, preferred.padded.height / padded.height)
        canonical = { group, framing: text?.size ? rectUnion([...text.values()]) : block, desiredDistance }
      }
      let fit = fitComposition(bounds, stage, padded, this.#camera.fov, overviewDistance, maxZoom,
        canonical ? 1 : selectionScale, framingCaption, canonical, placement)
      if (layout?.framingCaption) {
        // Keep the existing virtual camera pose if the newly sized controls
        // fit there. A larger essential caption may still need a safe refit.
        const group = { ...fit.bounds, x: 0, y: 0 }
        const { block, text } = compositionCaptionLayout(group, layout.caption)
        const rect = text?.size ? rectUnion([...text.values()]) : block
        const label = { ...rect, x: rect.x + fit.bounds.x, y: rect.y + fit.bounds.y }
        const combined = rectUnion([fit.bounds, label])
        const safe = placement?.limits ?? padded
        const outside = combined.x < safe.x - .02 || combined.y < safe.y - .02 ||
          combined.x + combined.width > safe.x + safe.width + .02 || combined.y + combined.height > safe.y + safe.height + .02
        fit = outside ? fitComposition(bounds, stage, padded, this.#camera.fov, overviewDistance, maxZoom,
          selectionScale, layout.caption, undefined, placement, fit.position[2] - bounds.depth) : { ...fit, label, combined }
      }
      this.#destinationFrame = fit
      composition.onFrame?.(fit)
      return { position: new THREE.Vector3(...fit.position), center: new THREE.Vector3(...fit.center) }
    }
    return frameOutsideCaption(this.#positions, this.#navigation, base(), { width, height }, this.#camera.fov, this.#captionFrame(this.#navigation))
  }

  #updateCameraFocus() {
    const focus = this.#navigationCameraFocus()
    this.#cameraDestination.copy(focus.position)
    this.#centerDestination.copy(focus.center)
  }

  #pickProjectedEntity(clientX: number, clientY: number) {
    if (this.#annotationUI?.labels.inert) return undefined
    const rect = this.#container.getBoundingClientRect()
    const point = {
      x: (clientX - rect.left) * this.#resizedWidth / rect.width,
      y: (clientY - rect.top) * this.#resizedHeight / rect.height,
    }
    // pickEntity's broad group-box fallback intentionally covers the gap
    // between a family's own nodes (see entity-layout.mjs); at orchestra
    // depth that's dead space the mouse can sit in (e.g. above the
    // conductor) while still registering as a family hover/click, which is
    // exactly the over-eager highlighting this was asked to stop doing — so
    // every depth now follows the lights/label only, like family depth
    // already did.
    const id = pickEntityNearMarks(this.#entityLayouts, point)
    return mapLabels(this.#config, this.#navigation).find(target => target.id === id)
  }

  // What the floating overlays must stay inside and off, in container px: the stage between the bars, and
  // the typography and controls as far as they are showing (the caption,
  // the map labels, and anything marked in the markup: the Play button and
  // its copy).
  #overlayLayout(origin: DOMRect, safeTop: number, safeBottom: number, width: number) {
    const toContainer = (rect: DOMRect): SpotRect => ({ x: rect.left - origin.left, y: rect.top - origin.top, width: rect.width, height: rect.height })
    const shown = (element: HTMLElement) => element.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) ?? true
    const labels = this.#entityLayouts.filter(entity => {
      const element = this.#annotationUI?.labels.querySelector<HTMLElement>(`[data-target="${entity.id}"]`)
      return element && shown(element)
    }).map(entity => entity.label)
    const marked = [...(this.#container.closest('main')?.querySelectorAll<HTMLElement>('[data-invitation-obstacle]') ?? [])]
    const caption = this.#annotationUI?.identity.querySelector<HTMLElement>('.map-identity-content')
    const obstacles = [
      ...labels,
      ...[...marked, ...(caption ? [caption] : [])].filter(shown).map(element => toContainer(element.getBoundingClientRect())),
    ].filter(rect => rect.width >= 4 && rect.height >= 4)
    const margin = OVERLAY_EDGE_MARGIN
    return { safe: { x: margin, y: safeTop + margin, width: width - margin * 2, height: safeBottom - safeTop - margin * 2 }, obstacles }
  }

  // Places the shown overlays (free-spot.ts): each at its favoured anchors
  // (corners or the middle of the top or bottom edge of the stage between
  // the bars) when free, else the free anchor nearest the constellation,
  // else in the emptiest part of the stage near it. Only active lights hold
  // them off: all of them at the full orchestra, the view's own deeper in
  // (constellation-scope.ts), where the rest are dimmed and may be covered.
  // Never the typography or controls, nor an overlay placed before.
  #placeOverlays(projectNode: (node: OrchestraPosition) => SpotRect, layout: { safe: SpotRect; obstacles: SpotRect[] }) {
    const scope = new Set(constellationScope(this.#config, this.#navigation, this.#positions).map(({ node }) => node.id))
    const lights = this.#positions.filter(node => node.visible !== false)
    const own = lights.filter(node => scope.has(node.id)).map(projectNode)
    const active = this.#navigation.level === 'orchestra' ? lights.map(projectNode) : own
    const middle = own.length ? {
      x: own.reduce((sum, circle) => sum + circle.x + circle.width / 2, 0) / own.length,
      y: own.reduce((sum, circle) => sum + circle.y + circle.height / 2, 0) / own.length,
    } : undefined
    const hard = [...layout.obstacles, ...active]
    for (const id of OVERLAY_IDS) {
      const request = this.#overlays.get(id)
      if (!request) continue
      const size = { width: request.width, height: request.height }
      const spot = findFreeSpot({ size, area: layout.safe, hard, near: middle, prefer: request.prefer })
      if (spot) hard.push({ ...spot, ...size })
      this.#onOverlayPlacement?.(id, spot ? { ...spot, ...size } : null)
    }
  }

  // An SVG-ready miniature of the current view's constellation, projected
  // through the camera as it is now (constellation-capture.ts). On demand
  // only: the caller captures once the view has settled.
  captureConstellation(frame?: MiniatureFrame) {
    return captureConstellation({
      config: this.#config,
      navigation: this.#navigation,
      groups: this.#paletteGroups,
      camera: this.#camera,
      viewport: { width: this.#resizedWidth, height: this.#resizedHeight },
      frame,
    })
  }

  // While requested, an overlay is placed in free stage space on every
  // label layout (so it follows resizes); null hides it.
  setOverlay(id: OverlayId, request: OverlayRequest | null) {
    const current = this.#overlays.get(id)
    if (request && current && request.width === current.width && request.height === current.height
      && request.prefer.join() === current.prefer.join()) return
    if (!request && !current) return
    if (request) this.#overlays.set(id, request)
    else {
      this.#overlays.delete(id)
      this.#onOverlayPlacement?.(id, null)
    }
    // The others may move into, or out of, the space it takes.
    this.#labelLayoutDirty = true
    this.#scheduleFrame()
  }

  setNavigationBlocked(blocked: boolean) {
    this.#navigationBlocked = blocked
    if (blocked) this.cancelEnsembleGestures()
  }

  // While an instrument's 3D model prepares, its own lights ripple toward the
  // camera and back, their light moving with them (see
  // loading-wave.ts), holding the selected-hover brightness throughout. null
  // lets them blend back to rest. onCycle runs once visuals.loadingWave.
  // minimumCycles of the wave have played (at once under reduced motion).
  setLoadingInstrument(instrument: OrchestraInstrument | null, onCycle?: () => void) {
    if (instrument === this.#loadingInstrument) return
    this.#loadingInstrument = instrument
    this.#onLoadingCycle = instrument ? onCycle : undefined
    if (instrument && instrument !== this.#wavingInstrument) {
      this.#wavingInstrument = instrument
      this.#loadingWeight = 0
      this.#loadingTime = 0
      this.#loadingPeriod = 0
      this.#loadingPhasesDirty = true
    }
    this.#loadingCycleStart = this.#loadingTime
    this.#scheduleFrame()
  }

  #updateLoadingPhases(instrument: OrchestraInstrument) {
    const nodes = this.#positions.filter(node => node.instrument === instrument && node.visible !== false)
    this.#loadingPeriod = loadingWavePeriod(nodes.length, this.#config.visuals.loadingWave)
    // Aspect-corrected NDC, so the wave direction and spacing are isotropic on screen.
    const phases = loadingWavePhases(nodes.map(node => {
      const point = this.#projectScratch.set(...node.position).project(this.#camera)
      return { x: point.x * this.#camera.aspect, y: point.y }
    }), this.#config.visuals.loadingWave)
    this.#loadingPhases = new Map(nodes.map((node, index) => [node.id, phases[index]]))
    this.#loadingPhasesDirty = false
  }

  setEnsembleAddition(addition: EnsembleAddition) {
    this.#ensembleAddition = addition
  }

  ensembleDirection() {
    if (!this.#active || this.#navigationBlocked || this.#debug || this.#motion.traveling) return undefined
    return this.#ensembleAddition?.direction()
  }

  cancelEnsembleGestures() {
    if (this.#adding) this.#pointerDragged = true
    this.#clearMapAddition()
    this.#ensembleAddition?.cancelRemoval?.()
  }

  #clearMapAddition() {
    const adding = this.#adding
    this.#adding = undefined
    if (adding?.feedback) this.#ensembleAddition?.feedback()
  }

  #blurMapPointer = () => {
    this.cancelEnsembleGestures()
    this.#mapPointerId = undefined
    this.#pointerDragged = true
  }

  #handlePointerDown = (event: PointerEvent) => {
    if (!this.#active) return
    if (event.pointerType === 'touch') this.#handlePointerLeave()
    if (this.#mapOnly) {
      if (!event.isPrimary) {
        this.#pointerDragged = true
        this.cancelEnsembleGestures()
        return
      }
      if (event.button !== 0) return
      if (this.#mapPointerId !== undefined) {
        this.cancelEnsembleGestures()
        if (this.#mapPointerId !== event.pointerId) return
      }
      if (event.target !== this.#renderer.domElement) {
        this.#pointerStartedOnCanvas = false
        return
      }
      this.#mapPointerId = event.pointerId
    }
    this.#pointerOrigin.set(event.clientX, event.clientY)
    this.#pointerDragged = false
    this.#pointerStartedOnCanvas = this.#mapOnly ? event.target === this.#renderer.domElement : event.target instanceof HTMLCanvasElement
    const group = this.#navigation
    if (!this.#pointerStartedOnCanvas || group.level === 'orchestra') return
    const direction = this.ensembleDirection()
    // A hit on a child region in a family view adds the viewed family.
    if (direction && this.#ensembleAddition?.canPin(group) && this.mapNavigationAt(event.clientX, event.clientY)?.winner) {
      this.#adding = { group, direction, track: directionalGesture(direction, event.clientX, event.clientY) }
      this.#pointerDirty = false
    }
  }

  #trackMapDrag = (event: PointerEvent) => {
    if (this.#mapPointerId !== event.pointerId) return
    if (event.pointerType === 'mouse' && !(event.buttons & 1)) {
      this.#blurMapPointer()
      return
    }
    if (Math.hypot(event.clientX - this.#pointerOrigin.x, event.clientY - this.#pointerOrigin.y) > tapDistance) this.#pointerDragged = true
    const adding = this.#adding
    if (!adding) return
    if (this.ensembleDirection() !== adding.direction) {
      this.cancelEnsembleGestures()
      return
    }
    const result = adding.track(event.clientX, event.clientY)
    if (result.intent !== 'directional') return
    const feedback = result.ready ? 'ready' : 'tracking'
    if (feedback === adding.feedback) return
    adding.feedback = feedback
    this.#ensembleAddition?.feedback(feedback)
  }

  #endMapPointer = (event: PointerEvent) => {
    if (this.#mapPointerId !== event.pointerId) return
    this.#mapPointerId = undefined
    if (Math.hypot(event.clientX - this.#pointerOrigin.x, event.clientY - this.#pointerOrigin.y) > tapDistance) this.#pointerDragged = true
    const adding = this.#adding
    this.#clearMapAddition()
    if (event.type !== 'pointerup') {
      this.#pointerDragged = true
      return
    }
    if (adding && this.ensembleDirection() === adding.direction && adding.track(event.clientX, event.clientY).ready) {
      this.#pointerDragged = true
      this.#ensembleAddition?.add(adding.group)
    }
  }

  #emptyMapAction?: () => boolean

  setEmptyMapAction(action?: () => boolean) { this.#emptyMapAction = action }

  #handleClick = (event: MouseEvent) => {
    if (!this.#active || this.#navigationBlocked || this.#pointerDragged || this.#pointerOrigin.distanceTo(new THREE.Vector2(event.clientX, event.clientY)) > tapDistance) return
    if (!acceptCanvasNavigation({
      debug: this.#debug,
      defaultPrevented: event.defaultPrevented,
      targetIsCanvas: this.#mapOnly ? event.target === this.#renderer.domElement : event.target instanceof HTMLCanvasElement,
      traveling: Boolean(this.#annotationUI?.labels.inert),
      pointerStartedOnCanvas: this.#pointerStartedOnCanvas,
    })) return
    if (this.#mapOnly) {
      this.#pointerStartedOnCanvas = false
      const hit = this.mapNavigationAt(event.clientX, event.clientY)
      if (hit && !hit.winner && this.#emptyMapAction?.()) return
      if (hit?.destination) this.#onNavigate?.(hit.destination)
      return
    }
    const inside = this.#preparePointerRay(event.clientX, event.clientY)
    const target = inside ? this.#mapClickTarget(event.clientX, event.clientY) : undefined
    // At instrument depth the selected instrument's own lights are its way
    // in; a click between them, inside its region, still just keeps it
    // selected (clickDestination).
    if (inside && this.#selectionAction && this.#selectedInstrumentNodeHit()) {
      this.#selectionAction()
      return
    }
    const destination = clickDestination(this.#navigation, target)
    if (destination) this.#onNavigate?.(destination)
  }

  #mapClickTarget(clientX: number, clientY: number): NavigationState | undefined {
    if (this.#navigation.level === 'instrument') {
      return this.#selectedClusterContains() ? this.#navigation : undefined
    }
    return this.#pickProjectedEntity(clientX, clientY)?.state
      ?? this.#activeMapTarget()
      ?? (this.#navigation.level === 'family' && this.#selectedClusterContains() ? this.#navigation : undefined)
  }

  // Instrument depth's hover and click target (into the 3D inspector).
  // An instrument of up to three lights is selected on the lights
  // themselves; with more, on the shape they form (light-shape.ts), so the
  // gaps between them count too. A hit on another instrument's light is
  // never this instrument's, even inside its shape.
  #selectedInstrumentNodeHit() {
    if (this.#navigation.level !== 'instrument') return false
    const instrumentId = this.#navigation.instrumentId
    const hit = this.#pickNodeFromRay()
    const hitInstrument = hit && this.#positions.find(node => node.id === hit.nodeId)?.instrument
    if (hit) return hitInstrument === instrumentId
    let shape = this.#lightShapes.get(instrumentId)
    if (shape === undefined) {
      const lights = this.#positions.filter(node => node.visible !== false && node.instrument === instrumentId)
      shape = lights.length < SHAPE_MIN_LIGHTS ? null : {
        hull: convexHull(lights.map(node => ({ x: node.position[0], y: node.position[1] }))),
        margin: Math.max(...lights.map(node => node.radius)),
      }
      this.#lightShapes.set(instrumentId, shape)
    }
    if (!shape) return false
    const point = this.#raycaster.ray.intersectPlane(this.#pointerPlane, this.#pointerWorld)
    return !!point && withinShape(point, shape.hull, shape.margin)
  }

  #selectedClusterContains() {
    if (this.#navigation.level === 'orchestra') return false
    const sections = familySections(this.#navigation.familyId)
    const hit = this.#pickNodeFromRay()
    // A visible light outside the selection always counts as a click away.
    if (hit && !sections.includes(hit.sectionId)) return false
    if (this.#navigation.level === 'instrument') {
      if (hit && this.#positions.find(node => node.id === hit.nodeId)?.instrument !== this.#navigation.instrumentId) return false
      return this.#pickInstrumentRegion()?.instrument === this.#navigation.instrumentId
    }
    const point = this.#raycaster.ray.intersectPlane(this.#pointerPlane, this.#pointerWorld)
    if (!point) return false
    this.#pointerPoint.set(point.x, point.y)
    // Families can have separated lobes (notably Strings around Woodwinds);
    // nearest-real-node naturally handles that without needing one
    // enclosing hull per lobe.
    const section = this.#sectionRegionAt(this.#pointerPoint)
    return !!section && sections.includes(section)
  }

  #activeMapTarget(): NavigationState | undefined {
    if (this.#navigation.level === 'orchestra') {
      const section = this.#pickNodeFromRay()?.sectionId ?? this.#pickSectionRegion()
      const family = section ? sectionFamily(section) : undefined
      return family ? { level: 'family', familyId: family } : undefined
    }
    if (this.#navigation.level !== 'family') return undefined
    const group = this.#pickInstrumentRegion()
    return group
      ? { level: 'instrument', familyId: this.#navigation.familyId, instrumentId: group.instrument }
      : undefined
  }

  #handlePointerMove = (event: PointerEvent) => {
    if (!this.#mapOnly && Math.hypot(event.clientX - this.#pointerOrigin.x, event.clientY - this.#pointerOrigin.y) > 8) this.#pointerDragged = true
    if (!this.#active || this.#adding || event.pointerType !== 'mouse') return
    this.#pointerClient.set(event.clientX, event.clientY)
    this.#pointerDirty = true
    this.#scheduleFrame()
  }

  #updatePointerHover() {
    const inside = this.#resolvePointerHover()
    if (this.#mapIllustrationIntent) {
      const hit = inside ? this.mapNavigationAt(this.#pointerClient.x, this.#pointerClient.y) : undefined
      this.#mapIllustrationIntent(hit?.winner && hit.destination)
    }
    // Decided last: the hover bookkeeping above clears the cursor at this
    // depth. Same hit test as the click (#selectedInstrumentNodeHit).
    if (this.#navigation.level === 'instrument') {
      this.#renderer.domElement.style.cursor = inside && this.#selectionAction && this.#selectedInstrumentNodeHit() ? 'pointer' : ''
    }
  }

  // Returns whether the pointer is over the canvas.
  #resolvePointerHover() {
    this.#pointerDirty = false
    if (!this.#preparePointerRay(this.#pointerClient.x, this.#pointerClient.y)) {
      this.#mapHoveredInstrument = undefined
      this.#setMapHoveredSection(null)
      return false
    }
    const destination = this.#pickProjectedEntity(this.#pointerClient.x, this.#pointerClient.y)
    if (destination) {
      this.#mapHoveredInstrument = destination.state.level === 'instrument' ? destination.state.instrumentId : undefined
      this.#setMapHoveredSection(destination.sectionIds[0])
      return true
    }
    const hit = this.#pickNodeFromRay()
    const instrument = this.#pickInstrumentRegion()
    // At instrument depth only a light of the selected instrument counts as
    // hovering it — then all of its lights brighten together (the boost in
    // #animateFrame applies per instrument); its region alone doesn't.
    this.#mapHoveredInstrument = this.#navigation.level === 'instrument'
      ? this.#selectedInstrumentNodeHit() ? this.#navigation.instrumentId : undefined
      : instrument?.instrument
    this.#setMapHoveredSection(this.#navigation.level === 'family'
      ? instrument?.sectionId ?? null : hit?.sectionId ?? this.#pickSectionRegion())
    return true
  }

  #pickInstrumentRegion() {
    if (this.#navigation.level === 'orchestra') return undefined
    const sections = familySections(this.#navigation.familyId)
    const candidates = this.#instrumentHoverNodes.filter(node => sections.includes(node.sectionId))
    // Exact node hits win; padding overlaps resolve to the nearest actual node.
    const hit = this.#pickNodeFromRay()
    if (hit) return candidates.find(node => node.id === hit.nodeId)
    const point = this.#raycaster.ray.intersectPlane(this.#pointerPlane, this.#pointerWorld)
    if (!point) return undefined
    this.#pointerPoint.set(point.x, point.y)
    const padding = this.#config.sectionHoverRegions.padding * this.#config.orchestraScale
    let best: typeof candidates[number] | undefined
    let bestDistance = Infinity
    for (const node of candidates) {
      if ((this.#suppression.get(node.id) ?? 1) <= .01) continue
      const distance = node.point.distanceTo(this.#pointerPoint) - node.radius
      if (distance <= padding && distance < bestDistance) {
        bestDistance = distance
        best = node
      }
    }
    return best
  }

  // Nearest real node within `padding` of its own edge, or null — never a
  // hand-drawn polygon's interior, so empty space between sparse/non-convex
  // node clusters can't claim a section no node actually occupies.
  #sectionRegionAt(point: THREE.Vector2): OrchestraSectionId | null {
    const padding = this.#config.sectionHoverRegions.padding * this.#config.orchestraScale
    let bestSection: OrchestraSectionId | null = null
    let bestDistance = Infinity
    for (const node of this.#sectionHoverNodes) {
      if ((this.#suppression.get(node.id) ?? 1) <= .01) continue
      const distance = node.point.distanceTo(point) - node.radius
      if (distance <= padding && distance < bestDistance) {
        bestDistance = distance
        bestSection = node.sectionId
      }
    }
    return bestSection
  }

  #pickSectionRegion(): OrchestraSectionId | null {
    if (!this.#sectionHoverNodes.length) return null
    const worldPoint = this.#raycaster.ray.intersectPlane(this.#pointerPlane, this.#pointerWorld)
    if (!worldPoint) return null
    this.#pointerPoint.set(worldPoint.x, worldPoint.y)
    return this.#sectionRegionAt(this.#pointerPoint)
  }

  #handlePointerLeave = () => {
    if (!this.#active) return
    this.#mapIllustrationIntent?.()
    this.#mapHoveredInstrument = undefined
    this.#scheduleFrame()
    this.#pointerDirty = false
    this.#setMapHoveredSection(null)
  }

  #handleMotionPreference = () => {
    if (this.#motionPreference.matches) this.#motion.finish()
    this.#scheduleFrame()
  }

  #canAnimateMaterial() {
    if (!this.#active || this.#motionPreference.matches || document.hidden) return false
    if (import.meta.env.DEV && !this.#mapIdleAnimation) return false
    for (const ghosts of this.#ghosts.values()) if (ghosts.mesh.visible) return true
    if (this.#config.visuals.idleAnimation.enabled) return true
    return this.#config.visuals.nodes.idle.enabled && this.#paletteGroups.some(({ nodes }) => {
      const state = this.#state[nodes[0].sectionId]
      return (1 - Math.abs(state.emphasis)) * (1 - state.activity) > 0.001
    })
  }

  #mapIsEngaged() {
    return this.#hoveredSections.size > 0
      || !!this.#mapHoveredInstrument
      || !!this.#labelHoveredInstrument
      || this.#navigation.level !== 'orchestra'
  }

  #highlightActive() {
    return Object.values(this.#state).some(state => Math.abs(state.emphasis) > 0.02)
  }

  // Idle never shares the stage with hover or selection; it eases back after.
  #idleTargetWeight() {
    if (!this.#config.visuals.idleAnimation.enabled || this.#motionPreference.matches) return 0
    if (this.#mapIsEngaged() || this.#highlightActive()) return 0
    return 1
  }

  #handleVisibility = () => {
    if (this.#animationFrame !== null) cancelAnimationFrame(this.#animationFrame)
    this.#animationFrame = null
    this.#lastFrameTime = null
    if (!document.hidden) this.#scheduleFrame()
  }

  #scheduleFrame() {
    if (this.#mapOnly && this.#motion.traveling && this.#travelProgress < 1) return
    if (this.#active && !document.hidden && this.#animationFrame === null) this.#animationFrame = requestAnimationFrame(this.#animateFrame)
  }

  #updateSuppressionDestination() {
    const composition = this.#composition
    const sections = composition?.art?.sections
    const enabled = sections?.illustrationMask.enabled || sections?.typographyMask.enabled
    const diagnostics = import.meta.env.DEV && composition?.onFrame
    if (!composition || this.#navigation.level === 'orchestra' || (!enabled && !diagnostics)) {
      if (this.#suppressionDestination.size) {
        this.#suppressionDestination.clear()
        this.#renderedSuppressionProgress = -1
      }
      if (import.meta.env.DEV && this.#maskFrame) delete this.#container.dataset.maskGeometry
      this.#maskFrame = undefined
      return
    }
    const identity = this.#annotationUI?.identity
    const layout = identity && this.#canonicalLayouts.get(identity)
    if (!layout || !identity) return
    const width = this.#resizedWidth, height = this.#resizedHeight
    const scaleChanged = this.#maskHeight !== height || this.#maskPose.z !== this.#camera.position.z
    const cameraChanged = scaleChanged || this.#maskWidth !== width || !this.#maskPose.equals(this.#camera.position)
    const followsText = sections && [sections.illustrationMask, sections.typographyMask].some(mask =>
      mask.enabled && (mask.anchor === 'typography' || mask.anchor === 'actions' || textElements.some(id => id === mask.anchor)))
    const geometryChanged = this.#maskFrame !== composition || this.#maskNavigation !== this.#navigation
    const masksChanged = geometryChanged || (followsText && scaleChanged)
    if (!masksChanged && (!diagnostics || !cameraChanged)) return
    this.#maskFrame = composition
    this.#maskNavigation = this.#navigation
    this.#maskWidth = width
    this.#maskHeight = height
    this.#maskPose.copy(this.#camera.position)
    const { space, caption, elements, artwork } = layout
    const { world, worldPerPixel } = space
    const camera = compositionCamera({ width, height }, this.#camera.fov, this.#camera.position, world.depth)
    const scale = camera.scale * worldPerPixel
    const textAt = (scale: number) => {
      const group = { x: 0, y: 0, width: space.group.width * scale, height: space.group.height * scale }
      const { block, text } = compositionCaptionLayout(group, caption)
      const references: Partial<Record<CompositionElement | TextMeasurement['id'], Rect>> = {}
      for (const { id, rect } of elements) {
        const placed = text?.get(id) ?? { ...rect, x: block.x + rect.x, y: block.y + rect.y }
        references[id] = { x: placed.x / scale, y: placed.y / scale, width: placed.width / scale, height: placed.height / scale }
      }
      const actions = text?.get('actions')
      if (actions) references.actions = { x: actions.x / scale, y: actions.y / scale, width: actions.width / scale, height: actions.height / scale }
      return references
    }
    const ellipses = suppressionEllipses(composition.art, { group: space.group, artwork, text: followsText ? textAt(scale) : {} })
    if (diagnostics && this.#destinationFrame) {
      const project = (rect: Rect) => ({
        x: world.left * camera.scale + camera.translation.x + rect.x * scale,
        y: -world.top * camera.scale + camera.translation.y + rect.y * scale,
        width: rect.width * scale, height: rect.height * scale,
      })
      this.#container.dataset.maskGeometry = JSON.stringify({ group: project(space.group),
        ellipses: ellipses.map(mask => ({ ...mask, ...project(mask) })) })
      if (geometryChanged) {
        const image = artwork && { x: artwork.x, y: artwork.y,
          width: artwork.width * Math.hypot(artwork.a, artwork.b),
          height: artwork.height * Math.hypot(artwork.c, artwork.d) }
        const [x, y, z] = this.#destinationFrame.position
        const destinationCamera = compositionCamera({ width, height }, this.#camera.fov, { x, y, z }, world.depth)
        const text = textAt(destinationCamera.scale * worldPerPixel)
        const rects = Object.values(text)
        const typography = rects.length ? rectUnion(rects) : undefined
        const destinationEllipses = suppressionEllipses(composition.art, { group: space.group, artwork, text })
        diagnostics({ ...this.#destinationFrame, diagnostics: {
          group: world, unit: space.unit, profile: identity.dataset.compositionProfile ?? 'landscape',
          interpolation: composition.art?.interpolation ?? (identity.dataset.compositionProfile === 'portrait' ? 0 : 1),
          illustration: image && space.toWorld(image),
          typography: typography && space.toWorld(typography),
          masks: destinationEllipses.map(mask => ({ ...mask, ...space.toWorld(mask) })),
          camera: destinationCamera,
          illustrationToGroup: image && Math.max(image.width, image.height) / designUnit,
          typographyToGroup: typography && Math.max(typography.width, typography.height) / designUnit,
        } })
      }
    }
    if (!masksChanged) return
    this.#suppressionDestination.clear()
    this.#renderedSuppressionProgress = -1
    if (!ellipses.length) return
    const target = composition.groups?.length ? { level: 'multiple' as const, groups: composition.groups } : this.#navigation
    const active = new Set(nodesForTarget(this.#positions, target))
    const masks = ellipses.map(mask => {
      const angle = mask.rotation * Math.PI / 180
      return { ...mask, cos: Math.cos(angle), sin: Math.sin(angle) }
    })
    for (const node of this.#positions) {
      if (node.visible === false || active.has(node)) continue
      const x = (node.position[0] - world.left) / worldPerPixel, y = (world.top - node.position[1]) / worldPerPixel
      let opacity = 1
      for (const mask of masks) {
        const dx = x - mask.x, dy = y - mask.y
        const radius = Math.hypot((dx * mask.cos + dy * mask.sin) / (mask.width / 2),
          (-dx * mask.sin + dy * mask.cos) / (mask.height / 2))
        const fade = THREE.MathUtils.smoothstep(radius, 1 - mask.softness, 1)
        opacity *= 1 - mask.strength * (1 - fade)
      }
      if (opacity < 1) this.#suppressionDestination.set(node.id, opacity)
    }
  }

  #updateSuppression() {
    if (!this.#mapOnly) this.#updateSuppressionDestination()
    const progress = this.#travelProgress
    if (progress === this.#renderedSuppressionProgress) return
    this.#renderedSuppressionProgress = progress
    this.#suppression.clear()
    if (progress === 1) this.#suppressionFrom.clear()
    for (const [id, before] of this.#suppressionFrom) {
      const after = this.#suppressionDestination.get(id) ?? 1
      this.#suppression.set(id, THREE.MathUtils.lerp(before, after, progress))
    }
    if (progress === 0) return
    for (const [id, after] of this.#suppressionDestination) {
      if (!this.#suppressionFrom.has(id)) this.#suppression.set(id, THREE.MathUtils.lerp(1, after, progress))
    }
  }

  #animateFrame = (time: number, navigationTick = false) => {
    this.#animationFrame = null
    if (!navigationTick && this.#mapOnly && this.#motion.traveling && this.#travelProgress < 1) return
    const interval = 1000 / Math.max(1, this.#config.visuals.performance.frameRate)
    if (!navigationTick && this.#lastFrameTime !== null && time - this.#lastFrameTime < interval - 1) {
      this.#scheduleFrame()
      return
    }
    const delta = this.#lastFrameTime === null ? 0 : Math.min((time - this.#lastFrameTime) / 1000, 0.1)
    if (!navigationTick && this.#lastFrameTime !== null) this.#trackAdaptiveQuality(time - this.#lastFrameTime, interval)
    this.#lastFrameTime = time
    this.#updateSuppression()
    const opacity = this.#suppression
    const reducedMotion = this.#motionPreference.matches
    let stateChanging = false
    if (this.#activitySource) {
      const sample = this.#activitySource()
      if (sample.epoch !== this.#activityEpoch) {
        for (const orbs of this.#liquidNodes.values()) orbs.reset()
        this.#activityEpoch = sample.epoch
      }
      this.setAudibleActivity(sample.activity, sample.position)
      this.#activityPlaying = sample.playing
      stateChanging = this.#activityPresentation?.(sample, time, delta, reducedMotion) ?? false
    } else this.#activityPlaying = false
    if (this.#pointerDirty) this.#updatePointerHover()
    if (this.#canAnimateMaterial()) this.#materialTime += delta
    const duration = this.#config.visuals.interaction.transitionSeconds
    const pointerHover = this.#hoveredSections.size > 0
      || !!this.#mapHoveredInstrument
      || !!this.#labelHoveredInstrument
    const hoverResponse = this.#navigation.level === 'orchestra' || pointerHover
    // Hover response is instantaneous, never eased.
    const blend = hoverResponse || this.#motionPreference.matches || duration <= 0
      ? 1 : 1 - Math.exp(-delta * 2.2 / duration)
    const interaction = this.#config.visuals.interaction
    const intensityRange = interaction.highlightedIntensity - interaction.neutralIntensity
    const hoverEmphasis = intensityRange > 0
      ? THREE.MathUtils.clamp((interaction.hoveredIntensity - interaction.neutralIntensity) / intensityRange, 0, 1)
      : 0
    // Idle highlighting cycles through the current depth's items — all five
    // families in order at orchestra level, or the current family's
    // instruments at family level (see idleHighlightSequence/OrchestraMap.tsx)
    // — giving each the same highlighted-as-if-hovered boost real hover uses.
    const idleAnimationEnabled = !import.meta.env.DEV || this.#mapIdleAnimation
    const idleHighlightFamily = idleAnimationEnabled && !this.#motionPreference.matches
      && this.#navigation.level === 'orchestra'
      && !pointerHover ? this.#idleHighlightFamily : null
    const idleHighlightInstrument = idleAnimationEnabled && !this.#motionPreference.matches
      && this.#navigation.level === 'family'
      && !pointerHover ? this.#idleHighlightInstrument : null
    const allowOutline = !this.#motion.traveling && !this.#navigationBlocked
      && !this.#experienceOverview && !this.#adding
    const sectionAppearanceChanged = new Map<OrchestraSectionId, boolean>()
    for (const [id, appearance] of this.#sectionMaterials) {
      const family = sectionFamily(id)
      let sectionChanged = false
      for (const key of ['opacity', 'emphasis', 'activity'] as const) {
        let target = this.#targetState[id][key]
        if (key === 'emphasis' && this.#navigation.level === 'orchestra') {
          const sectionHovered = !!family && [...this.#hoveredSections].some(hovered => sectionFamily(hovered) === family)
          const sectionIdleHighlighted = !!family && idleHighlightFamily === family
          if ((!this.#liquidNodes.has(id) && sectionHovered) || sectionIdleHighlighted) {
            target = Math.max(target, hoverEmphasis)
          }
        }
        // Navigation emphasis is already eased by the zoom timeline; extra blend
        // would make dimming trail the camera.
        const follow = key === 'emphasis' ? 1 : blend
        const value = THREE.MathUtils.lerp(this.#state[id][key], target, follow)
        const next = Math.abs(value - target) < 0.001 ? target : value
        sectionChanged ||= next !== this.#state[id][key]
        this.#state[id][key] = next
        stateChanging ||= this.#state[id][key] !== target
      }
      if (sectionChanged) {
        appearance.setState(this.#state[id], this.#experienceOverview ? interaction.minimapDimmedIntensity : interaction.dimmedIntensity)
        this.#floor?.setSectionState(id, this.#state[id])
      }
      sectionAppearanceChanged.set(id, sectionChanged)
    }
    const legacyIdleEnabled = idleAnimationEnabled && this.#config.visuals.nodes.idle.enabled && !reducedMotion
    const idleSettings = this.#config.visuals.idleAnimation
    const idleLive = idleAnimationEnabled && idleSettings.enabled && !reducedMotion
    const idleAllowed = idleLive && !this.#mapIsEngaged() && !this.#highlightActive()
    const wave = this.#config.visuals.loadingWave
    const previousLoadingWeight = this.#loadingWeight
    // Reduced motion keeps only the brightness hold (focusTargetFor below).
    this.#loadingWeight = reducedMotion ? 0
      : stepLoadingWeight(this.#loadingWeight, !!this.#loadingInstrument, delta, wave)
    const waveWeight = easeLoadingWeight(this.#loadingWeight)
    const waveMoving = this.#loadingWeight > 0 || previousLoadingWeight > 0
    if (waveWeight > 0) this.#loadingTime += delta
    else if (!this.#loadingInstrument) this.#wavingInstrument = null
    const wavingInstrument = waveMoving ? this.#wavingInstrument : null
    if (wavingInstrument && this.#loadingPhasesDirty) this.#updateLoadingPhases(wavingInstrument)
    const cycleDone = reducedMotion || (this.#loadingPeriod > 0
      && this.#loadingTime - this.#loadingCycleStart >= wave.minimumCycles * this.#loadingPeriod)
    if (this.#onLoadingCycle && cycleDone) {
      const done = this.#onLoadingCycle
      this.#onLoadingCycle = undefined
      done()
    }
    if (wavingInstrument) this.#camera.getWorldDirection(this.#loadingForward)
    stateChanging ||= waveMoving || (!!this.#loadingInstrument && !reducedMotion && this.#loadingWeight < 1)
    for (const group of this.#paletteGroups) {
      const id = group.nodes[0].sectionId
      const state = this.#state[id]
      const amount = legacyIdleEnabled ? (1 - Math.abs(state.emphasis)) * (1 - state.activity) : 0
      const inFamily = this.#navigation.level !== 'orchestra' && familySections(this.#navigation.familyId).includes(id)
      const hoveredInstrument = this.#labelHoveredInstrument ?? this.#mapHoveredInstrument
      const idleTarget = idleAllowed ? this.#idleTargetWeight() : 0
      const focus = group.geometry.getAttribute('nodeFocus') as THREE.InstancedBufferAttribute
      const focusTargetFor = (node: OrchestraPosition) => {
        let target = this.#navigationFocus.get(node.id)?.value ?? 1
        if (this.#experienceOverview && target < 1) {
          const dimmed = interaction.dimmedIntensity / Math.max(interaction.familyIntensity, 0.001)
          const minimapDimmed = interaction.minimapDimmedIntensity / Math.max(interaction.familyIntensity, 0.001)
          // Preserve selection interpolation while lifting dimmed peers to
          // the minimap's own brightness instead of changing navigation state.
          target = THREE.MathUtils.mapLinear(target, dimmed, 1, minimapDimmed, 1)
        }
        // Hover lifts an instrument wherever it is a target: any instrument
        // of the family at family depth, and — one step brighter — the
        // selected one at instrument depth (its dimmed peers aren't clickable
        // there, so lighting them up would mislead).
        const selectedInstrument = this.#navigation.level === 'instrument' && node.instrument === this.#navigation.instrumentId
        if (inFamily && (this.#navigation.level === 'family' || selectedInstrument) && node.instrument
          && ((!this.#liquidNodes.has(id) && node.instrument === hoveredInstrument) || node.instrument === idleHighlightInstrument
            || node.instrument === this.#loadingInstrument)) {
          const hovered = selectedInstrument ? interaction.selectedInstrumentHoveredIntensity : interaction.instrumentHoveredIntensity
          target = Math.max(target, hovered / Math.max(interaction.familyIntensity, 0.001))
        }
        // Match the precision of nodeFocus: otherwise a settled fractional
        // target differs forever from its Float32 value and keeps uploading.
        return Math.fround(target)
      }
      // Node appearance (color/focus/idle/scale) is a pure function of section
      // state, per-node navigation focus, and the idle system. None of
      // those change on most frames once a view settles (idle animation is
      // off by default), so a cheap comparison pass decides whether the
      // expensive recompute and GPU buffer re-upload below is actually needed.
      let appearanceDirty = (sectionAppearanceChanged.get(id) ?? true) || legacyIdleEnabled || idleAllowed
        || amount !== group.idleAmount || waveMoving
      if (!appearanceDirty) {
        for (let index = 0; index < group.nodes.length; index++) {
          if (group.idleWeights[index] !== idleTarget || focus.getX(index) !== focusTargetFor(group.nodes[index])) {
            appearanceDirty = true
            break
          }
        }
      }
      if (appearanceDirty) {
        group.colors = this.#sectionPalette(group.nodes, this.#materialTime, amount)
        group.idleAmount = amount
        const attribute = group.geometry.getAttribute('nodePalette') as THREE.InstancedBufferAttribute
        const idle = group.geometry.getAttribute('nodeIdle') as THREE.InstancedBufferAttribute
        const rings = this.#audioHighlights.get(id)
        const floorColors: THREE.Color[] | null = this.#floor ? [] : null
        group.colors.forEach((color, index) => {
          const node = group.nodes[index]
          const target = focusTargetFor(node)
          const previous = focus.getX(index)
          focus.setX(index, target)
          stateChanging ||= previous !== target
          const idleWeight = THREE.MathUtils.lerp(group.idleWeights[index], idleTarget, blend)
          group.idleWeights[index] = Math.abs(idleWeight - idleTarget) < 0.001 ? idleTarget : idleWeight
          stateChanging ||= group.idleWeights[index] !== idleTarget
          const appearance = idleAppearance(node, this.#materialTime, idleSettings, group.idleWeights[index])
          attribute.setXYZ(index, color.r, color.g, color.b)
          const scale = node.radius * appearance.scale
          this.#nodeMatrix.makeScale(scale, scale, scale).setPosition(...node.position)
          const phase = node.instrument === wavingInstrument ? this.#loadingPhases.get(node.id) : undefined
          const lift = phase === undefined ? 0 : waveWeight * loadingWaveLift(this.#loadingTime, phase, this.#loadingPeriod)
          let offsetX = 0, offsetY = 0, offsetZ = 0
          if (lift > 0) {
            // Toward the viewer along the camera's own depth axis, a share of
            // this node's depth, always from its seat so nothing accumulates.
            // Perspective then grows the light and eases it slightly away
            // from the screen center, which is what makes the ripple read.
            const depth = this.#loadingOffset.set(...node.position).sub(this.#camera.position).dot(this.#loadingForward)
            this.#loadingOffset.copy(this.#loadingForward).multiplyScalar(-depth * wave.amplitude * lift)
            offsetX = this.#loadingOffset.x
            offsetY = this.#loadingOffset.y
            offsetZ = this.#loadingOffset.z
            this.#nodeMatrix.elements[12] += offsetX
            this.#nodeMatrix.elements[13] += offsetY
            this.#nodeMatrix.elements[14] += offsetZ
          }
          rings?.setOffset(index, offsetX, offsetY, offsetZ)
          idle.setX(index, appearance.brightness * (1 + wave.glow * lift))
          group.mesh.setMatrixAt(index, this.#nodeMatrix)
          if (floorColors) {
            const reflection = 1 + (appearance.brightness - 1) * idleSettings.reflectionResponse
            floorColors.push(color.clone().multiplyScalar(reflection * focus.getX(index)))
          }
        })
        attribute.needsUpdate = true
        focus.needsUpdate = true
        idle.needsUpdate = true
        group.mesh.instanceMatrix.needsUpdate = true
        if (floorColors) this.#floor?.setSectionColors(id, floorColors)
        this.#ghosts.get(id)?.setColors(group.colors)
      }
      const family = sectionFamily(id)
      const rootIdle = this.#navigation.level === 'orchestra' && !!family && idleHighlightFamily === family
      const rootHover = this.#navigation.level === 'orchestra' && !!family
        && [...this.#hoveredSections].some(section => sectionFamily(section) === family)
      const outline = allowOutline ? rootHover || hoveredInstrument || undefined : undefined
      stateChanging = (this.#liquidNodes.get(id)?.update(delta, state, reducedMotion, this.#audibleActivity,
        this.#navigation, rootIdle, wavingInstrument ?? undefined, this.#composition?.settings.inactiveOpacity,
        opacity, this.#miniatureContextOpacity, outline) ?? false) || stateChanging
      if (legacyIdleEnabled) this.#sectionMaterials.get(id)?.setTime(this.#materialTime, amount)
      const ghosts = this.#ghosts.get(id)
      if (ghosts) {
        // A waving light leaves its seat, so its ghosts (drawn at the seat)
        // fade out with the wave and return as it settles.
        for (let index = 0; index < group.nodes.length; index++) {
          const node = group.nodes[index]
          ghosts.lives[index] = ghostLiveWeight(
            node, this.#navigationFocus.get(node.id)?.value ?? 1, state.emphasis, interaction,
          ) * (node.instrument === wavingInstrument ? 1 - waveWeight : 1) * (opacity.get(node.id) ?? 1)
          ghosts.focuses[index] = this.#ghostFocusForNode(node)
        }
        // setActivity must run every frame regardless of stateChanging so far —
        // `||=` would short-circuit and skip it once any earlier group changed.
        const ghostsChanged = ghosts.setActivity(ghosts.lives, ghosts.focuses, blend)
        stateChanging ||= ghostsChanged
        ghosts.update(this.#materialTime, reducedMotion ? 0 : state.opacity * this.#ghostOverviewVisibility.value)
      }
      const audioHighlight = this.#audioHighlights.get(id)
      if (audioHighlight) {
        const focused = highlightedInstrumentIds(this.#navigation)
        const targets = group.nodes.map(node => {
          if (!node.instrument) return 0
          if (focused.length && !focused.includes(node.instrument)) return 0
          const activity = this.#audibleActivity.get(node.instrument)
          return activity
            ? ringTarget(activity.active, activity.intensity, this.#config.visuals.nodes.audioHighlight.minActivity)
            : 0
        })
        // Orchestra keeps every sounding ring. Family and instrument views
        // keep rings only on the focused group.
        const audioChanged = audioHighlight.setActivity(targets, delta, reducedMotion)
        stateChanging ||= audioChanged
        audioHighlight.update(reducedMotion ? 0 : 1)
      }
    }
    this.#renderScene(!this.#active && this.#experienceOverview)

    if (navigationTick && this.#travelProgress < 1) return
    if (stateChanging || this.#pointerDirty || this.#canAnimateMaterial() || (this.#activityPlaying && !reducedMotion)) this.#scheduleFrame()
    else this.#lastFrameTime = null
  }

  // Ignores the warm-up frames (shader compile is a one-time, not sustained,
  // cost), then averages over a window before deciding — a single slow frame
  // (GC pause, tab switch) must not trigger a permanent quality drop.
  #trackAdaptiveQuality(observedMs: number, targetMs: number) {
    if (this.#qualityStep >= ADAPTIVE_MAX_STEP) return
    this.#adaptiveFrameCount += 1
    if (this.#adaptiveFrameCount <= ADAPTIVE_WARMUP_FRAMES) return
    this.#adaptiveFrameMs += observedMs
    const windowFrames = this.#adaptiveFrameCount - ADAPTIVE_WARMUP_FRAMES
    if (windowFrames < ADAPTIVE_WINDOW_FRAMES) return
    const averageMs = this.#adaptiveFrameMs / windowFrames
    this.#adaptiveFrameMs = 0
    this.#adaptiveFrameCount = ADAPTIVE_WARMUP_FRAMES
    if (averageMs <= targetMs * ADAPTIVE_SLOW_FACTOR) return
    this.#qualityStep = (this.#qualityStep + 1) as 0 | 1 | 2
    console.info(
      `[orchestra-map] sustained frame time ${averageMs.toFixed(1)}ms vs ${targetMs.toFixed(1)}ms target — `
      + `reducing render quality to step ${this.#qualityStep}`,
    )
    this.#applyAdaptiveQuality()
    this.#onQualityStep?.(this.#qualityStep)
  }

  #applyAdaptiveQuality() {
    // Bloom stays on at every step; #applyRenderQuality lowers its working
    // resolution and, at step 2, MSAA and the pixel ratio.
    const width = this.#renderWidth
    const height = this.#renderHeight
    if (width && height) this.#applyRenderQuality(width, height)
  }

  #resolveFirstFrame?: () => void
  readonly firstFrame = new Promise<void>(resolve => { this.#resolveFirstFrame = resolve })

  #render = () => this.#renderScene(false)

  #renderScene(force: boolean) {
    if (this.#disposed || document.hidden || (!force && !this.#active)) return
    // Expanding the render frustum keeps the virtual frame's pixels-per-unit
    // and centered optical axis. Picking and fitting still use the map camera.
    if (import.meta.env.DEV && this.#mapCalibration && this.#mapFrame && !this.#motion.traveling) {
      const pending = this.#mapCalibration(this.#mapFrame, this.#camera.position)
      this.#camera.lookAt(this.#camera.position.x, this.#camera.position.y, this.#mapFrame.selected.depth)
      if (pending) this.#scheduleFrame()
    }
    if (import.meta.env.DEV && this.#mapCadence) {
      this.#observeMapCamera()
      this.#mapCadence('sceneRenders')
      this.#renderer.info.reset()
    }
    this.#camera.updateMatrixWorld()
    const renderCamera = this.#renderCamera
    renderCamera.matrix.copy(this.#camera.matrix)
    renderCamera.position.copy(this.#camera.position)
    renderCamera.quaternion.copy(this.#camera.quaternion)
    renderCamera.matrixWorld.copy(this.#camera.matrixWorld)
    renderCamera.matrixWorldInverse.copy(this.#camera.matrixWorldInverse)
    renderCamera.projectionMatrix.multiplyMatrices(this.#renderProjectionScale, this.#camera.projectionMatrix)
    renderCamera.projectionMatrixInverse.copy(renderCamera.projectionMatrix).invert()
    renderCamera.near = this.#camera.near
    renderCamera.far = this.#camera.far
    renderCamera.layers.mask = this.#camera.layers.mask
    if (liquidOrbConfig.constellation.enabled) {
      this.#group.updateWorldMatrix(true, false)
      let foreground = false
      for (const orbs of this.#liquidNodes.values()) foreground ||= orbs.foreground.mesh.visible
      if (foreground !== this.#foregroundPriority) {
        this.#foregroundPriority = foreground
        this.#backgroundDiscPass.enabled = foreground
        this.#orbDiscPass.layerMask = foreground ? 1 << 2 : (1 << 1) | (1 << 2)
        for (const orbs of this.#liquidNodes.values()) {
          orbs.bloomMesh.material.uniforms.orbPriorityBloom.value = Number(foreground)
          orbs.foreground.bloomMesh.material.uniforms.orbPriorityBloom.value = Number(foreground)
        }
      }
      const inputs = this.#bloomInputs
      inputs.begin()
      inputs.value(Number(foreground))
      inputs.matrix(this.#camera.matrixWorld.elements)
      inputs.matrix(renderCamera.projectionMatrix.elements)
      inputs.matrix(this.#group.matrixWorld.elements)
      inputs.value(this.#bloomPass.strength)
      inputs.value(this.#bloomPass.radius)
      inputs.value(this.#bloomPass.threshold)
      for (const group of this.#paletteGroups) {
        inputs.value(group.mesh.instanceMatrix.version)
        inputs.value((group.geometry.getAttribute('nodePalette') as THREE.BufferAttribute).version)
        const state = this.#state[group.nodes[0].sectionId]
        inputs.value(state.opacity); inputs.value(state.emphasis); inputs.value(state.activity)
      }
      for (const orbs of this.#liquidNodes.values()) {
        inputs.value((orbs.mesh.geometry.getAttribute('orbLight') as THREE.BufferAttribute).version)
        inputs.value((orbs.mesh.geometry.getAttribute('orbForeground') as THREE.BufferAttribute).version)
      }
      const changed = inputs.end()
      this.#bloomPass.dirty ||= changed
      this.#orbDiscGroup.matrixAutoUpdate = false
      this.#orbDiscGroup.matrix.copy(this.#group.matrixWorld)
      if (this.#bloomPass.dirty && this.#bloomPass.enabled) {
        this.#orbBloomGroup.matrixAutoUpdate = false
        this.#orbBloomGroup.matrix.copy(this.#group.matrixWorld)
        const previous = this.#renderer.getRenderTarget()
        this.#renderer.setRenderTarget(this.#orbBloomTarget)
        // render() clears automatically; a preceding clear duplicated this work.
        this.#renderer.render(this.#orbBloomScene, renderCamera)
        this.#renderer.setRenderTarget(previous)
      }
    } else this.#bloomPass.dirty = true
    this.#composer.render(0)
    if (this.#resolveFirstFrame) {
      this.#resolveFirstFrame()
      this.#resolveFirstFrame = undefined
    }
    if (import.meta.env.DEV && this.#mapCadence) this.#mapCadence('webglSubmissions', this.#renderer.info.render.calls)
    if (this.#mapOnly) {
      if (this.#mapFrame) {
        if (!this.#experienceOverview) {
          this.#mapArtwork?.(this.#mapFrame, this.#camera.position, this.#travelProgress)
          const conductor = this.#conductorNode
          if (this.#mapConductor && conductor) {
            const circle = projectWorldCircle(conductor.position, conductor.radius, this.#camera, this.#mapFrame.viewport)
            this.#mapConductor(circle.x + circle.width / 2, circle.y + circle.height / 2, circle.width,
              this.#navigation.level === 'orchestra' && this.#travelProgress >= 1)
          }
        }
        if (import.meta.env.DEV) this.#mapDebug?.(this.#mapFrame, this.#camera.position)
        if (import.meta.env.DEV) this.#drawMapHitDebug(this.#mapFrame)
      }
    } else this.#layoutAnnotations()
  }

  #layoutAnnotations() {
    // Label positions only depend on the camera and the visible label set,
    // both of which only change during navigation/travel, on resize, or on
    // annotation content changes (all of which set #labelLayoutDirty) — skip
    // this on frames that only exist for idle material animation, since it
    // otherwise reprojects every node and forces a synchronous DOM reflow
    // (getBoundingClientRect below) on every single rendered frame.
    const needsLabelLayout = this.#labelsFollowTravel || this.#pointerDirty || this.#labelLayoutDirty
    if (!needsLabelLayout) return
    // Pointer movement alone does not move anything the overlays avoid.
    const layoutChanged = this.#labelsFollowTravel || this.#labelLayoutDirty
    const width = this.#resizedWidth
    const height = this.#resizedHeight
    this.#camera.updateMatrixWorld()
    const outgoing = mapLabels(this.#config, this.#labelNavigation)
      .filter(target => !this.#travelingTargetId || target.id === this.#travelingTargetId)
    const incoming = this.#labelsFollowTravel
      ? mapLabels(this.#config, this.#navigation).filter(target => !outgoing.some(other => other.id === target.id))
      : []
    const targets = [...outgoing, ...incoming]
    const projections = new Map<string, ReturnType<typeof projectWorldCircle>>()
    const projectNode = (node: OrchestraPosition) => {
      let projection = projections.get(node.id)
      if (!projection) {
        projection = projectWorldCircle(node.position, node.radius, this.#camera, { width, height })
        projections.set(node.id, projection)
      }
      return projection
    }
    // Every caption uses the same edge/alignment resolver against projected
    // node circles, following the current camera throughout travel.
    const identity = this.#annotationUI?.identity
    const outgoingIdentity = identity?.parentElement?.querySelector<HTMLElement>('.map-context--outgoing')
    const orientation = this.#orientationQuery.matches ? 'portrait' : 'landscape'
    const origin = this.#container.getBoundingClientRect()
    const header = this.#annotationUI?.identity.closest('main')?.querySelector('.map-chrome--top')?.getBoundingClientRect()
    const footer = this.#annotationUI?.actions.parentElement?.getBoundingClientRect()
    const safeTop = Math.max(0, Math.min(height, (header?.bottom ?? origin.top) - origin.top))
    const safeBottom = Math.max(safeTop, Math.min(height, (footer?.top ?? origin.bottom) - origin.top))
    const captionWrites: (() => void)[] = []
    const positionIdentity = (element: HTMLElement | null | undefined, identityNavigation: NavigationState) => {
      if (!element) return
      const selected = this.#positions.filter(node => {
        if (node.visible === false || node.sectionId === 'grid' || node.id === 'conductor') return false
        if (identityNavigation.level === 'orchestra') return true
        if (!familySections(identityNavigation.familyId).includes(node.sectionId)) return false
        return identityNavigation.level === 'family' || node.instrument === identityNavigation.instrumentId
      })
      const content = element.querySelector<HTMLElement>('.map-identity-content')
      if (!selected.length || !content) return
      if (this.#composition && identityNavigation.level !== 'orchestra') {
        const layout = this.#canonicalLayouts.get(element) ?? this.#resolveCompositionLayout(identityNavigation, element, groupBounds(selected)!)
        if (layout) {
          const { world, worldPerPixel } = layout.space
          const camera = compositionCamera({ width, height }, this.#camera.fov, this.#camera.position, world.depth)
          const scale = camera.scale * worldPerPixel
          const group = { x: 0, y: 0, width: layout.space.group.width * scale, height: layout.space.group.height * scale }
          const { block, text } = compositionCaptionLayout(group, layout.caption)
          captionWrites.push(() => {
            content.style.setProperty('--identity-anchor-left-px', `${world.left * camera.scale + camera.translation.x}px`)
            content.style.setProperty('--identity-anchor-top-px', `${-world.top * camera.scale + camera.translation.y}px`)
            content.style.setProperty('--composition-camera-scale', String(scale))
            content.style.setProperty('--caption-screen-x', `${block.x / scale}px`)
            content.style.setProperty('--caption-screen-y', `${block.y / scale}px`)
            const actions = text?.get('actions')
            if (actions) {
              content.style.setProperty('--action-x', `${actions.x / scale}px`)
              content.style.setProperty('--action-y', `${actions.y / scale}px`)
            }
            for (const { id, node, rect } of layout.elements) {
              const placed = text?.get(id)
              if (!placed) continue
              node.style.setProperty('--element-x', `${placed.x - block.x - rect.x}px`)
              node.style.setProperty('--element-y', `${placed.y - block.y - rect.y}px`)
            }
          })
          return
        }
      }
      const bounds = union(selected.map(projectNode))
      const config = identityCaptionPlacement(identityNavigation, orientation)
      const frame = identityNavigation.level === 'orchestra'
        ? { ...config, gap: resolveCaptionGap(config.edge, config.gap, { width, height }), size: { width: content.offsetWidth, height: content.offsetHeight } }
        : this.#captionFrame(identityNavigation, element)!
      const position = placeCaption(bounds, frame.size, frame.edge, frame.align, frame.gap, frame.side)
      captionWrites.push(() => {
        content.style.setProperty('--identity-anchor-left-px', `${position.x}px`)
        content.style.setProperty('--identity-anchor-top-px', `${position.y}px`)
        content.style.removeProperty('--composition-camera-scale')
        content.style.removeProperty('--caption-screen-x')
        content.style.removeProperty('--caption-screen-y')
      })
    }
    positionIdentity(identity, this.#navigation)
    positionIdentity(outgoingIdentity, this.#labelNavigation)
    const conductor = this.#positions.find(node => node.id === 'conductor' && node.visible !== false)
    if (conductor) {
      const circle = projectNode(conductor)
      captionWrites.push(() => this.#onConductorPosition?.(circle.x + circle.width / 2, circle.y + circle.height / 2, circle.width))
    }
    const entities = targets.flatMap(target => {
      const state = target.state
      const nodes = this.#positions.filter(node => node.visible !== false && state.level !== 'orchestra'
        && familySections(state.familyId).includes(node.sectionId) && (state.level !== 'instrument' || node.instrument === state.instrumentId))
      if (!nodes.length) return []
      const label = this.#annotationUI?.labels.querySelector<HTMLElement>(`[data-target="${target.id}"]`)
      return [{
        id: target.id,
        corner: labelCornerFor(target.placementId, label?.dataset.labelCorner),
        labelSize: { width: label?.offsetWidth ?? 0, height: label?.offsetHeight ?? 0 },
        nodes: nodes.map(projectNode),
      }]
    })
    const viewport = { x: 0, y: safeTop, width, height: safeBottom - safeTop }
    const rootIds = new Set(targets.filter(target => target.state.level === 'family').map(target => target.id))
    const rootEntities = entities.filter(entity => rootIds.has(entity.id))
    const nestedEntities = entities.filter(entity => !rootIds.has(entity.id))
    const rootLayouts = rootEntities.length ? layoutOrchestraFamilyLabels(
      rootEntities,
      this.#positions.filter(node => node.visible !== false && node.id !== 'conductor').map(projectNode),
      viewport,
      { clamp: !this.#labelsFollowTravel },
    ) : []
    this.#entityLayouts = [
      ...rootLayouts,
      ...layoutEntities(nestedEntities, viewport),
    ]
    const overlay = this.#annotationUI?.labels.getBoundingClientRect()
    const dx = overlay ? origin.left - overlay.left : 0
    const dy = overlay ? origin.top - overlay.top : 0
    for (const write of captionWrites) write()
    for (const entity of this.#entityLayouts) {
      this.#onLabelPosition?.(entity.id, entity.label.x + dx, entity.label.y + dy)
    }
    if (layoutChanged && this.#overlays.size) this.#placeOverlays(projectNode, this.#overlayLayout(origin, safeTop, safeBottom, width))
    if (import.meta.env.DEV) for (const label of this.#labels) {
      const point = this.#projectScratch.copy(label.position).project(this.#camera)
      label.element.style.left = `${(point.x + 1) * width / 2}px`
      label.element.style.top = `${(1 - point.y) * height / 2}px`
      label.element.style.visibility = point.z < -1 || point.z > 1 ? 'hidden' : 'visible'
    }
    this.#labelLayoutDirty = false
  }
}
