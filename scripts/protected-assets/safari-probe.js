window.atlasProtectedHornSmoke = {
  status() {
    const trial = window.atlasModelBenchmark?.exportTrial()
    const startup = window.atlasStartupBenchmark?.export()
    return {
      path: location.pathname,
      outcome: trial?.outcome,
      model: trial?.modelUrl,
      visible: Boolean(document.querySelector('.atlas-miniature-return:not([inert])')),
      interactive: Number.isFinite(startup?.interactive),
      lookup: trial?.timeline.find(event => event.name === 'resource:lookup')?.details.outcome,
      prepared: trial?.timeline.some(event => event.name === 'public:ready'),
      decrypted: trial?.timeline.some(event => event.name === 'delivery:decrypt-end'),
      disposed: trial?.timeline.some(event => event.name === 'stage:dispose'),
      resourceCount: performance.getEntriesByType('resource').filter(entry => entry.name.includes('/__asset-experiment/')).length,
      userAgent: navigator.userAgent,
    }
  },
  open() {
    const button = document.querySelector('button[aria-label="Explore Horn"]')
    if (!button || button.closest('[inert]')) return false
    button.click()
    return true
  },
  pose() {
    return Array.from(document.querySelectorAll('.instrument-anchor'), marker => {
      const { x, y } = marker.getBoundingClientRect()
      return [Math.round(x), Math.round(y), marker.style.visibility]
    })
  },
  rotate() {
    const canvas = document.querySelector('.instrument-explore canvas')
    const rect = canvas.getBoundingClientRect()
    const x = rect.x + rect.width * 0.4
    const y = rect.y + rect.height / 2
    const capture = canvas.setPointerCapture
    const release = canvas.releasePointerCapture
    canvas.setPointerCapture = () => {}
    canvas.releasePointerCapture = () => {}
    try {
      for (const [type, dx, dy, buttons] of [['pointerdown', 0, 0, 1], ['pointermove', 60, 16, 1], ['pointerup', 60, 16, 0]]) {
        canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'mouse', pointerId: 5,
          clientX: x + dx, clientY: y + dy, buttons, button: 0 }))
      }
    } finally {
      canvas.setPointerCapture = capture
      canvas.releasePointerCapture = release
    }
  },
  zoom() {
    document.querySelector('.instrument-explore canvas')
      .dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -180 }))
  },
  hotspot() {
    const markers = Array.from(document.querySelectorAll('.instrument-anchor'))
    const marker = markers.find(element => element.getAttribute('aria-label') === 'Valves' && getComputedStyle(element).visibility === 'visible')
      ?? markers.find(element => getComputedStyle(element).visibility === 'visible' && !element.closest('[inert]'))
    marker?.click()
    return marker?.getAttribute('aria-label')
  },
}
