import { loadInspectorWorkspace } from './inspector-workspace'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { CaptionCalibrationFrame } from '../../app/layout/useCaptionPlacement'
import { instrumentExperienceFor } from '../../modules/instrument-inspector'
import {
  centeredModelPosition, defaultInspectorComposition, readInspectorComposition, readInspectorCompositions,
  type InspectorComposition, type InspectorCompositions, type InspectorProfile,
} from '../../modules/instrument-inspector/composition/definitions'
import { InspectorGuideLegend, InspectorGuides } from './InspectorGuides'
import { exportComposition, inspectorPreviewPath, inspectorStorageKey, instrumentTargets, presets, saveWorkspace } from './workspace'

const framedInspectorTargets = instrumentTargets.filter(({ state }) => instrumentExperienceFor(state.instrumentId)?.modelUrl)

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
const round = (n: number) => Math.round(n * 1000) / 1000

export function InspectorEditor({ modeControl }: { modeControl: React.ReactNode }) {
  const [initial] = useState(loadInspectorWorkspace)
  const [draft, setDraft] = useState(initial.draft)
  const [saved, setSaved] = useState(initial.saved)
  const [index, setIndex] = useState(0)
  const [profile, setProfile] = useState<InspectorProfile>('landscape')
  const [preset, setPreset] = useState('1')
  const [dimensions, setDimensions] = useState({ width: 1440, height: 900 })
  const [space, setSpace] = useState({ width: 1, height: 1 })
  const [visible, setVisible] = useState(true)
  const [showGuides, setShowGuides] = useState(true)
  const [dragMode, setDragMode] = useState('pose')
  const [reset, setReset] = useState(0)
  const [frame, setFrame] = useState<CaptionCalibrationFrame>()
  const [connected, setConnected] = useState(false)
  const [message, setMessage] = useState('')
  const iframe = useRef<HTMLIFrameElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; base: InspectorComposition; anchor: readonly [number, number]; width: number; height: number } | null>(null)
  const target = framedInspectorTargets[index]
  const id = target.state.instrumentId
  const composition = draft[id]?.[profile] ?? defaultInspectorComposition
  const modelPosition = composition.model.position ?? centeredModelPosition
  const width = dimensions.width, height = dimensions.height
  const scale = Math.min(space.width / width, space.height / height)
  const overview = frame?.geometry.overview
  const fit = overview && {
    x: overview.bounds.left + overview.bounds.width / 2,
    y: overview.bounds.top + overview.bounds.height / 2,
    limitingAxis: overview.bounds.width / overview.frame.width >= overview.bounds.height / overview.frame.height ? 'Width' : 'Height',
  }
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved)
  const captionPosition = composition.caption?.position ?? (frame && overview ? [
    clamp((frame.caption.left - frame.captionFrame.left) / frame.captionFrame.width, 0, 1),
    clamp((frame.caption.top - frame.captionFrame.top) / frame.captionFrame.height, 0, 1),
  ] as const : [0.5, 0.5] as const)
  function edit(value: InspectorComposition | undefined) {
    setDraft(current => {
      const entry = { ...current[id] }
      if (value) entry[profile] = value
      else delete entry[profile]
      const next = { ...current, [id]: entry }
      if (!entry.landscape && !entry.portrait) delete next[id]
      return next
    })
  }
  function persist(next: InspectorCompositions) {
    try { saveWorkspace(inspectorStorageKey, { draft, saved: next }); return true }
    catch { setMessage('Local draft storage is unavailable. Export JSON to keep your work.'); return false }
  }
  useEffect(() => {
    try { saveWorkspace(inspectorStorageKey, { draft, saved }) }
    catch {
      const timer = setTimeout(() => setMessage('Local draft storage is unavailable. Export JSON to keep your work.'))
      return () => clearTimeout(timer)
    }
  }, [draft, saved])
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSpace({ width: entry.contentRect.width, height: entry.contentRect.height }))
    observer.observe(viewport.current!)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== iframe.current?.contentWindow || !event.data) return
      if (event.data.type === 'atlas-inspector-toggle-guides') setShowGuides(value => !value)
      if (event.data.type === 'atlas-inspector-ready') setConnected(true)
      if (event.data.type === 'atlas-inspector-frame') setFrame(event.data.frame)
    }
    const keydown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'd' || event.repeat || event.metaKey || event.ctrlKey
        || (event.target instanceof HTMLElement && event.target.closest('input, select, textarea, [contenteditable]'))) return
      setShowGuides(value => !value)
    }
    window.addEventListener('message', receive)
    window.addEventListener('keydown', keydown)
    return () => {
      window.removeEventListener('message', receive)
      window.removeEventListener('keydown', keydown)
    }
  }, [])
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== iframe.current?.contentWindow ||
        event.data?.profile !== profile || (dragMode !== 'pose' && dragMode !== 'move') || !visible) return
      const { type, model, position } = event.data
      if (type !== 'atlas-inspector-orbit-commit' && type !== 'atlas-inspector-position-commit') return
      setDraft(current => {
        const base = current[id]?.[profile] ?? defaultInspectorComposition
        const patch = type === 'atlas-inspector-position-commit' ? { position } : { rotation: model.rotation, scale: model.scale }
        const composition = readInspectorComposition({ ...base, model: { ...base.model, ...patch } })
        return { ...current, [id]: { ...current[id], [profile]: composition } }
      })
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [dragMode, id, profile, visible])
  useEffect(() => {
    if (!connected) return
    iframe.current?.contentWindow?.postMessage({
      type: 'atlas-inspector-draft', composition, profile, reset, showGuides: visible && showGuides, captureOrbit: visible && (dragMode === 'pose' || dragMode === 'move'),
      capturePosition: visible && (dragMode === 'pose' || dragMode === 'move'), moveModel: dragMode === 'move',
    }, location.origin)
  }, [composition, connected, dragMode, profile, reset, showGuides, visible])

  function startDrag(event: PointerEvent<SVGElement>) {
    if (!frame || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, y: event.clientY, base: composition, anchor: captionPosition,
      width: frame.captionFrame.width, height: frame.captionFrame.height }
  }
  function finishDrag(event: PointerEvent<SVGElement>) {
    const start = drag.current
    if (!start) return
    drag.current = null
    const dx = (event.clientX - start.x) / scale, dy = (event.clientY - start.y) / scale
    if (!dx && !dy) return
    edit({ ...start.base, caption: { position: [round(clamp(start.anchor[0] + dx / start.width, 0, 1)),
      round(clamp(start.anchor[1] + dy / start.height, 0, 1))] } })
  }
  function dimension(value: string) {
    setPreset(value)
    const item = presets[Number(value)]
    if (item) {
      setDimensions({ width: item[1], height: item[2] })
      setProfile(item[1] < item[2] ? 'portrait' : 'landscape')
    }
  }

  return <div className="composition-workspace composition-workspace--inspector" data-panel-visible={visible}>
    <div ref={viewport} className="composition-viewport">
      <div className="composition-preview-frame" style={{ width: width * scale, height: height * scale }}>
        <iframe key={id} ref={iframe} title="Orchestra Atlas Inspector preview"
          src={import.meta.env.BASE_URL + inspectorPreviewPath(target)} style={{ width, height, transform: `scale(${scale})` }} />
        {visible && frame && <svg className="composition-preview-guides" style={{ inset: 0, width: width * scale, height: height * scale }}
          viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
          {showGuides && <InspectorGuides frame={frame} width={width} height={height} />}
          {dragMode === 'caption' && <rect className="composition-inspector-drag" x={frame.caption.left}
            y={frame.caption.top} width={frame.caption.width} height={frame.caption.height}
            onPointerDown={startDrag} onPointerUp={finishDrag} onLostPointerCapture={() => { drag.current = null }} />}
        </svg>}
      </div>
    </div>
    <button className="composition-editor-toggle" type="button" onClick={() => setVisible(value => !value)}>{visible ? 'Hide editor' : 'Show editor'}</button>
    {visible && <aside className="composition-editor" aria-label="Composition Editor">
      <h1>Composition Editor</h1>
      {modeControl}
      <output>{dirty ? 'Draft saved locally' : 'Saved'}</output>
      {message && <p role="status">{message}</p>}
      <label>Instrument <select value={index} onChange={event => {
        setConnected(false); setFrame(undefined); setIndex(Number(event.target.value))
      }}>{framedInspectorTargets.map((item, i) => <option value={i} key={item.state.instrumentId}>{item.name}</option>)}</select></label>
      <label>Edit profile <select value={profile} onChange={event => {
        const next = event.target.value as InspectorProfile
        if ((width < height ? 'portrait' : 'landscape') !== next) dimension(next === 'portrait' ? '6' : '1')
        setProfile(next)
      }}><option value="landscape">Landscape</option><option value="portrait">Portrait</option></select></label>
      <label>Viewport <select value={preset} onChange={event => dimension(event.target.value)}>
        {presets.map(([name, w, h], i) => <option key={name} value={i}>{name} · {w} × {h}</option>)}<option value="custom">Custom</option>
      </select></label>
      {preset === 'custom' && (['width', 'height'] as const).map(axis => <label key={axis}>{axis}
        <input type="number" min="240" max="4096" defaultValue={dimensions[axis]} onBlur={event => {
          const value = clamp(Number(event.target.value) || dimensions[axis], 240, 4096)
          event.target.value = String(value)
          const next = { ...dimensions, [axis]: value }
          setDimensions(next)
          setProfile(next.width < next.height ? 'portrait' : 'landscape')
        }} /></label>)}
      <label>Preview drag <select value={dragMode} onChange={event => setDragMode(event.target.value)}>
        <option value="pose">Rotate model</option><option value="move">Move model</option><option value="caption">Move caption</option><option value="explore">Explore model</option>
      </select></label>
      {dragMode === 'pose' && <p>Drag to rotate. Shift-drag to move the model.</p>}
      {dragMode === 'caption' && <p>Drag the caption to set its Inspector position.</p>}
      <button type="button" onClick={() => setReset(value => value + 1)}>Return to authored overview</button>
      {(['X', 'Y', 'Z'] as const).map((axis, i) => <label key={axis}>Rotation {axis} (°)
        <input type="number" min="-360" max="360" step="1" value={composition.model.rotation[i]} onChange={event => {
          const rotation = [...composition.model.rotation] as [number, number, number]
          rotation[i] = clamp(Number(event.target.value), -360, 360)
          edit({ ...composition, model: { ...composition.model, rotation } })
        }} /></label>)}
      <label>Framing scale <input type="number" min="0.1" max="1" step="0.01" value={composition.model.scale} onChange={event => {
        edit({ ...composition, model: { ...composition.model, scale: clamp(Number(event.target.value), 0.1, 1) } })
      }} /></label>
      {(['X', 'Y'] as const).map((axis, i) => <label key={axis}>Model {axis} offset
        <input type="number" min="-1" max="1" step="0.001" value={modelPosition[i]} onChange={event => {
          const position = [...modelPosition] as [number, number]
          position[i] = clamp(Number(event.target.value), -1, 1)
          edit({ ...composition, model: { ...composition.model, position } })
        }} /></label>)}
      <button type="button" onClick={() => edit({ ...composition, model: { ...composition.model, position: centeredModelPosition } })}>Center model</button>
      {(['X', 'Y'] as const).map((axis, i) => <label key={axis}>Caption position {axis}
        <input type="number" min="0" max="1" step="0.01" value={round(captionPosition[i])} onChange={event => {
          const position = [...captionPosition] as [number, number]
          position[i] = clamp(Number(event.target.value), 0, 1)
          edit({ ...composition, caption: { position } })
        }} /></label>)}
      <div className="composition-editor-actions">
        <button type="button" onClick={() => edit(saved[id]?.[profile])}>Reset to saved</button>
        <button type="button" onClick={() => edit(undefined)}>Reset to default</button>
        <button type="button" onClick={() => { if (persist(draft)) { setSaved(draft); setMessage('Settings saved in this browser.') } }}>Save Settings</button>
        <button type="button" onClick={() => exportComposition('inspector-compositions.json', draft)}>Export JSON</button>
      </div>
      <label>Import JSON <input type="file" accept=".json,application/json" onChange={async event => {
        const input = event.currentTarget, file = input.files?.[0]
        if (!file) return
        try { setDraft(readInspectorCompositions(JSON.parse(await file.text()))); setMessage('Imported Inspector definitions.') }
        catch { setMessage('Could not read Inspector definitions.') }
        input.value = ''
      }} /></label>
      <label><input type="checkbox" checked={showGuides} onChange={event => setShowGuides(event.target.checked)} /> Guides (D)</label>
      {showGuides && overview && fit && <details open><summary>Inspector diagnostics</summary>
        <dl>
          <dt>Viewport · frame</dt><dd>{width} × {height} · {overview.frame.width} × {overview.frame.height} px</dd>
          <dt>Projected model · occupancy</dt><dd>{round(overview.bounds.width)} × {round(overview.bounds.height)} px · {Math.round(100 * overview.bounds.width / overview.frame.width)}% × {Math.round(100 * overview.bounds.height / overview.frame.height)}%</dd>
          <dt>Playback · vertical inset per edge</dt><dd>{round(overview.playback)} · {round(overview.frame.top)} px</dd>
          <dt>Horizontal inset per edge</dt><dd>{round(overview.frame.left)} px</dd>
          <dt>Opening model center</dt><dd>{round(fit.x)}, {round(fit.y)} px</dd>
          <dt>Preferred offset</dt><dd>{round(overview.placement.preferred.x)}, {round(overview.placement.preferred.y)} px</dd>
          <dt>Resolved offset</dt><dd>{round(overview.placement.resolved.x)}, {round(overview.placement.resolved.y)} px</dd>
          <dt>Position correction</dt><dd>{round(overview.placement.resolved.x - overview.placement.preferred.x)},
            {' '}{round(overview.placement.resolved.y - overview.placement.preferred.y)} px</dd>
          <dt>Travel from center</dt><dd>±{round(overview.placement.freedom.x)}, ±{round(overview.placement.freedom.y)} px</dd>
          <dt>Authored scale · maximum · limiting axis</dt><dd>{overview.composition.model.scale} · 1 · {fit.limitingAxis}</dd>
          <dt>Initial fit</dt><dd>{overview.bounds.left >= overview.frame.left - .01 &&
            overview.bounds.top >= overview.frame.top - .01 &&
            overview.bounds.left + overview.bounds.width <= overview.frame.left + overview.frame.width + .01 &&
            overview.bounds.top + overview.bounds.height <= overview.frame.top + overview.frame.height + .01 ? 'Inside frame' : 'Exceeds frame'}</dd>
          <dt>Camera distance</dt><dd>{round(overview.distance)}</dd>
          <dt>Vertex preparation · fit</dt><dd>{round(overview.preparationMs ?? 0)} · {round(overview.fitMs ?? 0)} ms</dd>
        </dl>
        <InspectorGuideLegend />
      </details>}
    </aside>}
  </div>
}
