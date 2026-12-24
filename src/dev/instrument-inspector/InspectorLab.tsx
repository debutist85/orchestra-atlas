import { useLayoutEffect, useRef, useState } from 'react'

import { instrumentCatalog, type OrchestraInstrument } from '../../domain/orchestra'
import {
  InstrumentInspector, instrumentExperienceFor,
  type InspectorGeometry, type InspectorHandle, type InspectorStatus,
} from '../../modules/instrument-inspector'

const instruments = instrumentCatalog.filter(({ instrument }) => instrumentExperienceFor(instrument))
const errorText = (error: unknown) => error instanceof Error ? error.message : String(error)

export default function InspectorLab() {
  const [instrumentId, setInstrumentId] = useState<OrchestraInstrument>('violin')
  const [mounted, setMounted] = useState(true)
  const [status, setStatus] = useState<InspectorStatus>({ phase: 'loading' })
  const [geometry, setGeometry] = useState<InspectorGeometry>()
  const inspector = useRef<InspectorHandle>(null)
  const controls = useRef<HTMLDivElement>(null)
  const [headerHeight, setHeaderHeight] = useState(52)
  useLayoutEffect(() => {
    const element = controls.current
    if (!element) return
    const measure = () => setHeaderHeight(element.getBoundingClientRect().height)
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    measure()
    return () => observer.disconnect()
  }, [])

  return <main className="fixed inset-0 overflow-hidden bg-canvas text-ivory [--stage-background:var(--color-canvas)]"
    onKeyDown={event => {
      if (event.key === 'Escape' && !event.defaultPrevented && !event.repeat && inspector.current?.back()) event.preventDefault()
    }}>
    <div className="absolute inset-0">
      {mounted && <InstrumentInspector ref={inspector} instrumentId={instrumentId} layout={{ headerHeight, playbackHeight: 0 }} allowZoom onStatus={setStatus} />}
    </div>
    <div ref={controls} className="absolute inset-x-0 top-0 z-10 flex min-h-13 flex-wrap items-center gap-x-3 gap-y-1 bg-canvas px-3 py-1 text-xs">
      <label className="flex items-center gap-2">
        Instrument
        <select className="bg-canvas px-1" value={instrumentId} onChange={event => {
          setInstrumentId(event.target.value as OrchestraInstrument)
          setGeometry(undefined)
        }}>
          {instruments.map(({ instrument, name }) => <option key={instrument} value={instrument}>{name}</option>)}
        </select>
      </label>
      <button type="button" onClick={() => inspector.current?.back()} disabled={!mounted}>Back</button>
      <button type="button" onClick={() => { setMounted(!mounted); setGeometry(undefined) }}>{mounted ? 'Dispose' : 'Mount'}</button>
      {mounted && status.phase === 'error' && <button type="button" onClick={() => inspector.current?.retry()}>Retry model</button>}
      <button type="button" onClick={() => setGeometry(geometry ? undefined : inspector.current?.getGeometry())} disabled={!mounted}>
        {geometry ? 'Hide geometry' : 'Read geometry'}
      </button>
      <output aria-live="polite">{!mounted ? 'Disposed' : status.phase === 'error' ? errorText(status.error) : status.phase}</output>
    </div>
    {geometry && <pre className="pointer-events-none absolute bottom-0 right-0 z-10 m-2 max-h-[45%] max-w-[90%] overflow-hidden bg-canvas/90 p-2 text-[0.65rem]">
      {JSON.stringify(geometry, (_key, value: unknown) => typeof value === 'number' ? Math.round(value * 10) / 10 : value, 2)}
    </pre>}
  </main>
}
