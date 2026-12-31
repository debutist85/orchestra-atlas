window.atlasTextureReview = (() => {
  const wait = async check => {
    const until = performance.now() + 12000
    while (performance.now() < until) {
      const value = check()
      if (value) return value
      await new Promise(resolve => setTimeout(resolve, 25))
    }
    throw Error('Texture review timed out')
  }
  const canvas = () => document.querySelector('.instrument-explore canvas')
  const returned = () => document.querySelector('.atlas-miniature-return:not([inert])')
  const map = () => !canvas() && !document.querySelector('[data-atlas-loading]')
  const settle = (ms = 650) => new Promise(resolve => setTimeout(resolve, ms))
  const wheel = n => canvas().dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: n }))
  function rotate(dx, dy = 0) {
    const element = canvas()
    const { x, y, width, height } = element.getBoundingClientRect()
    const capture = element.setPointerCapture, release = element.releasePointerCapture
    element.setPointerCapture = () => {}
    element.releasePointerCapture = () => {}
    try {
      for (const [type, offsetX, offsetY, buttons] of [['pointerdown', 0, 0, 1], ['pointermove', dx, dy, 1], ['pointerup', dx, dy, 0]]) {
        element.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'mouse', pointerId: 5,
          clientX: x + width / 2 + offsetX, clientY: y + height / 2 + offsetY, buttons, button: 0 }))
      }
    } finally { element.setPointerCapture = capture; element.releasePointerCapture = release }
  }
  async function enter() {
    await wait(map)
    const button = await wait(() => Array.from(document.querySelectorAll('button[data-caption-action]')).find(
      element => element.getAttribute('aria-label')?.startsWith('Explore ') && !element.closest('[inert]')))
    const old = window.atlasModelBenchmark.requestId
    const frames = []
    let frame
    const tick = time => { frames.push(time); frame = requestAnimationFrame(tick) }
    frame = requestAnimationFrame(tick)
    button.click()
    let trial
    try {
      trial = await wait(() => window.atlasModelBenchmark.requestId !== old && window.atlasModelBenchmark.terminal &&
        window.atlasModelBenchmark.exportTrial())
    } finally { cancelAnimationFrame(frame) }
    if (trial.outcome !== 'ready') throw Error('Inspector did not reach readiness')
    await wait(returned)
    return { trial, frames, viewport: [innerWidth, innerHeight, devicePixelRatio], visible: document.visibilityState }
  }
  async function exit() {
    returned().click()
    await wait(map)
    return window.atlasModelBenchmark.exportTrial().timeline.some(e => e.name === 'stage:dispose')
  }
  async function hotspot(label) {
    await wait(returned)
    const marker = document.querySelector('.instrument-anchor[aria-label=' + JSON.stringify(label) + ']')
    if (!marker) throw Error('Missing hotspot ' + label)
    marker.click()
    await wait(() => document.querySelector('.instrument-anatomy-label h3')?.textContent === label)
    await settle(950)
  }
  async function waitOverview() {
    await wait(returned)
    await settle()
  }
  async function digest(bytes) {
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
    return Array.from(hash, x => x.toString(16).padStart(2, '0')).join('')
  }
  async function packedHashes(url, indices, channelDetails = false) {
    const bytes = await (await fetch(url)).arrayBuffer()
    const jsonLength = new DataView(bytes).getUint32(12, true)
    const document = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, jsonLength)))
    const gl = window.document.createElement('canvas').getContext('webgl2')
    const texture = gl.createTexture(), framebuffer = gl.createFramebuffer()
    const hashes = []
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
    try {
      for (const index of indices) {
        const view = document.bufferViews[document.images[index].bufferView]
        const blob = new Blob([new Uint8Array(bytes, 28 + jsonLength + (view.byteOffset ?? 0), view.byteLength)], { type: 'image/png' })
        const bitmap = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
        try {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bitmap)
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
          if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('RGBA readback framebuffer incomplete')
          const decoded = new Uint8Array(bitmap.width * bitmap.height * 4)
          gl.readPixels(0, 0, bitmap.width, bitmap.height, gl.RGBA, gl.UNSIGNED_BYTE, decoded)
          if (channelDetails) {
            hashes.push([index, await Promise.all([0, 1, 2, 3].map(channel =>
              digest(Uint8Array.from({ length: decoded.length / 4 }, (_, i) => decoded[i * 4 + channel]))))])
          } else hashes.push([index, await digest(decoded)])
        } finally { bitmap.close() }
      }
    } finally {
      gl.deleteTexture(texture)
      gl.deleteFramebuffer(framebuffer)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
    return hashes
  }
  return { enter, exit, hotspot, waitOverview, settle, rotate, wheel, packedHashes }
})()
