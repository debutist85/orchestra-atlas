window.runMeshoptSafariEntry = async (label = 'Flute') => {
  const wait = async check => {
    const end = performance.now() + 20000
    while (performance.now() < end) {
      const value = check()
      if (value) return value
      await new Promise(resolve => setTimeout(resolve, 25))
    }
    throw Error('Timed out waiting for Flute')
  }
  await wait(() => window.atlasStartupBenchmark?.export().events.some(e => e.name === 'startup:environment-ready'))
  const inspect = await wait(() => {
    const button = document.querySelector('button[aria-label=' + JSON.stringify('Explore ' + label) + ']')
    return button && !button.closest('[inert]') && button
  })
  const before = window.atlasModelBenchmark.requestId
  const frames = []
  const longTasks = []
  const supported = PerformanceObserver.supportedEntryTypes.includes('longtask')
  const recordTasks = entries => longTasks.push(...entries.map(entry =>
    ({ start: entry.startTime, duration: entry.duration })))
  const observer = supported ? new PerformanceObserver(list => recordTasks(list.getEntries())) : undefined
  observer?.observe({ type: 'longtask' })
  let frame
  const tick = time => { frames.push(time); frame = requestAnimationFrame(tick) }
  frame = requestAnimationFrame(tick)
  inspect.click()
  let trial
  try {
    trial = await wait(() => {
      if (window.atlasModelBenchmark.requestId === before || !window.atlasModelBenchmark.terminal) return
      return window.atlasModelBenchmark.exportTrial()
    })
  } finally {
    cancelAnimationFrame(frame)
    if (observer) {
      recordTasks(observer.takeRecords())
      observer.disconnect()
    }
  }
  const startup = window.atlasStartupBenchmark.export()
  return {
    trial, frames, longTasks: supported ? longTasks : null, startup: startup.events, startupRequests: startup.resources.filter(r => /meshopt|\.glb$/.test(r.name)),
    viewport: [innerWidth, innerHeight, devicePixelRatio], reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    modelVisible: Boolean(document.querySelector('.atlas-miniature-return:not([inert])')),
  }
}
