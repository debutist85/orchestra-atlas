import { useCallback, useEffect, useRef, useState } from 'react'
import { listeningEngine } from '../modules/audio-engine'
import { startupMark } from '../shared/utilities/startup-observation'
import { prepareExploreFeature } from './transitions/explore-feature'

const benchmarkPolicy = import.meta.env.MODE === 'startup-benchmark'
  ? import.meta.env.VITE_STARTUP_BENCHMARK_POLICY
  : undefined
const startupPolicy = {
  prepareShared: benchmarkPolicy !== 'essential',
  optionalWaitMs: benchmarkPolicy === 'essential' || benchmarkPolicy === 'zero'
    ? 0 : (import.meta.env.VITE_STARTUP_OPTIONAL_WAIT_MS ?? 700),
}
type Status = 'pending' | 'ready' | 'error'

export function useStartupPreparation(audioStatus: string) {
  const [map, setMap] = useState<Status>('pending')
  const [mapAttempt, setMapAttempt] = useState(0)
  const [optional, setOptional] = useState<Status>('pending')
  const [budgetExpired, setBudgetExpired] = useState(false)
  const [entered, setEntered] = useState(false)
  const [audioFailure, setAudioFailure] = useState(false)
  const gateOpen = useRef(false)
  const sharedOnEntry = useRef<Status>('pending')
  const mapStatus = useCallback((status: Status) => setMap(status), [])
  const beginAudio = useCallback((retry = false) => {
    setAudioFailure(false)
    return (retry ? listeningEngine.retryLoad() : listeningEngine.load()).catch(() => setAudioFailure(true))
  }, [])

  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => { if (!cancelled) void beginAudio() })
    return () => { cancelled = true }
  }, [beginAudio])

  const audioReady = audioStatus === 'ready' && !audioFailure
  useEffect(() => {
    if (!audioReady || !startupPolicy.prepareShared) return
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled) return
      void prepareExploreFeature().then(() => {
        if (!cancelled) setOptional('ready')
      }, () => {
        startupMark('startup:shared-error')
        if (!cancelled) setOptional('error')
      })
    })
    return () => { cancelled = true }
  }, [audioReady])

  const required = map === 'ready' && audioReady
  useEffect(() => {
    if (entered || !required || optional !== 'pending' || !startupPolicy.optionalWaitMs) return
    const timer = setTimeout(() => {
      startupMark('startup:optional-timeout')
      setBudgetExpired(true)
    }, startupPolicy.optionalWaitMs)
    return () => clearTimeout(timer)
  }, [entered, optional, required])

  useEffect(() => {
    if (entered || !required ||
      (startupPolicy.optionalWaitMs > 0 && optional === 'pending' && !budgetExpired)) return
    sharedOnEntry.current = optional
    gateOpen.current = true
    setEntered(true)
  }, [map, required, optional, budgetExpired, entered])

  useEffect(() => {
    if (!entered) return
    startupMark('startup:map-interactive', { shared: sharedOnEntry.current })
    if (location.pathname.endsWith('/explore')) dispatchEvent(new PopStateEvent('popstate'))
  }, [entered])

  const blocked = !entered
  const failed = map === 'error' || audioStatus === 'error' || audioFailure
  const retry = () => {
    if (map === 'error') {
      setMap('pending')
      setMapAttempt(value => value + 1)
    }
    if (audioStatus === 'error' || audioFailure) void beginAudio(true)
  }
  const completed = Number(map === 'ready') + Number(audioStatus === 'ready' && !audioFailure)
  return { blocked, failed, retry, mapAttempt, mapStatus, gateOpen, completed,
    status: failed ? 'Startup could not finish' : required ? 'Preparing instrument exploration' :
      map === 'ready' ? 'Preparing audio' : 'Preparing the orchestra' }
}
