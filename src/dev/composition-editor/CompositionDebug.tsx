import type { CompositionSettings, FocusDiagnostics, Rect, compositionRects } from '../../modules/orchestra-map/composition/composition'

const controls: { key: keyof CompositionSettings; label: string; min: number; max: number; step: number }[] = [
  { key: 'landscapeEnsemble', label: 'Landscape ensemble width', min: 0.06, max: 0.25, step: 0.01 },
  { key: 'ensembleMinWidth', label: 'Ensemble minimum width', min: 60, max: 180, step: 1 },
  { key: 'ensembleMaxWidth', label: 'Ensemble maximum width', min: 90, max: 350, step: 1 },
  { key: 'landscapePadding', label: 'Landscape focus padding', min: 0, max: 0.2, step: 0.01 },
  { key: 'ensembleHeight', label: 'Ensemble strip height', min: 0.08, max: 0.27, step: 0.01 },
  { key: 'portraitPadding', label: 'Portrait focus padding', min: 0, max: 0.2, step: 0.01 },
  { key: 'maxZoom', label: 'Maximum automatic zoom', min: 1, max: 10, step: 0.1 },
  { key: 'cameraDuration', label: 'Camera movement (s)', min: 0.2, max: 1.4, step: 0.02 },
  { key: 'inactiveOpacity', label: 'Inactive node opacity multiplier', min: 0, max: 1, step: 0.01 },
  { key: 'transitionDuration', label: 'Composition transition (s)', min: 0, max: 0.8, step: 0.02 },
]

export function CompositionGuides({ rects, playbackHeight, frame }: {
  rects: ReturnType<typeof compositionRects>; playbackHeight: number; frame: FocusDiagnostics | null
}) {
  const regions: [string, Rect, string][] = [
    ['Rendering', rects.stage, '#fff'], ['Ensemble', rects.ensemble, '#eab9ff'],
    ['Playback', { ...rects.stage, y: rects.stage.height - playbackHeight, height: playbackHeight }, '#e4bc65'],
    ['Focus', rects.focus, '#8fe8ff'], ['Padded focus', rects.padded, '#7befb2'],
  ]
  if (frame) {
    regions.push(['Selected bounds', frame.bounds, '#ffffad'])
    if (frame.label) regions.push(['Map label', frame.label, '#efa7a3'], ['Combined bounds', frame.combined, '#ffd3bc'])
  }
  return (
    <div className="atlas-guides" aria-hidden="true">
      {regions.map(([name, rect, color]) => <div key={name} data-guide={name} style={{
        left: rect.x, top: rect.y, width: rect.width, height: rect.height, color,
      }}><span>{name}</span></div>)}
      {frame && <output>Camera {frame.position.map(value => value.toFixed(2)).join(', ')} · {frame.zoom.toFixed(2)}×</output>}
    </div>
  )
}

export function CompositionTuner({ settings, guides, setGuides, onChange, onReset }: {
  settings: CompositionSettings; guides: boolean; setGuides: (value: boolean) => void
  onChange: (key: keyof CompositionSettings, value: number) => void; onReset: () => void
}) {
  return (
    <details className="atlas-tuner">
      <summary>Composition</summary>
      <label><input type="checkbox" checked={guides} onChange={event => setGuides(event.target.checked)} /> Guides</label>
      {controls.map(({ key, label, min, max, step }) => (
        <label key={key}>{label} <output>{settings[key]}</output>
          <input type="range" min={min} max={max} step={step} value={settings[key]}
            onChange={event => onChange(key, Number(event.target.value))} />
        </label>
      ))}
      <button type="button" onClick={onReset}>Reset composition</button>
    </details>
  )
}
