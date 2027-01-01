import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ProductionExperience, type ExperienceCalibration, type ExperienceCalibrationProps } from '../../app/ProductionExperience'
import type { HotspotComposition, InspectorHotspotGeometry } from '../../modules/instrument-inspector'
import type { MapCalibrationControls } from '../../modules/orchestra-map/contracts'
import type { InspectorProfile } from '../../modules/instrument-inspector/composition/definitions'
import { calibrationKey } from '../../shared/utilities/calibration-key'
import { useNavigationStore } from '../../modules/orchestra-map/navigation/navigation-store'
import InspectorCalibration from './InspectorCalibration'
import { inspectorStorageKey, loadInspectorWorkspace } from './inspector-workspace'
import { bindHotspotGestures } from './hotspot-gestures'
import { authoredHotspots, hotspotStorageKey, loadHotspotDrafts, mergeHotspotDrafts } from './hotspot-workspace'
import { downloadBlob, exportComposition, saveWorkspace } from './workspace'
import { createArtDirectionArchive } from './export-all'
import './inspector-calibration.css'

const viewportProfile = (): InspectorProfile => innerWidth < innerHeight ? 'portrait' : 'landscape'
const keyOf = (id: string, part: string, profile: InspectorProfile) => `${id}/${part}/${profile}`
const format = (values?: readonly number[]) => values?.map(value => value.toFixed(3)).join(', ') ?? 'default'

