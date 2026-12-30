(() => {
  const events = []
  const frames = []
  const longTasks = []
  const captureFrames = globalThis.__atlasStartupFrames === true
  const noModel = () => !performance.getEntriesByType('resource').some(e => /\.glb(?:$|\?)/.test(e.name)) &&
    !document.querySelector('.instrument-explore canvas') && !window.atlasModelBenchmark?.requestId
  let gateHadNoModel
  window.__atlasStartupObserver = event => {
    events.push(event)
    if (event.name === 'startup:map-interactive') gateHadNoModel = noModel()
  }
  if (captureFrames) {
    if (PerformanceObserver.supportedEntryTypes.includes('longtask')) {
      const tasks = new PerformanceObserver(list => longTasks.push(...list.getEntries().map(e => ({
        start: e.startTime, duration: e.duration,
      }))))
      tasks.observe({ type: 'longtask', buffered: true })
    }
    const frame = timestamp => {
      if (frames.length < 4000) frames.push(timestamp)
      if (!events.some(event => event.name === 'startup:map-interactive') && frames.length < 4000) {
        requestAnimationFrame(frame)
      }
    }
    requestAnimationFrame(frame)
  }
  window.atlasStartupBenchmark = {
    export() {
      const interactive = events.find(event => event.name === 'startup:map-interactive')?.timeMs
      const resources = performance.getEntriesByType('resource').map(e => e.toJSON())
      const navigation = performance.getEntriesByType('navigation')[0]?.toJSON()
      return { events: events.slice(), frames: frames.slice(), longTasks: longTasks.filter(e => e.start < interactive), interactive, resources, navigation,
        noModel: gateHadNoModel ?? noModel(),
      }
    },
  }
})()
