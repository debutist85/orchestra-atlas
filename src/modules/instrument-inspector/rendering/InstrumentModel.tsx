import { lifecycleObservation, modelObservation } from '../../../shared/utilities/model-observation'
import { hotspotCompositionFor, type HotspotComposition } from '../composition/hotspot-compositions'
import { placeHotspotDescription } from '../composition/hotspot-placement'
import { inspectorFrame, inspectorModelFrame } from '../composition/frame'
import { useAnatomyStore, useInspectorSession } from '../inspector-session'
import { createObjectBounds } from '../../../lib/spatial-layout'
import { createOrbitEnvelope } from '../../../lib/spatial-layout/orbit-envelope'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import * as THREE from 'three'

import { anatomyCameraPreset, type CameraPreset } from '../content/anatomy-camera'
import { hotspotCameraPreset } from '../content/hotspots'
import { anatomyDescription, anatomyLabel } from '../content/instrument-anatomy'
import type { OrchestraInstrument } from '../../../domain/orchestra'
import { instrumentExplorerConfig, explorerLayout } from '../config'
import { inspectorDiagnostics } from '../diagnostic-attachment'
import type { InstrumentViewSignal } from '../instrument-view'
import { createCanvasGestures, pickModelPoint } from '../scene/canvas-gestures'
import { createInstrumentStage } from '../scene/instrument-stage'
import { instrumentLighting } from '../scene/instrument-lighting'
import { createMarkers } from '../scene/markers'
import { sampleModelPoints } from '../scene/model-extent'
import { createInspectorOverview } from '../composition/overview'
import { centeredModelPosition } from '../composition/definitions'
import { resolveModelPosition } from '../composition/overview-fit'
import { bindModelPositionDrag } from '../scene/model-position-drag'
import type { InspectorGeometry } from '../inspector-contract'
import { createModelFraming } from '../scene/model-framing'
import { createIdleOrbit } from '../scene/idle-orbit'
import { overviewZoomDistances } from '../scene/overview-zoom'
import { createPartFocus } from '../scene/part-focus'
import { descriptionZoomed } from '../typography/instrument-description'
import type { CameraRig } from '../typography/label-travel'
import { ActionIcon, ActionSurface } from './ActionIcon'

type Props = {
  instrumentId: OrchestraInstrument
  name: string
  url: string
  rotation: readonly [number, number, number]
  initialCamera?: CameraPreset
  view: InstrumentViewSignal
  onEmptyCanvasClick?: () => void
  onReady: () => void
  onError: (error: unknown) => void
  allowZoom?: boolean
}

type AnchorItem = { id: string; label: string; hotspot: boolean }


// The explorer's 3D viewer for any instrument with a model. The scene
// itself lives in scene/ (stage, framing, markers, focus, gestures); this
// component connects it to the stores and owns the DOM overlays on top.
// Keep taps distinct from drags when gating the marker layer.
const DRAG_START_RADIANS = 0.002

