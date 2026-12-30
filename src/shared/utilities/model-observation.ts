type ModelObservation = (milestone: string, details?: Record<string, string | number | boolean>) => void

type Observer = ((event: {
  requestId: string
  instrument: string
  url: string
  name: string
  timeMs: number
  details?: Parameters<ModelObservation>[1]
}) => void) & { minimal?: boolean
  lifecycle?: boolean }

declare global {
  interface Window {
    __atlasModelObserver?: Observer
  }
}

let current: ModelObservation | undefined
let sequence = 0
let minimal = false
let lifecycle = false

export function beginModelObservation(instrument: string, url?: string) {
  const sink = typeof window === 'undefined' ? undefined : window.__atlasModelObserver
  current = undefined
  if (!sink || !url) return
  minimal = sink.minimal === true
  lifecycle = !minimal && sink.lifecycle === true
  const requestId = `${performance.timeOrigin}:${++sequence}`
  const resolved = new URL(url, location.href).href
  const imports = new Set<string>()
  current = (name, details) => {
    // Suspense can retry an uncommitted lazy component while its module is loading.
    if (!lifecycle && name.includes('-module:')) {
      if (imports.has(name)) return
      imports.add(name)
    }
    try {
      sink({ requestId, instrument, url: resolved, name, timeMs: performance.now(), details })
    } catch {
      // A diagnostic consumer must never interrupt the production lifecycle.
    }
  }
  current('explore:accepted')
}

export function modelObservation(includeMinimal = false) {
  return minimal && !includeMinimal ? undefined : current
}

export function lifecycleObservation() {
  return lifecycle ? current : undefined
}

export function observeModelImport(phase: string) {
  const observe = modelObservation()
  if (!observe) return undefined
  const attempt = lifecycleObservation() ? ++importAttempt : undefined
  const details = attempt === undefined ? undefined : { attempt }
  observe(phase + ':start', details)
  return () => observe(phase + ':end', details)
}

let importAttempt = 0

export function finishModelObservation() {
  current?.('explore:exit')
  current = undefined
}
