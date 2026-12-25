import { landscapeSizingControls, landscapeSizingDefaults, readLandscapeSizing, type LandscapeSizing } from '../../modules/orchestra-map/art-direction/landscape-sizing'
import { anchorPoint, compositionElements, type CompositionElement } from '../../modules/orchestra-map/art-direction/typography'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import finalized from '../../modules/orchestra-map/art-direction/definitions.json'
import { inheritedValues, numeric, readDefinitions, resolveComposition, sections, targetKey, type Definitions, type Orientation, type PreviewProfile, type Section } from '../../modules/orchestra-map/art-direction/model'
import { measureArtwork, migrateMask, type MaskGuide } from '../../modules/orchestra-map/art-direction/render'
import { orchestraSceneConfig } from '../../modules/orchestra-map/config'
import { familyIds, familyName, type NavigationState } from '../../modules/orchestra-map/navigation/navigation'
import { navigationPath } from '../../modules/orchestra-map/navigation/navigation-path'
import type { FocusDiagnostics, Rect } from '../../modules/orchestra-map/composition/composition'
import { cinematicViewport, landscapeFramingDefaults, readLandscapeFraming } from '../../modules/orchestra-map/composition/cinematic-viewport'
import { InspectorEditor } from './InspectorEditor'
import { exportComposition, instrumentTargets, loadWorkspace, navigationStorageKey as storageKey, presets, saveWorkspace } from './workspace'
import './composition-editor.css'

const draggableElements = compositionElements.filter(id => id !== 'actions' && id !== 'parent')

const initial = readDefinitions(finalized)
const targets: { name: string; state: NavigationState }[] = [
  { name: 'Orchestra', state: { level: 'orchestra' } },
  ...familyIds.map(familyId => ({ name: familyName(orchestraSceneConfig, familyId), state: { level: 'family' as const, familyId } })),
  ...instrumentTargets,
]
const titles: Record<Section, string> = { treatment: 'Illustration treatment', illustration: 'Illustration composition',
  gradient: 'Gradient mask', illustrationMask: 'Illustration suppression', typographyMask: 'Typography suppression',
  typography: 'Arrangement transform', title: 'Title', parent: 'Parent navigation', pin: 'Ensemble action', description: 'Description', actions: 'Instrument Actions', focus: 'Camera focus' }
const guideNames = ['Viewport', 'Safe area', 'Nodes', 'Focus', 'Illustration', 'Origin', 'Typography', 'Suppression', 'Ensemble', 'Playback', 'Gradient']
const guideColors = ['#ddd', '#a8d1d1', '#fff29f', '#91eebc', '#ffc8a7', '#ffaf77', '#f4a8c6', '#d2aaff', '#a8beff', '#e4bc65', '#edb9ff']

const defaultWorkspace = {
  path: '/', editingDefaults: false, orientation: 'landscape' as Orientation, profile: 'auto' as PreviewProfile,
  preset: '1', freeAspect: false, framing: landscapeFramingDefaults, sizing: landscapeSizingDefaults, showVirtual: false, dimensions: { width: 1440, height: 900 }, guides: true, shownGuides: guideNames, mode: 'off',
}