export function InstrumentModel({ instrumentId, name, url, rotation, initialCamera, view, onEmptyCanvasClick, onReady, onError, allowZoom }: Props) {
  const session = useInspectorSession()
  const { anatomyStore, layoutStore, hotspots } = session
  const hostRef = useRef<HTMLDivElement>(null)
  const modelOutline = useRef<SVGRectElement>(null)
  const modelCenter = useRef<SVGPathElement>(null)
  const safeAreaRef = useRef<HTMLDivElement>(null)
  const spotlightRef = useRef<HTMLDivElement>(null)
  const noteRef = useRef<HTMLDivElement>(null)
  const anatomyReturn = useRef<HTMLButtonElement>(null)
  // Retain the last note while CSS reverses its entry on deselection.
  const [noteContent, setNoteContent] = useState({ title: '', description: '' })
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  // The hotspots, listed once when the model loads. Their positions and
  // visibility change every frame of a drag, so the render loop writes those
  // straight to the buttons (anchorElements) instead of through React state.
  const [anchorItems, setAnchorItems] = useState<AnchorItem[]>([])
  const anchorElements = useRef(new Map<string, HTMLButtonElement>())
  const anchorsRef = useRef<HTMLDivElement>(null)
  // Set by the scene effect: asks the render loop for a frame (e.g. once a
  // newly mounted hotspot button needs its first position).
  const requestRenderRef = useRef(() => {})
  // Selection is shared domain state; projection and transient entry motion
  // remain local to this renderer. The original dot fades during focus.
  const selectedPartId = useAnatomyStore(state => state.selectedPartId)
  const returnFocus = useRef<string | null>(null)
  useEffect(() => {
    if (selectedPartId) {
      anatomyReturn.current?.focus({ preventScroll: true })
    }
  }, [selectedPartId])
  const selectAnatomyPart = useAnatomyStore(state => state.selectAnatomyPart)
  const diagnostics = import.meta.env.DEV ? inspectorDiagnostics() : undefined
  const [debugBridge] = useState(() => import.meta.env.DEV && diagnostics
    && new URLSearchParams(location.search).get('debug') === 'true' ? diagnostics.createBridge() : undefined)
  const debug = import.meta.env.DEV && Boolean(debugBridge)
  const DebugPanel = diagnostics?.Panel

  useLayoutEffect(() => { lifecycleObservation()?.('model-host:commit') }, [])

  useEffect(() => {
    lifecycleObservation()?.('model-effect:entry')
    const host = hostRef.current
    if (!host) return
    const inspectorRoot = host.closest<HTMLElement>('.instrument-explore') ?? host
    function partNote(partId: string) {
      const hotspot = hotspots.find(item => item.id === partId)
      if (hotspot) return { title: hotspot.title || hotspot.id, description: hotspot.description }
      return { title: anatomyLabel(partId) ?? '', description: anatomyDescription(partId) ?? '' }
    }
    let disposed = false
    let model: THREE.Object3D | undefined
    let objectBounds: ReturnType<typeof createObjectBounds> | undefined
    // The model's full-orbit envelope from its sampled vertices, shared by
    // the caption layout and the framing so both use the same extent.
    let orbitEnvelope: ReturnType<typeof createOrbitEnvelope> | undefined
    const observe = modelObservation()
    observe?.('stage:start')
    const stage = createInstrumentStage(host, {
      observe,
      lighting: instrumentLighting(instrumentId),
      enableZoom: debug || (allowZoom ?? instrumentExplorerConfig.controls.enableZoom),
    })
    observe?.('stage:end')
    const { camera, controls, renderer } = stage
    // The opening angle. Framing then fits the distance to the stage and
    // keeps this direction, instead of starting every instrument head-on.
    if (initialCamera) {
      camera.position.set(...initialCamera.position)
      controls.target.set(...initialCamera.target)
    }
    const rig: CameraRig = { camera, target: controls.target }
    view.setCameraRig(rig)
    const markers = createMarkers(camera)
    const framing = createModelFraming(stage, view, () => focus.ownsCamera(), explorerLayout(instrumentId).scale)
    let overview: ReturnType<typeof createInspectorOverview> | undefined
    let destination: ReturnType<NonNullable<typeof overview>['resolve']>
    let overviewHotspots: InspectorGeometry['hotspots'] | undefined
    let explored = false
    let lastFrameKey = ''
    const readSafeArea = () => {
      const explicit = layoutStore.getState().safeArea
      if (explicit) return explicit
      const safeStyle = safeAreaRef.current && getComputedStyle(safeAreaRef.current)
      const inset = (value: string | undefined) => Number.parseFloat(value ?? '') || 0
      return {
        left: inset(safeStyle?.paddingLeft), top: inset(safeStyle?.paddingTop),
        right: inset(safeStyle?.paddingRight), bottom: inset(safeStyle?.paddingBottom),
      }
    }
    const calibrating = (layout = layoutStore.getState()) => {
      const { compositionPreview, hotspotPreview } = layout
      return debug || Boolean(hotspotPreview || (compositionPreview && compositionPreview.calibrationActive !== false))
    }
    const setOverviewZoom = (distance: number, exempt = false) => {
      const limits = overview && distance > 0 && !exempt && !calibrating()
        ? overviewZoomDistances(distance, overview.orbitRadius, camera.near)
        : { minDistance: 0, maxDistance: Infinity }
      controls.minDistance = limits.minDistance
      controls.maxDistance = limits.maxDistance
      return limits
    }
    const resetOverview = (safe = readSafeArea(), preserveInteraction = false) => {
      if (!overview || focus.ownsCamera()) return
      const previousDistance = framing.framedDistance()
      const pose = preserveInteraction && previousDistance > 0 && explored
        ? camera.position.clone().sub(controls.target) : undefined
      const previousProfile = destination?.result.profile
      const next = overview.resolve(layoutStore.getState(), footerInset, safe)
      if (!next) return
      pauseIdle(true)
      const limits = setOverviewZoom(next.result.distance)
      destination = next
      overviewHotspots = undefined
      markers.invalidate()
      framing.applyOverview(next.position, next.shift)
      if (pose) {
        const distance = THREE.MathUtils.clamp(pose.length() / previousDistance * next.result.distance,
          limits.minDistance, limits.maxDistance)
        camera.position.copy(previousProfile === next.result.profile ? pose : next.position).setLength(distance)
        controls.update()
      }
      explored = Boolean(pose)
      view.setModelBounds(next.result.bounds)
      stage.requestRender()
    }
    const writeOverlays = () => {
      const viewport = stage.size()
      if (viewport.width && viewport.height) markers.write(anchorElements.current, viewport, layoutStore.getState().interactionExclusion)
    }
    const note = noteRef.current!
    let description: HotspotComposition['description']
    let descriptionPlacement: ReturnType<typeof placeHotspotDescription> | undefined
    let noteFrame: ReturnType<typeof inspectorFrame> | undefined
    let noteSize = { width: note.offsetWidth, height: note.offsetHeight }
    const descriptionFrame = () => {
      if (noteFrame) return noteFrame
      const { width, height } = stage.size()
      const safe = readSafeArea()
      const margin = 16
      return noteFrame = inspectorFrame(width, height, {
        left: Math.max(margin, safe.left),
        right: Math.max(margin, safe.right),
        top: Math.max(margin, safe.top),
        bottom: safe.bottom + margin,
      }, footerInset + margin)
    }
    const layoutDescription = () => {
      if (!description) {
        note.style.removeProperty('--anatomy-x')
        note.style.removeProperty('--anatomy-y')
        descriptionPlacement = undefined
        return
      }
      descriptionPlacement = placeHotspotDescription(descriptionFrame(), noteSize, description.position)
      note.style.setProperty('--anatomy-x', `${descriptionPlacement.resolved.x}px`)
      note.style.setProperty('--anatomy-y', `${descriptionPlacement.resolved.y}px`)
    }
    function setDescription(next: HotspotComposition['description']) {
      description = next
      layoutDescription()
    }
    const noteObserver = new ResizeObserver(() => {
      noteSize = { width: note.offsetWidth, height: note.offsetHeight }
      if (description) layoutDescription()
    })
    noteObserver.observe(note)
    const focus = createPartFocus({
      stage,
      framing,
      markers,
      rig,
      spotlight: spotlightRef.current,
      orbitWhileFocused: debug,
      orientation: () => overview?.profileFor(layoutStore.getState()) ?? stage.orientation(),
      referenceFrame: () => {
        const { width, height } = stage.size()
        return inspectorModelFrame(width, height, readSafeArea(), footerInset)
      },
      compositionFor: (marker, orientation) => {
        const hotspot = marker.hotspot ? hotspots.find(candidate => candidate.id === marker.id) : undefined
        const legacy = hotspot ? hotspotCameraPreset(hotspot, orientation) : anatomyCameraPreset(marker.id, orientation)
        const exact = hotspot ? hotspot.view?.[orientation] : anatomyCameraPreset(marker.id, orientation, false)
        const layout = layoutStore.getState()
        const preview = layout.hotspotPreview
        const local = import.meta.env.DEV ? layout.readHotspotDraft?.(instrumentId, marker.id, orientation) : undefined
        const composition = hotspotCompositionFor(instrumentId, marker.id, orientation, () => ({ exact, fallback: legacy }),
          preview?.id === marker.id && preview.profile === orientation ? preview.composition : local)
        return composition
      },
      toRuntimeCamera: pose => overview?.toRuntimeCamera(pose) ?? pose,
      toCanonicalCamera: pose => overview?.toCanonicalCamera(pose) ?? pose,
      placeDescription: setDescription,
      captureOverviewReturn(pose) {
        const key = lastFrameKey
        const size = stage.size()
        const original = destination && {
          ...destination,
          shift: { ...destination.shift },
          distance: framing.framedDistance(),
        }
        return () => {
          const layout = layoutStore.getState()
          if (key === lastFrameKey) {
            if (original) {
              if (destination?.result !== original.result) overviewHotspots = undefined
              destination = original
              framing.setOverviewDistance(original.distance)
            }
            return pose
          }
          const viewport = stage.size()
          const scaleX = viewport.width / size.width
          const scaleY = viewport.height / size.height
          const next = original && overview?.resolve(layout, footerInset, readSafeArea(), true)
          if (!next || !original || !original.distance) {
            return { ...pose, shift: { x: pose.shift.x * scaleX, y: pose.shift.y * scaleY } }
          }
          destination = next
          overviewHotspots = undefined
          framing.setOverviewDistance(next.result.distance)
          return {
            position: pose.position.clone().sub(pose.target)
              .multiplyScalar(next.result.distance / original.distance).add(pose.target),
            target: pose.target,
            shift: {
              x: next.shift.x + (pose.shift.x - original.shift.x) * scaleX,
              y: next.shift.y + (pose.shift.y - original.shift.y) * scaleY,
            },
          }
        }
      },
      onOverviewReturn: () => {
        pauseIdle()
        idleDelay = idleSettings.resumeDelayMs
        setOverviewZoom(framing.framedDistance())
        controls.update()
        if (destination) {
          view.setModelBounds(destination.result.bounds)
          markers.invalidate()
        }
        if (returnFocus.current && (document.activeElement === document.body || document.activeElement === anatomyReturn.current)) {
          anchorElements.current.get(returnFocus.current)?.focus({ preventScroll: true })
        }
        returnFocus.current = null
      },
      onFocusStart: partId => {
        returnFocus.current = partId
        setNoteContent(partNote(partId))
      },
      onPresentation: progress => {
        inspectorRoot.style.setProperty('--anatomy-focus', String(progress))
        if (anchorsRef.current) anchorsRef.current.inert = progress > 0 || anatomyStore.getState().selectedPartId !== null
        session.notifyFocus(progress)
      },
    })

    const notifySettled = () => {
      if (destination && !overviewHotspots && !explored && !focus.ownsCamera()) {
        overviewHotspots = readGeometry(true).hotspots
        session.notifyOverview()
      }
      session.notifySettled()
    }
    let visibilityFrame = 0
    const refreshVisibility = () => {
      visibilityFrame = 0
      if (disposed) return
      // The idle arc changes elevation too, so surface parts can become hidden
      // or revealed. Keep the same bounded visibility checks used for dragging.
      const pending = markers.refreshOcclusion(instrumentExplorerConfig.anchors.occlusionChecksPerFrame)
      writeOverlays()
      if (pending) visibilityFrame = requestAnimationFrame(refreshVisibility)
      else if (modelReady && settled) notifySettled()
    }
    let settled = false
    const unsubscribeRender = stage.onRender(() => {
      settled = false
      if (import.meta.env.DEV && modelOutline.current) {
        const outline = modelOutline.current
        let bounds
        if (layoutStore.getState().compositionPreview?.showModelOutline) {
          const size = stage.size()
          if (destination && camera.position.distanceToSquared(destination.position) < 1e-12 && !focus.ownsCamera()
            && destination.result.width === size.width && destination.result.height === size.height) {
            const fitted = destination.result.bounds
            bounds = { ...fitted, left: fitted.left + destination.shift.x - framing.viewShift.x,
              top: fitted.top + destination.shift.y - framing.viewShift.y }
          } else bounds = objectBounds?.measure(camera, size)?.screen
        }
        if (bounds) {
          outline.setAttribute('x', String(bounds.left))
          outline.setAttribute('y', String(bounds.top))
          outline.setAttribute('width', String(bounds.width))
          outline.setAttribute('height', String(bounds.height))
          const x = bounds.left + bounds.width / 2
          const y = bounds.top + bounds.height / 2
          modelCenter.current?.setAttribute('d', `M${x - 5},${y}h10 M${x},${y - 5}v10`)
        } else if (outline.hasAttribute('width')) {
          outline.removeAttribute('width')
          outline.removeAttribute('height')
          modelCenter.current?.removeAttribute('d')
        }
      }
      // Stable orbit envelope by default; live edges are an explicit opt-in.
      // Focus travel retains ownership of its animated labels.
      if (!idleOrbit.running() && !overview && !focus.ownsCamera() && objectBounds && orbitEnvelope) {
        const measured = explorerLayout(instrumentId).labelBounds === 'live'
          ? objectBounds.measure(camera, stage.size())
          : orbitEnvelope(camera, stage.size(), {
              target: controls.target,
              distance: camera.position.distanceTo(controls.target),
              minPolarAngle: controls.minPolarAngle,
              maxPolarAngle: controls.maxPolarAngle,
            })
        if (measured) view.setModelBounds({ ...measured.screen, depth: measured.depth })
      }
      // One CPU visibility task per animation frame, regardless of how many
      // render/overlay invalidations arrive. It can finish after drawing sleeps.
      if (idleOrbit.running()) {
        markers.refreshOcclusion(instrumentExplorerConfig.anchors.occlusionChecksPerFrame)
      } else if (!visibilityFrame) visibilityFrame = requestAnimationFrame(refreshVisibility)
      writeOverlays()
      focus.writeSpotlight()
      const framedDistance = framing.framedDistance()
      if (framedDistance > 0) {
        view.setZoomed(descriptionZoomed(view.getZoomed(), camera.position.distanceTo(controls.target) / framedDistance))
      }
      if (!idleOrbit.running()) view.set(controls.getAzimuthalAngle(), controls.getPolarAngle())
      if (import.meta.env.DEV && debugBridge) {
        debugBridge.publishCamera({
          target: controls.target.toArray(),
          position: camera.position.toArray(),
          azimuth: controls.getAzimuthalAngle(),
          polar: controls.getPolarAngle(),
          distance: controls.getDistance(),
          orientation: stage.orientation(),
        })
      }
    })
    // Occlusion completes incrementally through requestRender above,
    // including after orbit damping stops; never do an expensive full pass.
    const unsubscribeSettle = stage.onSettle(() => {
      settled = true
      writeOverlays()
      focus.writeSpotlight()
      if (modelReady && !visibilityFrame) notifySettled()
    })
    requestRenderRef.current = stage.requestRender

    // Turns the model to its initial pose (radians, Euler XYZ), centers it on
    // the origin, and re-measures everything derived from its placed
    // geometry. The model never moves after this (the camera orbits it), so
    // its geometry is sampled once per pose. Hotspot and anchor objects are
    // its children, so they turn with it.
    const placeModel = (pose: readonly [number, number, number]) => {
      if (!model) return
      model.position.set(0, 0, 0)
      model.rotation.set(...pose)
      model.updateMatrixWorld(true)
      // Project mesh vertices into the opening pose before finding the pivot.
      // Rotating a mesh's local box can overstate one side of an asymmetric model.
      const bounds = new THREE.Box3().setFromObject(model, true)
      const size = bounds.getSize(new THREE.Vector3())
      model.position.sub(bounds.getCenter(new THREE.Vector3()))
      if (!debug) {
        framing.setClipPlanes(size.length() / 2)
        view.setModelAspect(size.x / size.y)
        markers.setModelSize(size)
        return
      }
      const points = sampleModelPoints(model)
      framing.setModelPoints(points)
      // Sampled vertices, not mesh bounding boxes: a box corner can sit far
      // outside the geometry, and swept through the orbit that overstated
      // the envelope enough to leave the model needlessly small.
      orbitEnvelope = createOrbitEnvelope(points, camera.up)
      framing.setEnvelopeMeasure(explorerLayout(instrumentId).labelBounds === 'envelope' ? orbitEnvelope : undefined)
      // The stage is composed for the full-orbit envelope's aspect (captions
      // keep clear of it); the box's front-view aspect without an envelope.
      view.setModelAspect(framing.envelopeAspect() ?? size.x / size.y)
      markers.setModelSize(size)
    }

    const idleOrbit = createIdleOrbit(stage)
    const idleSettings = instrumentExplorerConfig.idleOrbit
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let modelReady = false
    let pressing = false
    let dragging = false
    let hoveredAnchor: HTMLButtonElement | null = null
    let hiddenAnchors: HTMLDivElement | null = null
    let startTimer = 0
    let idleDelay: number = idleSettings.startDelayMs
    let footerInset = 0
    const dragStart = { azimuth: 0, polar: 0 }
    const pauseIdle = (resetBase = false) => {
      window.clearTimeout(startTimer)
      startTimer = 0
      idleOrbit.stop(resetBase)
    }
    const idleAllowed = () => {
      const anatomy = anatomyStore.getState()
      const layout = layoutStore.getState()
      const { width, height } = stage.size()
      const hovering = hoveredAnchor?.isConnected && hoveredAnchor.style.visibility !== 'hidden' && !hoveredAnchor.closest('[inert]')
      return idleSettings.enabled && !disposed && modelReady && layout.exploreSettled && !layout.exiting
        && width > 0 && height > 0 && !document.hidden
        && !reducedMotion.matches && !calibrating() && !pressing
        && !hovering && !layout.informationOpen
        && anatomy.selectedPartId === null && !anatomy.performanceOpen
        && session.performancePresentation.getState() === 'overview' && !focus.ownsCamera()
    }
    const updateIdle = () => {
      if (!idleAllowed()) { pauseIdle(); return }
      if (!settled || startTimer || idleOrbit.running()) return
      startTimer = window.setTimeout(() => {
        startTimer = 0
        if (idleAllowed() && settled) idleOrbit.start()
      }, idleDelay)
    }
    const normalControls = { damping: controls.enableDamping, pan: controls.enablePan, zoom: controls.enableZoom }
    let orbitCommit: ((pose: CameraPreset) => void) | undefined
    let orbitStart: { id: string; profile: string; pose: CameraPreset } | undefined
    const setHotspotOrbit = (commit?: typeof orbitCommit) => {
      orbitStart = undefined
      orbitCommit = focus.focusedPartId() ? commit : undefined
      controls.enableDamping = orbitCommit ? false : normalControls.damping
      controls.enablePan = orbitCommit ? false : normalControls.pan
      controls.enableZoom = orbitCommit ? true : normalControls.zoom
      if (focus.focusedPartId()) controls.enabled = Boolean(orbitCommit) || debug
    }
    if (import.meta.env.DEV) {
      session.setHotspotInteraction?.({
        setHotspotOrbit,
        refreshHotspotPreview() {
          focus.reframe(true)
        },
        offsetHotspotTarget(start, dx, dy) {
          const eye = new THREE.Vector3(...start.position)
          const target = new THREE.Vector3(...start.target)
          const direction = eye.clone().sub(target)
          const units = 2 * direction.length() * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)
            / (stage.size().height * camera.zoom)
          direction.normalize()
          const right = camera.up.clone().cross(direction).normalize()
          const up = direction.cross(right)
          target.addScaledVector(right, dx * units).addScaledVector(up, -dy * units)
          const pose = { ...start, target: target.toArray() }
          return overview?.toCanonicalCamera(pose) ?? pose
        },
      })
    }
    let dragDistance = 0
    let overviewOrbit: { profile: string; reset: number } | undefined
    const onControlsStart = () => {
      if (import.meta.env.DEV) {
        const preview = layoutStore.getState().compositionPreview
        overviewOrbit = preview?.onOrbitCommit ? { profile: preview.profile, reset: preview.reset } : undefined
      }
      if (import.meta.env.DEV && orbitCommit) {
        const part = focus.geometry()
        if (part) orbitStart = { id: part.id, profile: part.profile, pose: part.canonicalCamera }
      }
      pressing = true
      dragging = false
      dragDistance = controls.getDistance()
      dragStart.azimuth = controls.getAzimuthalAngle()
      dragStart.polar = controls.getPolarAngle()
      idleDelay = idleSettings.resumeDelayMs
      pauseIdle(true)
    }
    const onControlsChange = () => {
      if (!pressing) return
      const moved = Math.max(Math.abs(controls.getAzimuthalAngle() - dragStart.azimuth), Math.abs(controls.getPolarAngle() - dragStart.polar))
      if (moved > DRAG_START_RADIANS || Math.abs(controls.getDistance() - dragDistance) > dragDistance * 0.001) explored = true
      if (!dragging && moved > DRAG_START_RADIANS) {
        dragging = true
        // Hide the layer so marker projection cannot reveal it mid-drag.
        // Hidden buttons also leave the keyboard and accessibility tree.
        hiddenAnchors = anchorsRef.current
        if (hiddenAnchors) hiddenAnchors.hidden = true
      }
    }
    type CameraModel = NonNullable<InspectorGeometry['overview']>['composition']['model']
    const pendingCameraModels: CameraModel[] = []
    const onControlsEnd = () => {
      if (import.meta.env.DEV && orbitCommit && orbitStart) {
        const start = orbitStart
        orbitStart = undefined
        const part = focus.geometry()
        if (part?.id === start.id && part.profile === start.profile && part.profile === stage.orientation()
          && !layoutStore.getState().exiting
          && (part.canonicalCamera.position.some((value, i) => Math.abs(value - start.pose.position[i]) > 1e-10)
            || part.canonicalCamera.target.some((value, i) => Math.abs(value - start.pose.target[i]) > 1e-10))) {
          const duration = part.composition.camera?.duration
          orbitCommit({ ...part.canonicalCamera, ...(duration !== undefined && { duration }) })
        }
      }
      if (import.meta.env.DEV && overview && destination && !focus.ownsCamera()) {
        const zoomed = Math.abs(controls.getDistance() - dragDistance) > dragDistance * .001
        const layout = layoutStore.getState()
        const preview = layout.compositionPreview
        const commit = preview?.onOrbitCommit
        if (commit && !layout.exiting && overviewOrbit?.profile === preview?.profile
          && overviewOrbit?.reset === preview?.reset && (dragging || zoomed)) {
          const model = overview.modelFromOrbit(destination.result, zoomed)
          pendingCameraModels.push(model)
          if (pendingCameraModels.length > 32) pendingCameraModels.shift()
          commit(model)
        }
      }
      pressing = false
      dragging = false
      if (hiddenAnchors) hiddenAnchors.hidden = false
      hiddenAnchors = null
      stage.requestRender()
      updateIdle()
    }
    controls.addEventListener('start', onControlsStart)
    controls.addEventListener('change', onControlsChange)
    controls.addEventListener('end', onControlsEnd)
    const unsubscribeIdleSettle = stage.onSettle(updateIdle)
    stage.setPaused(layoutStore.getState().exiting || session.performancePresentation.getState() === 'video')
    const modelPositionDrag = import.meta.env.DEV ? bindModelPositionDrag(host, renderer.domElement, event => {
      const current = destination?.result
      const preview = layoutStore.getState().compositionPreview
      if (!current || !preview?.onModelPositionCommit || (!preview.moveModel && !event.shiftKey)
        || focus.ownsCamera() || !modelReady) return
      const original = { ...framing.viewShift }
      const authored = current.composition.model.position ?? centeredModelPosition
      const { resolved } = current.placement
      const { frame, bounds } = current
      const size = renderer.domElement.getBoundingClientRect()
      const viewport = stage.size()
      const ratioX = viewport.width / (size.width || viewport.width)
      const ratioY = viewport.height / (size.height || viewport.height)
      let position = authored
      const normalized = (value: number) => Math.round(THREE.MathUtils.clamp(value, -1, 1) * 1000) / 1000
      return {
        move(dx, dy) {
          position = [dx ? normalized((resolved.x + dx * ratioX) / frame.width) : authored[0],
            dy ? normalized((resolved.y + dy * ratioY) / frame.height) : authored[1]]
          const next = resolveModelPosition(frame, bounds, position).resolved
          framing.viewShift.x = original.x + resolved.x - next.x
          framing.viewShift.y = original.y + resolved.y - next.y
          framing.applyViewShift()
          stage.requestRender()
        },
        finish(commit) {
          Object.assign(framing.viewShift, original)
          if (commit && position.some((value, axis) => value !== authored[axis])) {
            preview.onModelPositionCommit?.(position)
          } else {
            framing.applyViewShift()
            stage.requestRender()
          }
        },
      }
    }) : undefined
    const unsubscribeLayout = layoutStore.subscribe((layout, previous) => {
      if (layout.exiting !== previous.exiting) {
        if (layout.exiting) {
          modelPositionDrag?.cancel()
          focus.cancelPendingEntry()
        }
        stage.setPaused(layout.exiting || session.performancePresentation.getState() === 'video')
        updateIdle()
      }
      // The editor can clear its preview while the map is fading this canvas out.
      if (layout.exiting) return
      if (layout.compositionPreview !== previous.compositionPreview || layout.hotspotPreview !== previous.hotspotPreview) {
        if (calibrating(layout) && !calibrating(previous) && !focus.ownsCamera()) resetOverview()
        setOverviewZoom(framing.framedDistance(), focus.ownsCamera())
        updateIdle()
      }
      if (import.meta.env.DEV && layout.compositionPreview !== previous.compositionPreview && focus.focusedPartId()) {
        // The overview draft is still useful on return. A viewport/profile
        // change during close-up must resolve the hotspot instead of closing it.
        if (layout.compositionPreview?.profile !== previous.compositionPreview?.profile) focus.reframe()
      } else if (import.meta.env.DEV && layout.compositionPreview !== previous.compositionPreview) {
        const next = layout.compositionPreview
        const current = previous.compositionPreview
        if (next?.moveModel !== current?.moveModel || !next?.onModelPositionCommit
          || next?.profile !== current?.profile || next?.reset !== current?.reset) modelPositionDrag?.cancel()
        if (next?.showModelOutline !== current?.showModelOutline) stage.requestRender()
        const matches = (model: CameraModel) => next
          && next.composition.model.scale === model.scale
          && next.composition.model.rotation.every((angle, axis) => angle === model.rotation[axis])
        const captured = pendingCameraModels.findLastIndex(matches)
        const fromCamera = captured >= 0
        if (fromCamera) pendingCameraModels.splice(0, captured + 1)
        if (next && current && destination && next.profile === current.profile && next.reset === current.reset
          && (fromCamera || matches(current.composition.model))) {
          const result = destination.result
          const position = next.composition.model.position ?? centeredModelPosition
          const previousPosition = result.composition.model.position ?? centeredModelPosition
          if (position.some((value, axis) => value !== previousPosition[axis])) {
            const placement = resolveModelPosition(result.frame, result.bounds, position)
            const x = placement.resolved.x - result.placement.resolved.x
            const y = placement.resolved.y - result.placement.resolved.y
            const bounds = { ...result.bounds, left: result.bounds.left + x, top: result.bounds.top + y }
            destination.shift.x -= x
            destination.shift.y -= y
            destination.result = { ...result, bounds, placement, composition: next.composition }
            if (!focus.ownsCamera()) {
              framing.viewShift.x -= x
              framing.viewShift.y -= y
              framing.applyViewShift()
              view.setModelBounds(bounds)
              if (!explored) overviewHotspots = undefined
              markers.invalidate()
              stage.requestRender()
            }
          } else destination.result = { ...result, composition: next.composition }
          if (!fromCamera && overviewHotspots) session.notifyOverview()
        } else {
          pendingCameraModels.length = 0
          resetOverview()
        }
      }
      if (layout.safeArea !== previous.safeArea || layout.playbackHeight !== previous.playbackHeight) resize()
      if (layout.hotspotPreview !== previous.hotspotPreview) focus.reframe(true)
      if (layout.interactionExclusion !== previous.interactionExclusion) stage.requestRender()
      if (layout.informationOpen !== previous.informationOpen) {
        idleDelay = idleSettings.resumeDelayMs
        updateIdle()
      }
      if (layout.exploreSettled !== previous.exploreSettled) updateIdle()
      if (layout.contextualMap === previous.contextualMap && layout.safeArea === previous.safeArea
        && layout.playbackHeight === previous.playbackHeight && layout.headerHeight === previous.headerHeight) return
      footerInset = layout.playbackHeight ?? (Number.parseFloat(getComputedStyle(host).getPropertyValue('--map-footer-height')) || 0)
      stage.requestRender()
    })
    const getAnchor = (target: EventTarget | null) => {
      const anchor = target instanceof Element ? target.closest<HTMLButtonElement>('.instrument-anchor') : null
      return anchor && host.contains(anchor) && !anchor.closest('[inert]') ? anchor : null
    }
    const setHoveredAnchor = (anchor: HTMLButtonElement | null) => {
      if (anchor === hoveredAnchor) return
      hoveredAnchor = anchor
      idleDelay = idleSettings.resumeDelayMs
      updateIdle()
    }
    const onAnchorOver = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      const anchor = getAnchor(event.target)
      if (anchor) setHoveredAnchor(anchor)
    }
    const onAnchorOut = (event: PointerEvent) => {
      if (event.pointerType !== 'touch' && event.target instanceof Node && hoveredAnchor?.contains(event.target)) {
        setHoveredAnchor(getAnchor(event.relatedTarget))
      }
    }
    host.addEventListener('pointerover', onAnchorOver)
    host.addEventListener('pointerout', onAnchorOut)
    reducedMotion.addEventListener('change', updateIdle)
    document.addEventListener('visibilitychange', updateIdle)

    const resize = () => {
      if (!stage.resize()) { pauseIdle(); return }
      noteFrame = undefined
      const layout = layoutStore.getState()
      footerInset = layout.playbackHeight ?? (Number.parseFloat(getComputedStyle(host).getPropertyValue('--map-footer-height')) || 0)
      if (!overview && !focus.focusedPartId()) {
        framing.reframe()
        return
      }
      const safe = readSafeArea()
      const { width, height } = stage.size()
      const profile = overview?.profileFor(layout) ?? stage.orientation()
      const key = JSON.stringify([width, height, footerInset, safe, profile])
      if (key !== lastFrameKey) {
        modelPositionDrag?.cancel()
        lastFrameKey = key
        if (focus.ownsCamera()) focus.reframe()
        else resetOverview(safe, true)
      }
      if (focus.ownsCamera()) framing.applyViewShift()
      stage.requestRender()
    }

    const unsubscribePerformance = session.performancePresentation.subscribe((phase, previous) => {
      const exiting = layoutStore.getState().exiting
      stage.setPaused(exiting || phase === 'video')
      if (!exiting && previous === 'video' && phase !== 'video') resize()
      updateIdle()
    })

    // Camera focus follows the anatomy store's selection.
    const unsubscribeAnatomy = anatomyStore.subscribe((state, previous) => {
      if (state.performanceOpen && !previous.performanceOpen) {
        idleDelay = idleSettings.resumeDelayMs
        pauseIdle()
        // Clear any residual OrbitControls damping without advancing the
        // currently presented pose while the stage slides away.
        const position = camera.position.clone()
        const target = controls.target.clone()
        const damping = controls.enableDamping
        controls.enableDamping = false
        controls.update()
        camera.position.copy(position)
        controls.target.copy(target)
        controls.update()
        controls.enableDamping = damping
      }
      if (state.selectedPartId !== previous.selectedPartId) {
        hoveredAnchor = null
        idleDelay = idleSettings.resumeDelayMs
        pauseIdle()
        setOverviewZoom(framing.framedDistance(), true)
        if (import.meta.env.DEV) setHotspotOrbit()
        const layout = layoutStore.getState()
        const delay = state.selectedPartId !== null && layout.informationOpen
          ? instrumentExplorerConfig.focus.descriptionEntryDelay : 0
        focus.apply(state.selectedPartId, false, delay)
      }
      updateIdle()
    })
    const syncHotspots = () => {
      if (!model) return
      markers.syncHotspots(hotspots)
      // A focused hotspot that was deleted (or renamed) in the editor has
      // nothing left to focus on.
      const focusedPartId = focus.focusedPartId()
      if (focusedPartId && !markers.find(focusedPartId)) anatomyStore.getState().returnToInstrument()
      setAnchorItems(markers.all()
        .map(({ id, label, hotspot }) => ({ id, label, hotspot })))
      stage.requestRender()
    }
    const disposeGestures = createCanvasGestures(renderer.domElement, {
      onTap: () => false,
      onClick: event => {
        const layout = layoutStore.getState()
        if (focus.focusedPartId() !== null) {
          // A repeat tap can land on the canvas after the marker becomes
          // inert. Keep the selected part while the description collapses.
          if (!layout.informationOpen) anatomyStore.getState().returnToInstrument()
          return
        }
        if (focus.ownsCamera()) return
        const anatomy = anatomyStore.getState()
        if (onEmptyCanvasClick && modelReady && model && layout.exploreSettled && !layout.exiting
          && !debug && !layout.compositionPreview?.onOrbitCommit && !layout.compositionPreview?.onModelPositionCommit && !anatomy.performanceOpen
          && !pickModelPoint(event, renderer.domElement, camera, model)) onEmptyCanvasClick()
      },
    })

    const detachDebug = import.meta.env.DEV ? debugBridge?.attach({
      applyLighting: stage.setLighting,
      setModelRotation: pose => {
        if (!model) return
        placeModel(pose)
        // From the front, at whatever distance the new pose fits — unless a
        // focused part owns the camera (the re-frame then waits for it).
        if (!focus.ownsCamera()) {
          camera.position.set(0, 0, 1)
          controls.target.set(0, 0, 0)
        }
        framing.reframe()
      },
    }) : undefined

    // Re-frame when the typography recomposes the stage (label size,
    // orientation, model aspect) — unless a focused part owns the camera.
    let appliedFrame = view.getModelFrame()
    const unsubscribeView = view.subscribe(() => {
      const next = view.getModelFrame()
      if (next === appliedFrame) return
      appliedFrame = next
      if (!overview) framing.reframe()
    })

    const observer = new ResizeObserver(resize)
    observer.observe(host)
    const readGeometry = (overviewCoordinates = false): Omit<InspectorGeometry, 'selectedPartId'> => {
      const origin = inspectorRoot.getBoundingClientRect()
      const hostRect = host.getBoundingClientRect()
      const size = stage.size()
      const scaleX = size.width > 0 ? hostRect.width / size.width : 1
      const scaleY = size.height > 0 ? hostRect.height / size.height : 1
      const screen = modelReady ? objectBounds?.measure(camera, size)?.screen : undefined
      // The overview snapshot is in destination coordinates even when the
      // host is holding its model wrapper in a scaled entry pose.
      const local = (rect: DOMRect) => overviewCoordinates ? {
        left: (rect.left - hostRect.left) / (scaleX || 1), top: (rect.top - hostRect.top) / (scaleY || 1),
        width: rect.width / (scaleX || 1), height: rect.height / (scaleY || 1),
      } : {
        left: rect.left - origin.left, top: rect.top - origin.top,
        width: rect.width, height: rect.height,
      }
      const viewport = overviewCoordinates ? size : origin
      const hotspot = overviewCoordinates ? undefined : focus.geometry()
      return {
        ...(hotspot && { hotspot: { ...hotspot, description: { placement: descriptionPlacement, bounds: local(note.getBoundingClientRect()), frame: descriptionFrame() } } }),
        overview: destination?.result,
        overviewReady: Boolean(overviewHotspots),
        overviewHotspots,
        firstFrame: modelReady,
        settled: modelReady && settled && !visibilityFrame,
        stageOrigin: { left: origin.left, top: origin.top },
        modelBounds: screen ? {
          left: hostRect.left - origin.left + screen.left * scaleX,
          top: hostRect.top - origin.top + screen.top * scaleY,
          width: screen.width * scaleX, height: screen.height * scaleY,
        } : null,
        hotspots: markers.all().map(({ id }) => {
          const element = anchorElements.current.get(id)
          const projected = element ? local(element.getBoundingClientRect()) : undefined
          const onStage = projected && projected.left + projected.width > 0 && projected.left < viewport.width
            && projected.top + projected.height > 0 && projected.top < viewport.height
          const presentationExcluded = element?.hasAttribute('data-presentation-excluded')
          const occluded = element?.style.visibility === 'hidden' && !presentationExcluded
          const visible = Boolean(onStage && element?.style.visibility === 'visible'
            && !element.closest('[hidden]') && Number(getComputedStyle(element).opacity) > 0)
          const marker = visible ? element?.querySelector('.instrument-anchor__surface') : undefined
          return {
            id, visible, occluded,
            ...(presentationExcluded && projected ? { presentationExcluded: true, projectedTarget: projected } : {}),
            markerBounds: marker ? local(marker.getBoundingClientRect()) : null,
            interactionBounds: visible && projected && (overviewCoordinates || !element?.closest('[inert]')) ? projected : null,
          }
        }),
      }
    }
    const unregisterGeometry = session.setGeometryReader(readGeometry)
    session.setOverviewReset(resetOverview)
    void stage.loadModel(url, loadedModel => {
      model = loadedModel
      objectBounds = createObjectBounds(model)
      placeModel(rotation)
      if (!debug) overview = createInspectorOverview(stage, model, instrumentId, initialCamera, observe)
      markers.attach(model)
      syncHotspots()
      resize()
    }).then(loadedModel => {
      if (!loadedModel || disposed) return
      setStatus('ready')
      modelReady = true
      onReady()
      updateIdle()
    }).catch(error => {
      if (!disposed) {
        setStatus('error')
        onError(error)
      }
    })

    return () => {
      disposed = true
      observe?.('stage:dispose')
      unregisterGeometry()
      if (import.meta.env.DEV) session.setHotspotInteraction?.({})
      session.setOverviewReset(undefined)
      if (hiddenAnchors) hiddenAnchors.hidden = false
      hiddenAnchors = null
      cancelAnimationFrame(visibilityFrame)
      pauseIdle()
      document.removeEventListener('visibilitychange', updateIdle)
      host.removeEventListener('pointerover', onAnchorOver)
      host.removeEventListener('pointerout', onAnchorOut)
      controls.removeEventListener('start', onControlsStart)
      controls.removeEventListener('change', onControlsChange)
      controls.removeEventListener('end', onControlsEnd)
      unsubscribeIdleSettle()
      unsubscribeLayout()
      reducedMotion.removeEventListener('change', updateIdle)
      requestRenderRef.current = () => {}
      observer.disconnect()
      unsubscribeRender()
      unsubscribeSettle()
      noteObserver.disconnect()
      unsubscribeAnatomy()
      unsubscribePerformance()
      unsubscribeView()
      if (import.meta.env.DEV) detachDebug?.()
      disposeGestures()
      modelPositionDrag?.dispose()
      focus.dispose()
      model?.removeFromParent()
      stage.dispose()
    }
  }, [allowZoom, anatomyStore, debug, debugBridge, hotspots, initialCamera, instrumentId, layoutStore, onEmptyCanvasClick, onError, onReady, rotation, session, url, view])

  return <div ref={hostRef} className="instrument-explore__model-canvas relative isolate block size-full">
    {import.meta.env.DEV && <svg className="pointer-events-none absolute inset-0 z-[3] size-full" aria-hidden="true">
      <rect ref={modelOutline} data-inspector-model-outline="" stroke="#91eebc" fill="none" />
      <path ref={modelCenter} stroke="#91eebc" fill="none" />
    </svg>}
    <div ref={safeAreaRef} aria-hidden="true" className="inspector-safe-area" />
    {status === 'loading' && <output className="instrument-explore__status absolute top-1/2 left-1/2 m-0 text-[#aaa9a3] text-[0.72rem] tracking-[0.08em] uppercase [transform:translate(-50%,-50%)]">Loading {name} model</output>}
    {status === 'error' && <p className="instrument-explore__status absolute top-1/2 left-1/2 m-0 text-[#aaa9a3] text-[0.72rem] tracking-[0.08em] uppercase [transform:translate(-50%,-50%)]" role="alert">{name} model unavailable</p>}
    <div ref={spotlightRef} className="instrument-explore__spotlight pointer-events-none absolute inset-0 z-[1] opacity-0" aria-hidden="true" />
    {anchorItems.length > 0 && (
      <div ref={anchorsRef} inert={selectedPartId !== null || session.focusActive()}
        className="instrument-anchors pointer-events-none absolute inset-0 z-[2]">
        {anchorItems.map(anchor => (
          <button
            key={anchor.id}
            ref={element => {
              if (!element) return
              anchorElements.current.set(anchor.id, element)
              requestRenderRef.current()
              return () => { anchorElements.current.delete(anchor.id) }
            }}
            type="button"
            className={[
              'instrument-anchor pointer-events-auto invisible absolute top-0 left-0 m-0 flex size-[44px] items-center justify-center border-0 bg-transparent p-0 opacity-100 cursor-pointer focus-visible:rounded-full focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-[3px]',
              anchor.id === selectedPartId && 'instrument-anchor--selected',
            ].filter(Boolean).join(' ')}
            aria-label={anchor.label}
            onClick={() => {
              selectAnatomyPart(anchor.id)
            }}
          >
            {/* The Watch performance node's glowing circle, with a magnifier. */}
            <ActionSurface className="instrument-anchor__surface pointer-events-none grid size-[44px] flex-none place-items-center rounded-full text-ivory"><ActionIcon media="inspect" /></ActionSurface>
          </button>
        ))}
      </div>
    )}
    <div ref={noteRef} className="instrument-anatomy-label" aria-hidden={selectedPartId === null} inert={selectedPartId === null}>
      <div className="instrument-anatomy-copy" role="status">
        <ActionIcon media="discover" />
        <h3>{noteContent.title}</h3>
        <p>{noteContent.description}</p>
      </div>
      <button ref={anatomyReturn} type="button" className="instrument-anatomy-return sr-only focus-visible:not-sr-only"
        onClick={() => anatomyStore.getState().returnToInstrument()}>Return to instrument overview</button>
    </div>
    {import.meta.env.DEV && debugBridge && DebugPanel && <DebugPanel instrumentId={instrumentId} rotation={rotation} bridge={debugBridge} />}
  </div>
}
