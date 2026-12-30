window.runTextureSafariBlock = async (target, repetitions) => {
  const wait = async check => {
    const end = performance.now() + 20000
    while (performance.now() < end) {
      const value = check()
      if (value) return value
      await new Promise(resolve => setTimeout(resolve, 25))
    }
    throw Error('Timed out waiting for ' + target)
  }
  await wait(() => window.atlasStartupBenchmark?.export().events.some(e => e.name === 'startup:environment-ready'))
  const explore = () => [...document.querySelectorAll('button[data-caption-action]')].find(
    button => button.getAttribute('aria-label')?.startsWith('Explore ') && !button.closest('[inert]'))
  const collect = () => window.atlasModelBenchmark.exportTrial()
  const run = async () => {
    const button = await wait(explore)
    const previous = window.atlasModelBenchmark.requestId
    const frames = []
    let frame
    const tick = time => { frames.push(time); frame = requestAnimationFrame(tick) }
    frame = requestAnimationFrame(tick)
    button.click()
    let model
    try {
      model = await wait(() => {
        if (window.atlasModelBenchmark.requestId === previous || !window.atlasModelBenchmark.terminal) return
        return collect()
      })
    } finally { cancelAnimationFrame(frame) }
    const modelReturn = await wait(() => document.querySelector('.atlas-miniature-return:not([inert])'))
    modelReturn.click()
    await wait(() => !document.querySelector('.instrument-explore canvas'))
    const events = collect().timeline
    const relevant = /^(explore:accepted|map-preparation:end|stage:|renderer:|resource:lookup|fetch:body|parse:|environment:|textures:|shader:|frame:ready|public:|reveal)/
    return {
      instrument: model.instrument, requestId: model.requestId, modelUrl: model.modelUrl, frames,
      timeline: events.filter(event => relevant.test(event.name)).map(({ name, timeMs, details }) => [name, timeMs, details]),
      atlasTransfers: model.environmentResources.length,
    }
  }
  let prime
  if (location.pathname !== '/' + target) {
    history.pushState(null, '', '/' + target)
    dispatchEvent(new PopStateEvent('popstate'))
    await wait(() => {
      const instrument = target.split('/').at(-1)
      return explore()?.getAttribute('aria-label')?.toLowerCase().endsWith(instrument)
    })
    prime = await run()
  }
  const trials = []
  for (let i = 0; i < repetitions; i++) trials.push(await run())
  return {
    target, prime, trials, viewport: [innerWidth, innerHeight, devicePixelRatio],
    visible: document.visibilityState, motion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    activePlayback: Boolean(document.querySelector('.atlas-transport:not([inert]) button[aria-label=Pause]')),
    userAgent: navigator.userAgent,
  }
}
