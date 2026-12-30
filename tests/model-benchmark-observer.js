(() => {
  const events = []
  let activeRequestId
  let terminal
  const importCounts = new Map()
  const compact = globalThis.__atlasModelBenchmarkCompactImports === true
  const lifecycle = globalThis.__atlasModelBenchmarkLifecycle === true
  const trace = globalThis.__atlasModelBenchmarkTrace === true
  const minimal = globalThis.__atlasModelBenchmarkMinimal === true
  performance.setResourceTimingBufferSize(3000)
  window.__atlasModelObserver = event => {
    if (event.name === 'explore:accepted') {
      activeRequestId = event.requestId
      terminal = undefined
    }
    if (trace) performance.mark('atlas:' + event.name, { startTime: event.timeMs })
    if (event.requestId === activeRequestId &&
        (event.name === 'reveal:settled' || event.name === 'public:error' || event.name === 'explore:exit')) {
      terminal = event.name
      window.atlasModelResponsiveness?.stop(event.timeMs)
    }
    if (compact && event.name.includes('-module:')) {
      const counts = importCounts.get(event.requestId) ?? new Map()
      importCounts.set(event.requestId, counts)
      const count = counts.get(event.name) ?? 0
      counts.set(event.name, count + 1)
      if (count) return
    }
    if (!minimal || ['explore:accepted', 'public:ready', 'public:error', 'reveal:settled'].includes(event.name)) {
      events.push(event)
    }
  }
  window.__atlasModelObserver.minimal = minimal
  window.__atlasModelObserver.lifecycle = lifecycle
  window.atlasModelBenchmark = {
    get requestId() { return activeRequestId },
    get terminal() { return terminal },
    exportTrial(requestId = activeRequestId, metadata = {}) {
      const timeline = events.filter(event => event.requestId === requestId)
      const accepted = timeline.find(event => event.name === 'explore:accepted')
      const ready = timeline.find(event => event.name === 'public:ready')
      const names = new Set(timeline.map(event => event.name))
      const intervals = {}
      for (const phase of ['explore-module', 'inspector-module', 'model-module', 'stage', 'renderer',
        'studio', 'parse', 'clone', 'attach', 'configure', 'overview', 'fit', 'textures', 'shader', 'reveal']) {
        const durations = []
        let start
        for (const event of timeline) {
          if (event.name === phase + ':start') start = event.timeMs
          if (event.name === phase + (phase === 'reveal' ? ':settled' : ':end') && start !== undefined) {
            durations.push(event.timeMs - start)
            start = undefined
          }
        }
        if (durations.length) intervals[phase] = durations
      }
      const resource = eventName => timeline.find(event => event.name === eventName)?.timeMs
      const submit = resource('render:start'), submitted = resource('render:return')
      if (submit !== undefined && submitted !== undefined) intervals.firstRenderSubmission = [submitted - submit]
      const fetchStart = resource('fetch:start'), response = resource('fetch:response'), body = resource('fetch:body')
      if (fetchStart !== undefined && response !== undefined) intervals.fetchToResponse = [response - fetchStart]
      if (response !== undefined && body !== undefined) intervals.responseToArrayBuffer = [body - response]
      return {
        schemaVersion: 1,
        ...metadata,
        requestId,
        instrument: accepted?.instrument,
        modelUrl: accepted?.url,
        applicationOrigin: location.origin,
        mediaOrigin: accepted ? new URL(accepted.url).origin : undefined,
        timeOriginMs: performance.timeOrigin,
        viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
        motion: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduce' : 'no-preference',
        userAgent: navigator.userAgent,
        timeline,
        ...(lifecycle && {
          importCounts: Object.fromEntries(importCounts.get(requestId) ?? []),
          importMilestones: Object.fromEntries(['explore-module', 'inspector-module', 'model-module']
            .map(phase => [phase, names.has(phase + ':end') ? 'observed' : 'not-applicable'])),
          environmentResources: performance.getEntriesByType('resource')
            .filter(entry => /\/studio\/r186-128-[a-f0-9]+\/studio\.rgba16f\.gzip\.bin$/.test(new URL(entry.name).pathname) ||
              new URL(entry.name).pathname.startsWith('/__studio-experiment/'))
            .map(entry => entry.toJSON()),
          bundleResources: performance.getEntriesByType('resource')
            .filter(entry => new URL(entry.name).origin === location.origin && /\.(?:m?js|css)$/.test(new URL(entry.name).pathname))
            .map(({ name, startTime, responseEnd, transferSize, encodedBodySize, decodedBodySize }) =>
              ({ name, startTime, responseEnd, transferSize, encodedBodySize, decodedBodySize })),
        }),
        intervals,
        totalMs: accepted && ready ? ready.timeMs - accepted.timeMs : null,
        outcome: ready ? 'ready' : names.has('public:error') ? 'error' : names.has('explore:exit') ? 'cancelled' : 'incomplete',
        priorAttempts: events.filter(event => event.name === 'explore:accepted' && event.timeMs < (accepted?.timeMs ?? Infinity)),
        serviceWorkerControlled: Boolean(navigator.serviceWorker?.controller),
        resourceTiming: performance.getEntriesByName(accepted?.url ?? '', 'resource').map(entry => entry.toJSON()),
        startupScriptResources: performance.getEntriesByType('resource')
          .filter(entry => entry.startTime < (accepted?.timeMs ?? 0) && (entry.initiatorType === 'script' || /\.m?js(?:$|\?)/.test(entry.name)))
          .map(({ name, startTime, responseEnd }) => ({ name, startTime, responseEnd })),
        unavailable: {
          gpuExecution: 'No GPU completion or compiler timing in the primary path',
          displayPresentation: 'Exact compositor/display time unavailable',
          ...(accepted && !performance.getEntriesByName(accepted.url, 'resource')
            .some(entry => entry.responseStart > 0) && {
            networkBreakdown: 'No exposed responseStart for this URL in the Resource Timing buffer',
          }),
          ...metadata.unavailable,
        },
      }
    },
  }
})()
