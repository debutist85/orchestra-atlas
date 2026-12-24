import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type Ref } from 'react'
import ProductionMap, { type MapExploration, type ProductionMapHandle } from '../features/orchestra-map/production'
import { createMapActivitySource } from '../features/orchestra-map/activity-source'
import { listeningEngine } from '../features/listening'
import { PlaybackControls } from '../features/listening/PlaybackControls'
import { FullOrchestraLock } from '../features/listening/FullOrchestraLock'
import { connectListeningEngine } from './listening-policy'
import { connectProductionRoute } from './navigation-route'
import './production-transport.css'

function ProductionTransport({ footer }: { footer: Ref<HTMLElement> }) {
  const { status } = useSyncExternalStore(listeningEngine.subscribeLoad, listeningEngine.loadSnapshot)
  return <footer ref={footer} className="atlas-transport" aria-label="Recording playback">
    {status === 'loading' && <p className="atlas-transport-status" role="status">Loading recording</p>}
    <PlaybackControls engine={listeningEngine} onRetry={listeningEngine.retryLoad} />
    {status === 'ready' && <FullOrchestraLock />}
  </footer>
}

export function ProductionExperience({ exploration }: { exploration: MapExploration }) {
  const map = useRef<ProductionMapHandle>(null)
  const footer = useRef<HTMLElement>(null)
  const [playbackHeight, setPlaybackHeight] = useState<number>()
  const [activitySource] = useState(() => createMapActivitySource(listeningEngine.activity.read))

  useLayoutEffect(() => {
    const element = footer.current!
    const measure = () => setPlaybackHeight(element.getBoundingClientRect().height)
    const observer = new ResizeObserver(measure)
    observer.observe(element, { box: 'border-box' })
    measure()
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    // Defer setup past React's development-only effect replay. The actual
    // shell mount owns one policy connection and one engine lifetime.
    let disconnected = false
    let release: (() => void) | undefined
    queueMicrotask(() => {
      if (disconnected) return
      const stopPolicy = connectListeningEngine(listeningEngine)
      const stopActivity = listeningEngine.activity.subscribe(() => map.current?.refreshActivity())
      void listeningEngine.activity.load()
      release = () => {
        stopActivity()
        stopPolicy()
        listeningEngine.dispose()
      }
    })
    return () => {
      disconnected = true
      release?.()
    }
  }, [])

  const style = playbackHeight === undefined ? undefined : { '--atlas-playback-height': `${playbackHeight}px` } as CSSProperties
  return <div className="production-experience" style={style}>
    <ProductionMap ref={map} connectRoute={connectProductionRoute} exploration={exploration}
      activitySource={activitySource} playbackHeight={playbackHeight} />
    <ProductionTransport footer={footer} />
  </div>
}