function load() {
  try {
    const saved = loadWorkspace(storageKey) as { draft: unknown; saved: unknown; workspace: typeof defaultWorkspace } | null
    if (saved) {
      const current = saved.workspace
      const validSize = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value >= 320 && value <= 4096
      const workspace = { ...defaultWorkspace }
      if (current) {
        if (targets.some(({ state }) => navigationPath(state) === current.path)) workspace.path = current.path
        workspace.editingDefaults = current.editingDefaults === true
        if (current.orientation === 'landscape' || current.orientation === 'portrait') workspace.orientation = current.orientation
        if (current.profile === 'landscape' || current.profile === 'portrait') workspace.profile = current.profile
        if (validSize(current.dimensions?.width) && validSize(current.dimensions?.height)) workspace.dimensions = current.dimensions
        if (current.preset === 'custom' || presets[Number(current.preset)]) workspace.preset = String(current.preset)
        workspace.freeAspect = current.freeAspect === true
        workspace.framing = readLandscapeFraming(current.framing)
        workspace.sizing = readLandscapeSizing(current.sizing)
        workspace.showVirtual = current.showVirtual === true
        workspace.guides = current.guides !== false
        if (Array.isArray(current.shownGuides)) workspace.shownGuides = guideNames.filter(name => current.shownGuides.includes(name))
        if (workspace.profile !== 'auto' && ['illustration', 'scale', 'rotate', 'typography', 'illustrationMask', 'typographyMask', ...draggableElements].includes(current.mode)) workspace.mode = current.mode
      }
      return { draft: readDefinitions(saved.draft), saved: readDefinitions(saved.saved), workspace }
    }
  } catch { /* An invalid draft should never block the editor. */ }
  return { draft: initial, saved: initial, workspace: defaultWorkspace }
}

export default function CompositionEditor() {
  const [mode, setMode] = useState(() => new URLSearchParams(location.search).get('composition-editor') === 'inspector' ? 'inspector' : 'navigation')
  const modeControl = <label>Composition mode <select value={mode} onChange={event => {
    const next = event.target.value
    const url = new URL(location.href)
    url.searchParams.set('composition-editor', next === 'inspector' ? 'inspector' : '')
    history.replaceState(history.state, '', url)
    setMode(next)
  }}>
    <option value="navigation">Navigation</option><option value="inspector">Inspector</option>
  </select></label>
  return mode === 'inspector' ? <InspectorEditor modeControl={modeControl} /> : <NavigationEditor modeControl={modeControl} />
}