function createEditor(): ExperienceCalibration {
  let overviewWorkspace = loadInspectorWorkspace()
  const getWorkspace = () => overviewWorkspace
  const saveOverview = (workspace: typeof overviewWorkspace) => {
    overviewWorkspace = workspace
    saveWorkspace(inspectorStorageKey, workspace)
  }
  const { drafts, migrated, writable } = loadHotspotDrafts()
  let working: { key: string; patch: HotspotComposition } | undefined
  let exporting = false
  let map: MapCalibrationControls | null = null
  let mapState = { active: false, guides: true, preview: false }

  function Attachment(props: ExperienceCalibrationProps) {
    const { shell, inspector, caption, mode, part, inspectorPresented, hotspotTransition, frame, setPreview } = props
    const instrumentId = useNavigationStore(state => state.navigation.level === 'instrument' ? state.navigation.instrumentId : undefined)
    const [active, setActive] = useState(false)
    const [preview, setClean] = useState(false)
    const [guides, setGuides] = useState(true)
    const [profile, setProfile] = useState(viewportProfile)
    const [mapReady, setMapReady] = useState(false)
    const [hotspot, setHotspot] = useState<InspectorHotspotGeometry>()
    const [status, setStatus] = useState(migrated ? `Recovered ${migrated} legacy camera views` : '')
    const [exportStatus, setExportStatus] = useState('')
    const inspectorCommand = useRef<(key: string, shift: boolean) => void>(undefined)
    const registerCommand = (command?: typeof inspectorCommand.current) => { inspectorCommand.current = command }
    const keyRef = useRef<string>(undefined)
    const cancelGesture = useRef<() => void>(undefined)
    const flushTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
    const flush = () => {
      if (flushTimer.current !== undefined) clearTimeout(flushTimer.current)
      flushTimer.current = undefined
      if (!writable) { setStatus('Newer draft format preserved. Export to save this session.'); return }
      try { saveWorkspace(hotspotStorageKey, { version: 1, draft: drafts }) }
      catch { setStatus('Local storage unavailable. Press Shift+E to export.') }
    }
    const queueSave = () => {
      if (flushTimer.current !== undefined) clearTimeout(flushTimer.current)
      flushTimer.current = setTimeout(flush, 150)
    }

    useEffect(() => {
      const resize = () => setProfile(viewportProfile())
      window.addEventListener('resize', resize)
      const root = shell.current?.querySelector('.production-orchestra-map')
      const ensemble = root?.querySelector('.production-map-ensemble')
      const readRoute = () => setMapReady(Boolean(root && !root.hasAttribute('data-exploring') && !ensemble?.hasAttribute('data-handoff')))
      const observer = new MutationObserver(readRoute)
      if (root) observer.observe(root, { attributes: true, attributeFilter: ['data-exploring'] })
      if (ensemble) observer.observe(ensemble, { attributes: true, attributeFilter: ['data-handoff'] })
      readRoute()
      return () => { observer.disconnect(); window.removeEventListener('resize', resize) }
    }, [shell])

    useLayoutEffect(() => {
      mapState = { active: active && mode === 'map' && mapReady, preview, guides }
      map?.setState(mapState)
    }, [active, guides, mapReady, mode, preview])

    useLayoutEffect(() => {
      if (!active || preview || mode !== 'explore' || !inspectorPresented || !part) {
        setHotspot(undefined)
        return
      }
      const geometry = inspector.current?.getGeometry()
      setHotspot(geometry?.instrumentId === instrumentId && geometry?.hotspot?.id === part ? geometry.hotspot : undefined)
    }, [active, inspector, inspectorPresented, instrumentId, mode, part, preview, profile, props.revision])

    const context = mode === 'map' ? 'map' : part ? 'hotspot' : 'inspector'
    const editable = active && !preview && mode === 'explore' && inspectorPresented
    const overviewActive = editable && !part && !hotspotTransition && frame?.geometry.instrumentId === instrumentId
    const currentPart = part ?? undefined
    const gestureKey = editable && instrumentId && currentPart && hotspot?.id === currentPart && hotspot.profile === profile && hotspot.ready
      ? keyOf(instrumentId, currentPart, profile) : undefined

    useLayoutEffect(() => {
      const root = shell.current
      const handle = inspector.current
      keyRef.current = gestureKey
      if (!gestureKey || !root || !handle || !instrumentId || !currentPart) return
      const currentKey = () => viewportProfile() === profile && keyRef.current === gestureKey ? gestureKey : undefined
      const latest = () => drafts[instrumentId]?.[currentPart]?.[profile]
      const edit = (patch: HotspotComposition | undefined, commit: boolean) => {
        if (patch && currentKey() !== gestureKey) return
        working = patch && !commit ? { key: gestureKey, patch } : undefined
        if (patch && commit) {
          ((drafts[instrumentId] ??= {})[currentPart] ??= {})[profile] = { ...latest(), ...patch }
          setStatus('')
          queueSave()
        }
        // Native orbit releases with a canonical camera snapshot. Applying
        // the same draft here also resolves anchor protection for that pose.
        handle.refreshHotspotPreview?.()
        if (commit) setHotspot(handle.getGeometry().hotspot)
      }
      const gesture = bindHotspotGestures(root, handle, gestureKey, currentKey, edit)
      cancelGesture.current = gesture.cancel
      root.dataset.hotspotCalibrating = ''
      return () => {
        keyRef.current = undefined
        delete root.dataset.hotspotCalibrating
        cancelGesture.current = undefined
        gesture.dispose()
        if (flushTimer.current !== undefined) flush()
      }
    // Gesture ownership changes only at an identity, profile or readiness boundary.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentPart, gestureKey, inspector, instrumentId, profile, shell])

    useEffect(() => {
      if (migrated && writable) flush()
      const flushPending = () => { if (flushTimer.current !== undefined) flush() }
      window.addEventListener('pagehide', flushPending)
      return () => { window.removeEventListener('pagehide', flushPending); flushPending() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    useLayoutEffect(() => {
      const root = shell.current
      if (!root || !active) return
      root.dataset.calibrationLayer = context
      root.toggleAttribute('data-hotspot-guides', Boolean(gestureKey && guides))
      return () => {
        delete root.dataset.calibrationLayer
        delete root.dataset.hotspotGuides
      }
    }, [active, context, gestureKey, guides, shell])

    useEffect(() => {
      const keydown = (event: KeyboardEvent) => {
        const exportAll = event.code === 'KeyE' && event.shiftKey && event.altKey
          && event.metaKey !== event.ctrlKey && !event.defaultPrevented && !event.repeat
          && !(event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]'))
        if (exportAll && active && !document.querySelector('[role="dialog"], dialog[open]')) {
          event.preventDefault()
          event.stopImmediatePropagation()
          if (exporting) return
          exporting = true
          let feedback: string
          try {
            const hotspot = structuredClone(drafts)
            if (working) {
              const [id, part, profile] = working.key.split('/') as [string, string, InspectorProfile]
              const orientations = (hotspot[id] ??= {})[part] ??= {}
              orientations[profile] = { ...orientations[profile], ...working.patch }
            }
            const archive = createArtDirectionArchive({ map: map?.exportDrafts, inspector: overviewWorkspace.draft, hotspot })
            downloadBlob(archive.filename, new Blob([archive.bytes], { type: 'application/zip' }))
            feedback = `All compositions exported (${archive.manifest.configurations.length} files).`
          } catch (error) {
            feedback = `Export All failed. ${error instanceof Error ? error.message : String(error)}`
          } finally {
            exporting = false
          }
          if (mode === 'map' && map && mapReady && !preview) map.reportExport(feedback)
          else setExportStatus(feedback)
          return
        }
        const key = calibrationKey(event)
        if (key === 'm' && overviewActive && frame) {
          event.preventDefault()
          event.stopImmediatePropagation()
          inspectorCommand.current?.(key, event.shiftKey)
          return
        }
        if (!key || !['c', 'p', 'd', 'r', 'e'].includes(key) || (!active && key !== 'c')
          || document.querySelector('[role="dialog"], dialog[open]')) return
        if (exportStatus) setExportStatus('')
        if (key === 'c') {
          setActive(!active)
          setClean(false)
          setStatus('')
        } else if (key === 'p') setClean(!preview)
        else if (key === 'd') setGuides(!guides)
        else if (mode === 'map' && mapReady) map?.command(event)
        else if (overviewActive && frame) inspectorCommand.current?.(key, event.shiftKey)
        else if (gestureKey && instrumentId && currentPart) {
          const handle = inspector.current
          if (key === 'r') {
            if (event.shiftKey) {
              setStatus('R resets this hotspot and orientation')
            } else {
              cancelGesture.current?.()
              working = undefined
              const orientations = drafts[instrumentId]?.[currentPart]
              if (orientations) delete orientations[profile]
              flush()
              handle?.refreshHotspotPreview?.()
              setHotspot(handle?.getGeometry().hotspot)
            }
          } else if (event.shiftKey) {
            exportComposition('hotspot-compositions.json', mergeHotspotDrafts(drafts))
            setStatus('Hotspot JSON downloaded')
          } else {
            const authored = mergeHotspotDrafts(drafts)[instrumentId]?.[currentPart]?.[profile] ?? {}
            const text = JSON.stringify({ [instrumentId]: { [currentPart]: { [profile]: authored } } }, null, 2)
            if (navigator.clipboard) void navigator.clipboard.writeText(text).then(
              () => setStatus('Hotspot JSON copied'),
              () => setStatus('Clipboard unavailable. Press Shift+E to export.'),
            )
            else setStatus('Clipboard unavailable. Press Shift+E to export.')
          }
        }
        event.preventDefault()
        event.stopImmediatePropagation()
      }
      window.addEventListener('keydown', keydown, true)
      return () => window.removeEventListener('keydown', keydown, true)
    })

    const draft = instrumentId && currentPart ? drafts[instrumentId]?.[currentPart]?.[profile] : undefined
    const definitions = instrumentId && currentPart ? authoredHotspots[instrumentId]?.[currentPart] : undefined
    const source = draft?.camera ? 'Draft camera' : definitions?.[profile]?.camera ? 'Authored camera'
      : definitions?.[profile === 'portrait' ? 'landscape' : 'portrait']?.camera ? 'Inherited camera'
      : hotspot?.composition.camera ? 'Legacy camera' : 'Automatic camera'
    return <>
      {mode === 'explore' && instrumentId && <InspectorCalibration key={instrumentId}
        instrumentId={instrumentId} captionElement={caption} frame={frame} setPreview={setPreview}
        active={overviewActive} calibrationActive={active} clean={preview} guides={guides} registerCommand={registerCommand}
        exportStatus={exportStatus} getWorkspace={getWorkspace} saveOverview={saveOverview} />}
      {active && exportStatus && (preview || (context === 'map' && (!map || !mapReady)) ||
        (context === 'inspector' && !overviewActive) || (context === 'hotspot' && !hotspot)) &&
        <output className="inspector-calibration__status">{exportStatus}</output>}
      {editable && currentPart && hotspot && <>
        {guides && <svg className="inspector-calibration" viewBox={`0 0 ${hotspot.viewport.width} ${hotspot.viewport.height}`} aria-hidden="true">
          <rect x={hotspot.frame.left} y={hotspot.frame.top} width={hotspot.frame.width} height={hotspot.frame.height} stroke="#7abbbc" />
          {hotspot.projectedAnchor && <circle cx={hotspot.projectedAnchor.x} cy={hotspot.projectedAnchor.y} r="5" stroke="#f4dc9b" />}
        </svg>}
        <output className="inspector-calibration__status">
          {instrumentId} · {currentPart} · {profile} · {source}{draft && !draft.camera ? ' · Draft placement' : ''}<br />
          Eye {format(hotspot.canonicalCamera.position)} · Target {format(hotspot.canonicalCamera.target)}<br />
          Offset {format(hotspot.composition.position)} → {Math.round(hotspot.offset.resolved.x)}, {Math.round(hotspot.offset.resolved.y)} px · Description {format(hotspot.composition.description?.position)}<br />
          {exportStatus || status || 'C Exit · Esc Back · Drag Orbit · Wheel Zoom · Alt Drag Target · Shift Drag Position · Drag Text · P Preview · D Guides · R Reset · E Copy · ⇧E Export'}
        </output>
      </>}
    </>
  }

  return {
    Attachment,
    registerMap(controls) { map = controls; map?.setState(mapState) },
    readOverview: (id, profile) => overviewWorkspace.draft[id]?.[profile],
    readHotspot(id, part, profile) {
      const saved = drafts[id]?.[part]?.[profile]
      return working?.key === keyOf(id, part, profile) ? { ...saved, ...working.patch } : saved
    },
  }
}

export default function CalibrationExperience() {
  const [editor] = useState(createEditor)
  return <ProductionExperience editor={editor} />
}
