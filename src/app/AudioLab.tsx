import { useEffect, useState, useSyncExternalStore } from 'react'
import { familyIds, familyNames, instrumentCatalog, instrumentMetadata, type OrchestraInstrument, type NavigationState } from '../domain/orchestra'
import { createListeningEngine, type ActivitySample } from '../features/listening'
import { audioSelection } from '../features/listening/audio-selection'
import { currentExcerpt } from '../features/listening/excerpt'

function AudioSession({ onRecreate }: { onRecreate: () => void }) {
  const [engine] = useState(createListeningEngine)
  const [focus, setFocus] = useState('orchestra')
  const [inspection, setInspection] = useState<string>()
  const transport = useSyncExternalStore(engine.subscribeTransport, engine.transportSnapshot)
  const load = useSyncExternalStore(engine.subscribeLoad, engine.loadSnapshot)
  const profileStatus = useSyncExternalStore(engine.activity.subscribe, () => engine.activity.read().profileStatus)

  useEffect(() => () => engine.dispose(), [engine])

  const prepare = () => {
    void engine.load()
    void engine.activity.load()
  }
  const select = (value: string) => {
    setFocus(value)
    const familyId = familyIds.find(id => id === value)
    const instrument = instrumentMetadata(value as OrchestraInstrument)
    const selection: NavigationState = familyId ? { level: 'family', familyId }
      : instrument ? { level: 'instrument', familyId: instrument.familyId, instrumentId: instrument.instrument }
        : { level: 'orchestra' }
    engine.applySelection(audioSelection(selection))
  }
  const inspect = () => {
    const sample: ActivitySample = { active: false, intensity: 0, onset: null }
    engine.activity.sample(focus, sample)
    const { profile: _profile, ...activity } = engine.activity.read()
    setInspection(JSON.stringify({ activity, sample, scheduler: engine.diagnostics() }, null, 2))
  }

  return <main className="mx-auto max-w-3xl space-y-5 p-6 font-ui text-ivory">
    <h1 className="text-xl">Audio Engine</h1>
    <p>{currentExcerpt.title}</p>
    <div className="flex flex-wrap gap-3">
      <button type="button" onClick={prepare}>Load excerpt</button>
      <button type="button" onClick={() => engine.play()} disabled={load.status !== 'ready' || transport.status === 'playing'}>Play</button>
      <button type="button" onClick={() => engine.pause()} disabled={transport.status !== 'playing'}>Pause</button>
      <button type="button" onClick={onRecreate}>Recreate session</button>
    </div>
    <label className="block">Listening focus{' '}
      <select value={focus} onChange={event => select(event.target.value)} className="bg-black">
        <option value="orchestra">Full orchestra</option>
        <optgroup label="Families">
          {familyIds.map(id => <option key={id} value={id}>{familyNames[id]}</option>)}
        </optgroup>
        <optgroup label="Instruments">
          {instrumentCatalog.map(({ instrument, name }) => <option key={instrument} value={instrument}>{name}</option>)}
        </optgroup>
      </select>
    </label>
    <label className="block">Seek{' '}
      <input type="range" min={0} max={transport.duration} step={0.01} value={transport.position}
        onChange={event => engine.seek(Number(event.target.value))} />
    </label>
    <output className="block">{load.status} · {transport.status} · {transport.position.toFixed(2)} s · activity {profileStatus}</output>
    {load.status === 'error' && <p role="status">{engine.diagnostics().lastFailure ?? 'Excerpt unavailable'}</p>}
    <button type="button" onClick={inspect}>Inspect activity and scheduler</button>
    {inspection && <pre className="overflow-auto text-xs">{inspection}</pre>}
  </main>
}

export default function AudioLab() {
  const [generation, setGeneration] = useState(0)
  return <AudioSession key={generation} onRecreate={() => setGeneration(value => value + 1)} />
}