function NavigationEditor({ modeControl }: { modeControl: React.ReactNode }) {
  const [loaded] = useState(load)
  const [history, setHistory] = useState({ past: [] as Definitions[], present: loaded.draft, future: [] as Definitions[] })
  const [saved, setSaved] = useState(loaded.saved)
  const [savedWorkspace, setSavedWorkspace] = useState(loaded.workspace)
  const [navigation, setNavigation] = useState<NavigationState>(() => targets.find(({ state }) => navigationPath(state) === loaded.workspace.path)!.state)
  const [editingDefaults, setEditingDefaults] = useState(loaded.workspace.editingDefaults)
  const [orientation, setOrientation] = useState<Orientation>(loaded.workspace.orientation)
  const [profile, setProfile] = useState<PreviewProfile>(loaded.workspace.profile)
  const [preset, setPreset] = useState(loaded.workspace.preset)
  const [dimensions, setDimensions] = useState(loaded.workspace.dimensions)
  const [workspaceSize, setWorkspaceSize] = useState({ width: 1, height: 1 })
  const [sizing, setSizing] = useState(loaded.workspace.sizing)
  const [showVirtual, setShowVirtual] = useState(loaded.workspace.showVirtual)
  const [framing, setFraming] = useState(loaded.workspace.framing)
  const [freeAspect, setFreeAspect] = useState(loaded.workspace.freeAspect)
  const [visible, setVisible] = useState(true)
  const [guides, setGuides] = useState(loaded.workspace.guides)
  const [shownGuides, setShownGuides] = useState(() => new Set(loaded.workspace.shownGuides))
  const [frame, setFrame] = useState<FocusDiagnostics | null>(null)
  const [connected, setConnected] = useState(false)
  const [copyFrom, setCopyFrom] = useState('')
  const [message, setMessage] = useState('')
  const [mode, setMode] = useState(loaded.workspace.mode)
  const iframe = useRef<HTMLIFrameElement>(null)
  const workspace = useRef<HTMLDivElement>(null)
  const drag = useRef<{ section: Section; x: number; y: number; base: Record<string, number>; previous: Definitions } | null>(null)
  const [measured, setMeasured] = useState<{ layout: Record<string, Rect>; artwork?: ReturnType<typeof measureArtwork>; masks?: { group: Rect; ellipses: MaskGuide[] }; image?: Rect; origin?: { x: number; y: number }; text?: Partial<Record<CompositionElement, Rect>> }>({ layout: {} })
  const draft = history.present
  const key = editingDefaults ? 'default' : targetKey(navigation)
  const settings = { path: navigationPath(navigation), editingDefaults, orientation, profile, preset, freeAspect, framing, sizing, showVirtual, dimensions,
    guides, shownGuides: guideNames.filter(name => shownGuides.has(name)), mode }
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved) || JSON.stringify(settings) !== JSON.stringify(savedWorkspace)
  function saveSettings() {
    try {
      saveWorkspace(storageKey, { draft, saved: draft, workspace: settings })
      setSaved(draft)
      setSavedWorkspace(settings)
      setMessage('Settings saved in this browser.')
    } catch { setMessage('Local storage is unavailable. Export the JSON to keep your composition.') }
  }
  const scale = Math.min(workspaceSize.width / dimensions.width, workspaceSize.height / dimensions.height)
  const canvas = cinematicViewport(dimensions.width, dimensions.height, freeAspect, framing)
  const resolved = resolveComposition(draft, targetKey(navigation), canvas.width, canvas.height, profile,
    !freeAspect && dimensions.width > dimensions.height)

  function send(data: object) { iframe.current?.contentWindow?.postMessage(data, location.origin) }
  function commit(value: Definitions) {
    const next = readDefinitions(value)
    setHistory(current => ({ past: [...current.past.slice(-99), current.present], present: next, future: [] }))
  }
  function edit(section: Section, changes: object) {
    const next = structuredClone(draft)
    const entry = next[key] ??= {}
    if (section === 'treatment') entry.treatment = { ...entry.treatment, ...changes }
    else {
      const current = entry[orientation] ??= {}
      current[section] = { ...current[section], ...changes }
      if (section === 'illustrationMask' || section === 'typographyMask') current[section]!.groupSpace = true
    }
    return next
  }

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWorkspaceSize({ width: entry.contentRect.width, height: entry.contentRect.height }))
    observer.observe(workspace.current!)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== iframe.current?.contentWindow || !event.data) return
      if (event.data.type === 'atlas-ready') setConnected(true)
      if (event.data.type === 'atlas-selection') setNavigation(event.data.navigation)
      if (event.data.type === 'atlas-frame') setFrame(event.data.frame)
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [])
  useEffect(() => { if (connected) send({ type: 'atlas-drafts', drafts: draft, profile, freeAspect, framing, sizing }) }, [connected, draft, profile, freeAspect, framing, sizing])
  useEffect(() => {
    try { saveWorkspace(storageKey, { draft, saved, workspace: savedWorkspace }) }
    catch { setMessage('Local draft storage is unavailable. Export the JSON to keep your work.') }
  }, [draft, saved, savedWorkspace])

  useEffect(() => {
    if (!connected || !visible || (!guides && mode === 'off')) return
    const doc = iframe.current?.contentDocument
    if (!doc?.body) return
    let raf = 0
    const measure = () => {
      const node = doc.querySelector<HTMLElement>('[data-editor-layout]')
      const image = doc.querySelector<HTMLElement>('.map-context:not(.map-context--outgoing) .map-identity-figure')
      const stageBox = doc.querySelector('.atlas-stage')!.getBoundingClientRect()
      const originOffset = { x: stageBox.x, y: stageBox.y }
      const box = image?.getBoundingClientRect()
      const origin = image && box ? (() => {
        const [x, y] = doc.defaultView!.getComputedStyle(image).transformOrigin.split(' ').map(parseFloat)
        const pose = new DOMMatrix(doc.defaultView!.getComputedStyle(image).transform)
        const points = [[0, 0], [image.offsetWidth, 0], [0, image.offsetHeight], [image.offsetWidth, image.offsetHeight]]
          .map(([px, py]) => new DOMPoint(px - x, py - y).matrixTransform(pose))
        const layer = image.closest('.map-identity-content')!
        const cameraScale = new DOMMatrix(doc.defaultView!.getComputedStyle(layer).transform).a
        return { x: box.x - stageBox.x + cameraScale * (pose.e - Math.min(...points.map(point => point.x))), y: box.y - stageBox.y + cameraScale * (pose.f - Math.min(...points.map(point => point.y))) }
      })() : undefined
      const text: Partial<Record<CompositionElement, Rect>> = {}
      for (const id of compositionElements) {
        const node = doc.querySelector<HTMLElement>(`.map-context:not(.map-context--outgoing) ${id === 'actions' ? '[data-map-actions]' : `[data-map-text="${id}"]`}`)
        if (!node || !node.getClientRects().length) continue
        const rect = node.getBoundingClientRect()
        text[id] = { x: rect.x - stageBox.x, y: rect.y - stageBox.y, width: rect.width, height: rect.height }
      }
      setMeasured({ text, masks: JSON.parse(doc.querySelector<HTMLElement>('[data-mask-geometry]')?.dataset.maskGeometry ?? 'null') ?? undefined, artwork: measureArtwork(image as HTMLImageElement | null, originOffset),
        layout: JSON.parse(node?.dataset.editorLayout ?? '{}'),
        image: box && { x: box.x - stageBox.x, y: box.y - stageBox.y, width: box.width, height: box.height }, origin,
      })
    }
    const queue = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(measure) }
    const observer = new MutationObserver(queue)
    const stage = doc.querySelector('.atlas-stage') ?? doc.body
    observer.observe(stage, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'data-editor-layout', 'data-mask-geometry'] })
    doc.addEventListener('load', queue, true)
    queue()
    return () => { cancelAnimationFrame(raf); observer.disconnect(); doc.removeEventListener('load', queue, true) }
  }, [connected, visible, guides, mode, dimensions, freeAspect, framing, sizing])

  const { layout, artwork, masks, image, origin, text } = measured
  const available = layout.available ?? { x: 0, y: 0, width: canvas.width, height: canvas.height }
  const ellipses = masks?.ellipses ?? []
  const regions: (Rect | undefined)[] = [{ x: -canvas.x, y: -canvas.y, ...dimensions }, layout.safe, frame?.bounds, layout.focus, image,
    origin && { x: origin.x - 4, y: origin.y - 4, width: 8, height: 8 }, frame?.label, undefined, layout.ensemble, layout.playback]
  const updateDrag = (event: PointerEvent<SVGSVGElement>) => {
    const start = drag.current
    if (!start) return
    const unit = (draggableElements.some(id => id === start.section) || mode === 'illustration') && frame
      ? Math.max(1, frame.bounds.width, frame.bounds.height) : undefined
    const x = (event.clientX - start.x) / scale / (unit ?? available.width)
    const y = (event.clientY - start.y) / scale / (unit ?? available.height)
    const box = event.currentTarget.getBoundingClientRect()
    const center = { x: box.x + (canvas.x + (origin?.x ?? available.x + available.width / 2)) * scale, y: box.y + (canvas.y + (origin?.y ?? available.y + available.height / 2)) * scale }
    const pointerAngle = (x: number, y: number) => Math.atan2(y - center.y, x - center.x) * 180 / Math.PI
    const rotation = start.base.rotation + pointerAngle(event.clientX, event.clientY) - pointerAngle(start.x, start.y)
    const mask = mode === 'illustrationMask' || mode === 'typographyMask'
    const reference = masks?.group ?? frame?.bounds
    const maskUnit = reference ? Math.max(reference.width, reference.height, 1) : 1
    const values = mode === 'illustration' ? { groupX: start.base.groupX + x, groupY: start.base.groupY + y }
      : mode === 'scale' ? { scale: start.base.scale * Math.exp((x - y) * 2) }
      : mode === 'rotate' ? { rotation: ((rotation + 540) % 360) - 180 }
      : mask ? { offsetX: start.base.offsetX + (event.clientX - start.x) / scale / maskUnit,
        offsetY: start.base.offsetY + (event.clientY - start.y) / scale / maskUnit }
      : { x: start.base.x + x, y: start.base.y + y }
    const next = readDefinitions(edit(start.section, values))
    setHistory(current => ({ ...current, present: next }))
  }

  return <div className="composition-workspace">
    <div ref={workspace} className="composition-viewport">
      <div className="composition-preview-frame" style={{ width: dimensions.width * scale, height: dimensions.height * scale }}>
        <iframe ref={iframe} title="Orchestra Atlas preview" src={`${import.meta.env.BASE_URL}${loaded.workspace.path.replace(/^\//, '')}?composition-preview`}
          style={{ ...dimensions, transform: `scale(${scale})` }} />
        {visible && (guides || showVirtual || mode !== 'off') && <svg className="composition-preview-guides"
          style={{ left: 0, top: 0, width: dimensions.width * scale, height: dimensions.height * scale }}
          viewBox={`${-canvas.x} ${-canvas.y} ${dimensions.width} ${dimensions.height}`} data-editing={mode !== 'off'}
          onPointerDown={event => {
            if (mode === 'off' || !key || profile === 'auto' || profile !== orientation) return
            const section = draggableElements.some(id => id === mode) ? mode as CompositionElement : mode === 'typography' ? 'typography' : mode === 'illustrationMask' || mode === 'typographyMask' ? mode : 'illustration'
            const authored = inheritedValues(draft, key, orientation, section)
            const values = Object.fromEntries((sections[section]).map(field => [field.key, authored[field.key] ?? field.initial]))
            drag.current = { section, x: event.clientX, y: event.clientY, previous: draft, base: {
              x: numeric(values, 'x'), y: numeric(values, 'y'), groupX: numeric(values, 'groupX'), groupY: numeric(values, 'groupY'), offsetX: numeric(values, 'offsetX'), offsetY: numeric(values, 'offsetY'), scale: numeric(values, 'scale'), rotation: numeric(values, 'rotation'),
            } }
            event.currentTarget.setPointerCapture(event.pointerId)
          }} onPointerMove={updateDrag}
          onLostPointerCapture={() => {
            const previous = drag.current?.previous
            drag.current = null
            if (previous) setHistory(current => ({ present: current.present, past: [...current.past.slice(-99), previous], future: [] }))
          }}>
          {showVirtual && <rect data-virtual-frame x={0} y={0} width={canvas.width} height={canvas.height}
            stroke="#efcf83" strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />}
          {mode !== 'off' && image && ['illustration', 'scale', 'rotate'].includes(mode) && <>
            <rect {...image} stroke="#ffc8a7" vectorEffect="non-scaling-stroke" />
            {mode === 'scale' && <circle cx={image.x + image.width} cy={image.y + image.height} r={5 / scale} fill="#ffc8a7" />}
            {mode === 'rotate' && <>
              <line x1={image.x + image.width / 2} x2={image.x + image.width / 2} y1={image.y} y2={image.y - 20 / scale} stroke="#ffc8a7" />
              <circle cx={image.x + image.width / 2} cy={image.y - 20 / scale} r={5 / scale} fill="#ffc8a7" />
            </>}
          </>}
          {guides && shownGuides.has('Typography') && compositionElements.map(id => {
            const rect = text?.[id]
            if (!rect) return null
            const item = id === 'actions' ? navigation.level === 'family'
              ? { target: 'title', elementPoint: 'top-left', targetPoint: 'top-right' }
              : { target: 'title', elementPoint: 'top-right', targetPoint: 'bottom-right' }
              : id === 'parent' ? { target: 'title', elementPoint: 'bottom-left', targetPoint: 'top-left' }
              : resolved?.sections[id]
            const reference = item?.target === 'group' ? frame?.bounds : item?.target === 'block' ? frame?.label : text?.[item?.target as CompositionElement]
            const a = anchorPoint(rect, String(item?.elementPoint ?? 'center'))
            const b = reference && anchorPoint(reference, String(item?.targetPoint ?? 'center'))
            return <g key={id} stroke="#f4a8c6">
              <rect {...rect} vectorEffect="non-scaling-stroke" />
              <circle cx={a.x} cy={a.y} r={3 / scale} vectorEffect="non-scaling-stroke" />
              {b && <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />}
              <title>{titles[id]}</title>
            </g>
          })}
          {guides && regions.map((rect, index) => rect && shownGuides.has(guideNames[index]) &&
            <rect key={guideNames[index]} {...rect} stroke={guideColors[index]} vectorEffect="non-scaling-stroke"><title>{guideNames[index]}</title></rect>)}
          {guides && shownGuides.has('Suppression') && ellipses.map((mask, i) => <g key={i}
            transform={`rotate(${mask.rotation} ${mask.x} ${mask.y})`} stroke={guideColors[7]}>
            <ellipse cx={mask.x} cy={mask.y} rx={mask.width / 2} ry={mask.height / 2} vectorEffect="non-scaling-stroke" />
            <ellipse cx={mask.x} cy={mask.y} rx={mask.width * (1 - mask.softness) / 2} ry={mask.height * (1 - mask.softness) / 2}
              strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
          </g>)}
          {guides && shownGuides.has('Gradient') && image && resolved?.sections.gradient.mode === 'custom' && (() => {
            const gradient = resolved.sections.gradient
            const angle = numeric(gradient, 'angle') * Math.PI / 180
            const dx = Math.sin(angle), dy = -Math.cos(angle)
            const length = Math.abs(image.width * dx) + Math.abs(image.height * dy)
            return ['start', 'end'].map(key => {
              const offset = (numeric(gradient, key) - .5) * length
              const x = image.x + image.width / 2 + dx * offset, y = image.y + image.height / 2 + dy * offset
              return <line key={key} x1={x - dy * length / 3} y1={y + dx * length / 3}
                x2={x + dy * length / 3} y2={y - dx * length / 3} stroke={guideColors[10]} vectorEffect="non-scaling-stroke" />
            })
          })()}
        </svg>}
      </div>
    </div>
    <button className="composition-editor-toggle" type="button" onClick={() => setVisible(value => !value)}>{visible ? 'Hide editor' : 'Show editor'}</button>
    {visible && <aside className="composition-editor" aria-label="Composition Editor">
      <h1>Composition Editor</h1>
      {modeControl}
      <output>{dirty ? 'Unsaved changes' : 'Saved'}</output>
      {message && <p role="status">{message}</p>}
      <label>Target <select value={editingDefaults ? 'default' : navigationPath(navigation)} onChange={event => {
        const value = event.target.value
        setEditingDefaults(value === 'default')
        if (value !== 'default') send({ type: 'atlas-navigate', path: value })
      }}><option value="default">Global defaults</option>{targets.map(({ name, state }) => <option key={navigationPath(state)} value={navigationPath(state)}>{name}</option>)}</select></label>
      <label>Edit profile <select value={orientation} onChange={event => {
        const next = event.target.value as Orientation
        setOrientation(next)
        setProfile(next)
      }}><option value="landscape">Landscape</option><option value="portrait">Portrait</option></select></label>
      <label>Preview profile <select value={profile} onChange={event => {
        const next = event.target.value as PreviewProfile
        setProfile(next)
        if (next !== 'auto') setOrientation(next)
        else setMode('off')
      }}><option value="auto">Automatic</option><option value="landscape">Landscape</option><option value="portrait">Portrait</option></select></label>
      <label>Viewport <select value={preset} onChange={event => {
        setPreset(event.target.value)
        const item = presets[Number(event.target.value)]
        if (item) setDimensions({ width: item[1], height: item[2] })
      }}>{presets.map(([name, w, h], i) => <option key={name} value={i}>{name} · {w} × {h}</option>)}<option value="custom">Custom</option></select></label>
      {preset === 'custom' && (['width', 'height'] as const).map(axis => <label key={axis}>{axis}
        <input type="number" min="320" max="4096" defaultValue={dimensions[axis]} onBlur={event => {
          const value = Math.max(320, Math.min(4096, Number(event.target.value) || dimensions[axis]))
          event.target.value = String(value)
          setDimensions(previous => ({ ...previous, [axis]: value }))
        }} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur() }} /></label>)}
      <label><input type="checkbox" checked={freeAspect} onChange={event => setFreeAspect(event.target.checked)} /> Free-aspect preview</label>
      <fieldset disabled={freeAspect}>
        <legend>Landscape framing</legend>
        <label><input type="checkbox" checked={framing.adaptive} onChange={event => {
          setFraming({ ...framing, adaptive: event.target.checked })
        }} /> Adaptive framing</label>
        <label>Preferred cinematic aspect ratio <input type="range" min="1" max="4" step=".01"
          value={framing.aspectRatio} onChange={event => setFraming({ ...framing, aspectRatio: event.target.valueAsNumber })} />
          <output>{framing.aspectRatio.toFixed(2)}:1</output>
        </label>
        <label>Maximum letterbox per side <input type="range" min="0" max="50" step=".5" disabled={!framing.adaptive}
          value={framing.maxLetterbox} onChange={event => setFraming({ ...framing, maxLetterbox: event.target.valueAsNumber })} />
          <output>{framing.maxLetterbox}%</output>
        </label>
      </fieldset>
      <label><input type="checkbox" checked={showVirtual} onChange={event => setShowVirtual(event.target.checked)} /> Virtual cinematic frame</label>
      <details>
        <summary>Landscape typography and actions</summary>
        {(Object.keys(landscapeSizingControls) as (keyof LandscapeSizing)[]).map(key => {
          const { label, min, max } = landscapeSizingControls[key]
          return <label key={key}>{label} <output>{sizing[key]}px</output>
            <input type="range" min={min} max={max} step=".2" value={sizing[key]} onChange={event =>
              setSizing(readLandscapeSizing({ ...sizing, [key]: event.target.valueAsNumber }))} />
          </label>
        })}
      </details>
      <dl>
        <dt>Simulated device viewport</dt><dd>{dimensions.width} × {dimensions.height} CSS px</dd>
        <dt>Rendering canvas</dt><dd>{dimensions.width} × {dimensions.height} CSS px</dd>
        <dt>Virtual cinematic frame</dt><dd>{Number(canvas.width.toFixed(2))} × {Number(canvas.height.toFixed(2))} CSS px</dd>
      </dl>
      {frame?.diagnostics && <details>
        <summary>Spatial diagnostics</summary>
        <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
          {JSON.stringify(frame.diagnostics, (_, value) => typeof value === 'number' ? Number(value.toFixed(5)) : value, 2)}
        </pre>
      </details>}
      <label><input type="checkbox" checked={guides} onChange={event => setGuides(event.target.checked)} /> Composition guides</label>
      {guides && <details><summary>Visible guides</summary>{guideNames.map(name => <label key={name}>
        <input type="checkbox" checked={shownGuides.has(name)} onChange={() => setShownGuides(previous => {
          const next = new Set(previous)
          if (next.has(name)) next.delete(name)
          else next.add(name)
          return next
        })} /> {name}</label>)}</details>}
      <label>Preview drag <select value={mode} disabled={!key || profile === 'auto'} onChange={event => setMode(event.target.value)}>
        <option value="off">Explore map</option><option value="illustration">Move illustration</option><option value="scale">Scale illustration</option>
        <option value="rotate">Rotate illustration</option><option value="typography">Move typography</option>
        {draggableElements.map(id => <option key={id} value={id}>Move {titles[id].toLowerCase()}</option>)}
        <option value="illustrationMask">Move illustration mask</option><option value="typographyMask">Move typography mask</option>
      </select></label>
      <div className="composition-editor-actions">
        <button disabled={!history.past.length} onClick={() => setHistory(current => ({ past: current.past.slice(0, -1), present: current.past.at(-1)!, future: [current.present, ...current.future] }))}>Undo</button>
        <button disabled={!history.future.length} onClick={() => setHistory(current => ({ past: [...current.past, current.present], present: current.future[0], future: current.future.slice(1) }))}>Redo</button>
        <button type="button" onClick={saveSettings}>Save Settings</button>
        <button onClick={() => exportComposition('definitions.json', draft)}>Export JSON</button>
      </div>
      <label>Import JSON <input type="file" accept=".json,application/json" onChange={async event => {
        const input = event.currentTarget, file = input.files?.[0]
        if (!file) return
        try { commit(readDefinitions(JSON.parse(await file.text()))); setMessage('Imported definitions.') }
        catch (error) { setMessage(error instanceof Error ? error.message : 'Import failed.') }
        input.value = ''
      }} /></label>
      {key && <>
        <div className="composition-editor-actions">
          <button onClick={() => { const next = structuredClone(draft); if (next[key]) delete next[key][orientation]; commit(next) }}>Reset profile</button>
          <button onClick={() => { const next = structuredClone(draft); const current = next[key] ??= {}; current[orientation] = structuredClone(current[orientation === 'portrait' ? 'landscape' : 'portrait'] ?? {}); commit(next) }}>Copy other profile here</button>
        </div>
        <label>Copy settings from <select value={copyFrom} onChange={event => setCopyFrom(event.target.value)}>
          <option value="">Choose a group</option>{targets.filter(({ state }) => targetKey(state) && targetKey(state) !== key)
            .map(({ state, name }) => <option key={targetKey(state)} value={targetKey(state)}>{name}</option>)}
        </select></label>
        <button disabled={!copyFrom || copyFrom === key} onClick={() => commit({ ...draft, [key]: structuredClone(draft[copyFrom] ?? {}) })}>Copy definition</button>
        {(() => {
          const renderSection = (section: Section) => {
          const values = inheritedValues(draft, key, orientation, section)
          return <details key={section}><summary>{titles[section]}</summary>
            {sections[section].map(field => {
              const value = values[field.key] ?? field.initial
              const change = (value: string | number | boolean) => commit(edit(section, { [field.key]: value }))
              return <label key={field.key}>
                {typeof value === 'boolean' ? <><input type="checkbox" checked={value} onChange={event => change(event.target.checked)} /> {field.label}</>
                  : <>{field.label} {typeof value === 'number' && <output>{Number(value.toFixed(2))}{field.optional && values[field.key] === undefined ? ' (baseline)' : ''}</output>}
                    {field.choices ? <select value={String(value)} onChange={event => change(event.target.value)}>
                      {field.choices.map(choice => <option key={choice}>{choice}</option>)}</select>
                    : typeof value === 'number' ? <input type="range" min={field.min} max={field.max} step={field.step}
                      value={value} onChange={event => change(Number(event.target.value))} />
                    : <input type="color" value={value} onChange={event => change(event.target.value)} />}</>}
              </label>
            })}
            <button onClick={() => {
              const next = structuredClone(draft), current = next[key]
              if (section === 'treatment' && current) delete current.treatment
              else if (current?.[orientation]) delete current[orientation][section]
              commit(next)
            }}>Reset section</button>
            {(section === 'illustrationMask' || section === 'typographyMask') && Object.keys(values).length > 0 && !values.groupSpace &&
              <button type="button" disabled={!frame || profile !== orientation} onClick={() => {
                if (!frame) return
                commit(edit(section, { ...migrateMask({ ...values, anchor: values.anchor ?? (section === 'illustrationMask' ? 'illustration' : 'viewport') }, frame.bounds, available, artwork), x: undefined, y: undefined }))
              }}>Convert at this viewport</button>}
          </details>
          }
          return <>
            {(Object.keys(sections) as Section[]).filter(section => section !== 'typography' && section !== 'pin' && !compositionElements.includes(section as CompositionElement)).map(renderSection)}
            <details><summary>Typography</summary>{(['typography', ...compositionElements] as const).map(renderSection)}</details>
          </>
        })()}
      </>}
    </aside>}
  </div>
}
