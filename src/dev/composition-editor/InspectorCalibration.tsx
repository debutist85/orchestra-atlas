import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { writeCaptionPosition, type CaptionCalibrationFrame } from '../../app/layout/useCaptionPlacement'
import type { OrchestraInstrument } from '../../domain/orchestra'
import type { InspectorLayout } from '../../modules/instrument-inspector'
import { calibrationKey } from '../../shared/utilities/calibration-key'
import { inspectorCompositions, inspectorCompositionFor, type InspectorComposition, type InspectorProfile, type ModelPosition } from '../../modules/instrument-inspector/composition/definitions'
import { InspectorGuides } from './InspectorGuides'
import { loadInspectorWorkspace } from './inspector-workspace'
import { exportComposition, inspectorStorageKey, saveWorkspace } from './workspace'
import './inspector-calibration.css'

type Preview = InspectorLayout['compositionPreview']
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
const round = (n: number) => Math.round(n * 1000) / 1000
const profileForViewport = (): InspectorProfile => innerWidth < innerHeight ? 'portrait' : 'landscape'

export default function InspectorCalibration({ instrumentId, frame, setPreview, captionElement }: {
  instrumentId: OrchestraInstrument
  frame?: CaptionCalibrationFrame
  setPreview: (value: Preview) => void
  captionElement: RefObject<HTMLElement | null>
}) {
  const [active, setActive] = useState(false)
  const [moveModel, setMoveModel] = useState(false)
  const [clean, setClean] = useState(false)
  const [guides, setGuides] = useState(true)
  const [status, setStatus] = useState('')
  const [profile, setProfile] = useState(profileForViewport)
  const [workspace, setWorkspace] = useState(loadInspectorWorkspace)
  const [reset, setReset] = useState(0)
  const commit = useRef<NonNullable<NonNullable<Preview>['onOrbitCommit']>>(() => {})
  const onOrbitCommit = useCallback<NonNullable<NonNullable<Preview>['onOrbitCommit']>>(model => commit.current(model), [])
  const positionCommit = useRef<(position: ModelPosition) => void>(() => {})
  const onModelPositionCommit = useCallback((position: ModelPosition) => positionCommit.current(position), [])
  const overview = frame?.geometry.overview
  const composition = workspace.draft[instrumentId]?.[profile] ?? inspectorCompositionFor(instrumentId, profile)

  useEffect(() => {
    const resize = () => setProfile(profileForViewport())
    window.addEventListener('resize', resize)
    return () => {
      window.removeEventListener('resize', resize)
      setPreview(undefined)
    }
  }, [setPreview])
  useLayoutEffect(() => {
    setPreview({ profile, composition, reset, showModelOutline: active && !clean && guides, moveModel,
      onOrbitCommit: active && !clean ? onOrbitCommit : undefined,
      onModelPositionCommit: active && !clean ? onModelPositionCommit : undefined })
  }, [active, clean, composition, guides, moveModel, onModelPositionCommit, onOrbitCommit, profile, reset, setPreview])

  function edit(value: InspectorComposition | undefined, all = false) {
    const draft = { ...(all ? inspectorCompositions : workspace.draft) }
    if (!all) {
      const entry = { ...draft[instrumentId] }
      if (value) entry[profile] = value
      else delete entry[profile]
      if (entry.landscape || entry.portrait) draft[instrumentId] = entry
      else delete draft[instrumentId]
    }
    const next = { ...workspace, draft }
    setWorkspace(next)
    try { saveWorkspace(inspectorStorageKey, next); setStatus('') }
    catch { setStatus('Local storage unavailable. Press Shift+E to export.') }
  }

  useEffect(() => {
    commit.current = model => edit({ ...composition, model: { ...model, position: composition.model.position } })
    positionCommit.current = position => edit({ ...composition, model: { ...composition.model, position } })
  })

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      const key = calibrationKey(event)
      if (!key || (!active && key !== 'c') || !['c', 'p', 'd', 'r', 'e'].includes(key)
        || document.querySelector('[role="dialog"], dialog[open]')) return
      event.preventDefault()
      event.stopImmediatePropagation()
      if (key === 'c') {
        setActive(!active)
        setClean(false)
        setStatus('')
        if (!active) setReset(value => value + 1)
      }
      if (key === 'p') {
        setClean(!clean)
      }
      if (key === 'd') setGuides(!guides)
      if (key === 'r') {
        if (event.shiftKey && !window.confirm('Reset all local Inspector compositions?')) return
        edit(inspectorCompositions[instrumentId]?.[profile], event.shiftKey)
        setReset(value => value + 1)
      }
      if (key === 'e') {
        if (event.shiftKey) {
          exportComposition('inspector-compositions.json', workspace.draft)
          setStatus('Inspector JSON downloaded.')
        } else {
          const fragment = JSON.stringify({ [instrumentId]: { [profile]: composition } }, null, 2)
          if (!navigator.clipboard) {
            setStatus('Clipboard unavailable. Press Shift+E to export.')
            return
          }
          void navigator.clipboard.writeText(fragment).then(
            () => setStatus('Inspector JSON copied.'),
            () => setStatus('Clipboard unavailable. Press Shift+E to export.'),
          )
        }
      }
    }
    window.addEventListener('keydown', keydown, true)
    return () => window.removeEventListener('keydown', keydown, true)
  })

  const captionDraft = useRef<{ width: number; height: number; left: number; top: number; anchor: readonly [number, number];
    save: (position: readonly [number, number]) => void } | undefined>(undefined)
  const captionReady = Boolean(frame && overview)
  useLayoutEffect(() => {
    if (!frame || !overview) return
    const { captionFrame: bounds } = frame
    captionDraft.current = {
      width: bounds.width, height: bounds.height, left: bounds.left, top: bounds.top,
      anchor: composition.caption?.position ?? [(frame.caption.left - bounds.left) / bounds.width,
        (frame.caption.top - bounds.top) / bounds.height],
      save: position => edit({ ...composition, caption: { position } }),
    }
  })
  useEffect(() => {
    const element = captionElement.current
    if (!active || clean || !element || !captionReady) return
    let drag: (NonNullable<typeof captionDraft.current> & { id: number; x: number; y: number }) | undefined
    const start = (event: PointerEvent) => {
      const current = captionDraft.current
      if (!current || event.button !== 0 || !event.isPrimary) return
      event.preventDefault()
      event.stopPropagation()
      element.setPointerCapture(event.pointerId)
      drag = { ...current, id: event.pointerId, x: event.clientX, y: event.clientY }
    }
    const move = (event: PointerEvent) => {
      if (drag?.id !== event.pointerId) return
      const translate = `${event.clientX - drag.x}px ${event.clientY - drag.y}px`
      element.style.translate = translate
    }
    const finish = (event: PointerEvent) => {
      if (drag?.id !== event.pointerId) return
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y
      const { anchor, width, height, left, top } = drag
      drag = undefined
      if (event.type === 'pointerup' && (dx || dy)) {
        const position = [
          round(clamp(anchor[0] + dx / width, 0, 1)),
          round(clamp(anchor[1] + dy / height, 0, 1)),
        ] as const
        // Transfer the drag offset to the placed caption before clearing it.
        // The layout pass will apply the same saved coordinates.
        const host = element.parentElement
        if (host) writeCaptionPosition(host, { left: left + width * position[0], top: top + height * position[1] })
        captionDraft.current?.save(position)
      }
      element.style.removeProperty('translate')
    }
    const suppressClick = (event: MouseEvent) => {
      if (!event.detail) return
      event.preventDefault()
      event.stopPropagation()
    }
    element.dataset.calibrationTarget = 'caption'
    element.addEventListener('pointerdown', start, true)
    element.addEventListener('pointermove', move)
    element.addEventListener('pointerup', finish)
    element.addEventListener('lostpointercapture', finish)
    element.addEventListener('click', suppressClick, true)
    return () => {
      delete element.dataset.calibrationTarget
      element.style.removeProperty('translate')
      element.removeEventListener('pointerdown', start, true)
      element.removeEventListener('pointermove', move)
      element.removeEventListener('pointerup', finish)
      element.removeEventListener('lostpointercapture', finish)
      element.removeEventListener('click', suppressClick, true)
    }
  }, [active, captionElement, captionReady, clean])

  useLayoutEffect(() => {
    const element = captionElement.current
    if (!active || clean || !captionReady || !guides || !element) return
    element.dataset.captionOutline = ''
    return () => { delete element.dataset.captionOutline }
  }, [active, captionElement, captionReady, clean, guides])

  if (!active || clean || !frame || !overview) return null
  const { width, height } = overview
  return <>
    <svg className="inspector-calibration" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      {guides && <InspectorGuides frame={frame} width={width} height={height} />}
    </svg>
    <div className="inspector-calibration__status">
      <div className="inspector-calibration__tools" role="group" aria-label="Model drag tool">
        <button type="button" aria-pressed={!moveModel} onClick={() => setMoveModel(false)}>Rotate</button>
        <button type="button" aria-pressed={moveModel} onClick={() => setMoveModel(true)}>Move</button>
        <button type="button" onClick={() => onModelPositionCommit([0, 0])}>Center model</button>
      </div>
      <output>{status || 'C Exit · P Preview · D Guides · R Reset · E Copy · ⇧E Export'}</output>
    </div>
  </>
}
