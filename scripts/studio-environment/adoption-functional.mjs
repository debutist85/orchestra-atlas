import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { once } from 'node:events'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import sharp from 'sharp'

const origin = process.argv[2] ?? 'http://127.0.0.1:4176'
const output = process.env.ATLAS_FUNCTIONAL_OUTPUT ?? 'reports/3d/startup/stage-2.3-adoption'
const meshoptSmoke = process.argv[3] === 'meshopt'
const meshoptRoute = process.env.ATLAS_MESHOPT_SMOKE_ROUTE
const closeupLabel = process.env.ATLAS_MESHOPT_SMOKE_HOTSPOT ?? 'Keys'
const isolatedOrigin = process.env.ATLAS_FUNCTIONAL_LOCAL_ORIGIN
const textureSmoke = process.argv[3] === 'textures'
const liveFinal = meshoptSmoke && process.env.ATLAS_MESHOPT_SMOKE_POLICY === 'final-delivery-live'
const build = process.env.ATLAS_FUNCTIONAL_BUILD ?? '/tmp/atlas-adoption-production'
const manifest = JSON.parse(await readFile(join(build, '.vite/manifest.json')))
const feature = '/' + manifest['src/app/transitions/ExploreScreen.tsx'].file
const startupObserver = await readFile(new URL('../../tests/startup-benchmark-observer.js', import.meta.url), 'utf8')
const observation = await readFile(new URL('../../tests/model-benchmark-observer.js', import.meta.url), 'utf8')
const profile = await mkdtemp(join(tmpdir(), 'atlas-lazy-functional-'))
const browser = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--user-data-dir=' + profile, 'about:blank'],
  { stdio: 'ignore' })
const results = []
let socket
async function until(probe, label, timeout = 12000) {
  const end = Date.now() + timeout
  while (Date.now() < end) {
    const value = await probe()
    if (value) return value
    await wait(35)
  }
  throw Error(label)
}

try {
  const port = (await until(() => readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => null), 'Chrome CDP unavailable')).split('\n')[0]
  const [page] = await fetch('http://127.0.0.1:' + port + '/json/list').then(response => response.json())
  socket = new WebSocket(page.webSocketDebuggerUrl)
  await once(socket, 'open')
  const commands = new Map()
  const held = []
  let rejectFeature = false
  let serial = 0
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data)
    if (message.method === 'Fetch.requestPaused') {
      held.push(message.params)
      if (isolatedOrigin) {
        const { requestId, request } = message.params
        void (async () => {
          try {
            const url = new URL(request.url)
            const piano = liveFinal && url.pathname.startsWith('/__media/3d/runtime/final-v2/piano-')
            const source = piano ? new URL('assets/' + url.pathname.slice('/__media/'.length),
              'https://pub-b1bf77b1de4041058ea711624e25791a.r2.dev/') : new URL(url.pathname + url.search, isolatedOrigin)
            const response = await fetch(source, {
              headers: { Accept: request.headers.Accept ?? '*/*', 'Accept-Encoding': 'gzip' },
            })
            const contentType = response.headers.get('content-type')
            await send('Fetch.fulfillRequest', { requestId, responseCode: response.status,
              responseHeaders: contentType ? [{ name: 'Content-Type', value: contentType }] : [],
              body: Buffer.from(await response.arrayBuffer()).toString('base64') })
          } catch {
            await send('Fetch.failRequest', { requestId, errorReason: 'Failed' }).catch(() => undefined)
          }
        })()
      } else if (rejectFeature && message.params.request.url.endsWith(feature)) {
        void send('Fetch.failRequest', { requestId: message.params.requestId, errorReason: 'Failed' }).catch(() => undefined)
      }
    }
    commands.get(message.id)?.(message)
  })
  async function send(method, params = {}) {
    const id = ++serial
    let timeout
    const reply = await new Promise((resolve, reject) => {
      commands.set(id, resolve)
      timeout = setTimeout(() => reject(Error('CDP timeout: ' + method)), 10000)
      socket.send(JSON.stringify({ id, method, params }))
    }).finally(() => { clearTimeout(timeout); commands.delete(id) })
    if (reply.error) throw Error(method + ': ' + reply.error.message)
    return reply.result
  }
  const evaluate = async expression => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (result.exceptionDetails) throw Error('Evaluation failed: ' + expression)
    return result.result.value
  }
  const expect = (expression, label) => until(() => evaluate(expression), label)
  const click = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`)
  const openButton = meshoptSmoke && meshoptRoute ? 'button[data-caption-action][aria-label^="Explore "]' : 'button[aria-label="Explore ' + (meshoptSmoke ? 'Flute' : textureSmoke ? 'Trombone' : 'Clarinet') + '"]'
  const returnButton = '.atlas-miniature-return'
  const modelCanvas = '.instrument-explore canvas'
  const mapPath = meshoptSmoke ? meshoptRoute ?? '/woodwinds/flute' : textureSmoke ? '/brass/trombone' : '/woodwinds/clarinet'
  const events = () => evaluate('atlasModelBenchmark.exportTrial()')
  async function navigate(test) {
    const previous = await evaluate('performance.timeOrigin')
    await send('Page.navigate', { url: origin + mapPath + '?fault=' + test })
    await expect(`performance.timeOrigin !== ${previous} && Boolean(document.querySelector('[data-atlas-loading]'))`, 'New Loading page unavailable')
  }
  await send('Page.enable')
  await send('Network.enable')
  if (isolatedOrigin) await send('Fetch.enable', { patterns: [{ urlPattern: origin + '/*' }] })
  await send('Network.setCacheDisabled', { cacheDisabled: true })
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false })
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  const fixture = `(() => {
    const fault = new URLSearchParams(location.search).get('fault')
    let failed = false
    if (fault === 'meshopt-init' || fault === 'meshopt-pending') {
      const instantiate = WebAssembly.instantiate
      WebAssembly.instantiate = (...args) => {
        if (fault === 'meshopt-init') return Promise.reject(Error('Fixture WebAssembly failure'))
        return new Promise(resolve => { window.atlasWasmRelease = () => resolve(instantiate(...args)) })
      }
    }
    if (fault === 'textures') {
      const observer = window.__atlasModelObserver
      window.__atlasModelObserver = Object.assign(event => {
        observer(event)
        if (event.name === 'textures:batch-end' && !window.atlasClosedDuringTextures) {
          window.atlasClosedDuringTextures = true
          queueMicrotask(() => window.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'Escape', code: 'Escape', bubbles: true, cancelable: true,
          })))
        }
      }, observer)
    }
    const fetchResource = window.fetch
    window.atlasFaultRequests = []
    window.atlasRelease = undefined
    window.fetch = (input, init) => {
      const url = new URL(input instanceof Request ? input.url : input, location.href)
      const bed = url.pathname.endsWith('/full_orchestra/000.m4a')
      const atlas = url.pathname.endsWith('/studio.rgba16f.gzip.bin')
      const model = url.pathname.endsWith('/clarinet.glb')
      const perform = () => fetchResource(input, init)
      if (fault === 'protected-corrupt' && url.pathname.startsWith('/__assets/') &&
          url.pathname.endsWith('/model.glb') && !failed) {
        failed = true
        return perform().then(async response => {
          const bytes = new Uint8Array(await response.arrayBuffer())
          bytes[bytes.length - 1] ^= 1
          return new Response(bytes)
        })
      }
      if (fault === 'meshopt-fetch' && url.pathname.endsWith('.meshopt.glb') && !failed) {
        failed = true
        return Promise.resolve(new Response('fixture failure', { status: 503 }))
      }
      if ((fault === 'slow-audio' || fault === 'abandon') && bed && !window.atlasRelease ||
          fault === 'slow-atlas' && atlas && !window.atlasRelease ||
          fault === 'slow-model' && model && !window.atlasRelease) {
        atlasFaultRequests.push(url.pathname)
        return new Promise(resolve => { window.atlasRelease = () => resolve(perform()) })
      }
      if (fault === 'audio-retry' && bed && !failed) {
        failed = true
        return Promise.resolve(new Response('fixture failure', { status: 503 }))
      }
      if (fault === 'atlas-failure' && atlas) return Promise.resolve(new Response('fixture failure', { status: 503 }))
      return perform()
    }
  })()`
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'globalThis.__atlasModelBenchmarkLifecycle=true;\n' +
    observation + ';\n' + startupObserver + ';\n' + fixture })
  const mapReady = () => expect("!document.querySelector('[data-atlas-loading]') && Number.isFinite(atlasStartupBenchmark.export().interactive)", 'Map gate did not open')
  const mark = name => evaluate(`atlasStartupBenchmark.export().events.some(e=>e.name===${JSON.stringify(name)})`)
  const open = async () => {
    await expect(`Boolean(document.querySelector(${JSON.stringify(openButton)})?.closest('.production-experience:not([inert])'))`, 'Explore action unavailable')
    await click(openButton)
  }
  const ready = () => expect(`Boolean(document.querySelector('${returnButton}:not([inert])'))`, 'Inspector did not settle')
  const escape = async () => {
    await send('Input.dispatchKeyEvent', { type:'keyDown', key:'Escape', code:'Escape', windowsVirtualKeyCode:27 })
    await send('Input.dispatchKeyEvent', { type:'keyUp', key:'Escape', code:'Escape', windowsVirtualKeyCode:27 })
    await expect(`!document.querySelector('${modelCanvas}') && location.pathname === '${mapPath}'`, 'Escape did not close the stage')
  }

  if (meshoptSmoke) {
    const policy = process.env.ATLAS_MESHOPT_SMOKE_POLICY ?? 'exact'
    const capture = async name => {
      const screenshot = await send('Page.captureScreenshot', { format: 'png' })
      await writeFile(join(output, policy + '-' + name + '.png'), Buffer.from(screenshot.data, 'base64'))
    }
    const modelFailure = () => expect("Boolean(document.querySelector('.atlas-explore-recovery:not([inert])'))", 'Model failure did not leave a return action')
    if (policy === 'final-delivery') {
      await navigate('protected-corrupt')
      await mapReady()
      assert(await evaluate("!performance.getEntriesByType('resource').some(e=>e.name.includes('/__assets/'))"))
      await open()
      await modelFailure()
      const corrupted = await events()
      assert(!corrupted.timeline.some(event => event.name === 'parse:start'))
      assert(corrupted.timeline.some(event => event.name === 'delivery:decrypt-start'))
      await click('.atlas-explore-recovery')
      await open()
      await ready()
      const recovered = await events()
      assert(recovered.timeline.some(event => event.name === 'delivery:decrypt-end'))
      assert(recovered.timeline.some(event => event.name === 'parse:end'))
      await click(returnButton)
      await expect(`!document.querySelector('${modelCanvas}') && location.pathname === '${mapPath}'`, 'Map return did not dispose Inspector')
      const previousDocument = await evaluate('performance.timeOrigin')
      await send('Page.navigate', { url: origin + '/other/piano' })
      await expect(`performance.timeOrigin !== ${previousDocument} && location.pathname === '/other/piano'`, 'Piano document did not load')
      await mapReady()
      await expect("Boolean(document.querySelector('button[aria-label=\"Explore Piano\"]:not([inert])'))", 'Piano Map selection did not load')
      assert(await evaluate("!performance.getEntriesByType('resource').some(e=>e.name.includes('/runtime/final-v2/piano-'))"))
      for (const [instrument, path, selector, protectedModel] of [
        ['Piano', '/other/piano', 'button[aria-label="Explore Piano"]', false],
        ['Trombone', '/brass/trombone', 'button[aria-label="Explore Trombone"]', true],
      ]) {
        if (protectedModel) {
          const priorDocument = await evaluate('performance.timeOrigin')
          await send('Page.navigate', { url: origin + path })
          await expect(`performance.timeOrigin !== ${priorDocument} && location.pathname === '${path}'`, 'Trombone document did not load')
          await mapReady()
        }
        await expect(`Boolean(document.querySelector(${JSON.stringify(selector)}))`, instrument + ' Explore action unavailable')
        assert(await evaluate("!performance.getEntriesByType('resource').some(e=>e.name.includes('/__assets/'))"))
        await click(selector)
        await ready()
        const cold = await events()
        assert(cold.modelUrl.includes(protectedModel ? '/__assets/trombone-c2d072aa0567a1d7-' : '/runtime/final-v2/piano-58bdd607d98c9948.meshopt.glb'))
        const timeline = cold.timeline.map(event => event.name)
        assert(timeline.includes('meshopt:decode-end'))
        assert.equal(timeline.includes('delivery:decrypt-end'), protectedModel)
        if (protectedModel) assert(timeline.indexOf('delivery:decrypt-end') < timeline.indexOf('parse:start'))
        await capture(instrument.toLowerCase())
        await click(returnButton)
        await expect(`!document.querySelector('${modelCanvas}') && location.pathname === '${path}'`, 'Map return did not dispose Inspector')
        await click(selector)
        await ready()
        const cached = await events()
        assert(!cached.timeline.some(event => ['fetch:start', 'parse:start', 'delivery:session-start'].includes(event.name)))
        await click(returnButton)
        await expect(`!document.querySelector('${modelCanvas}') && location.pathname === '${path}'`, 'Cached Inspector did not return to Map')
        results.push({ instrument, cold, cached })
      }
      results.push({ passed: ['no protected startup request', 'corrupted payload rejected before parsing', 're-entry recovered', 'public Piano and protected Trombone ready with decoded-cache reuse'], corrupted, recovered })
    } else if (liveFinal) {
      for (const [instrument, path, protectedModel, meshopt] of [
        ['Trombone', '/brass/trombone', true, true],
        ['Horn', '/brass/horn', true, true],
        ['Bassoon', '/woodwinds/bassoon', true, false],
        ['Piano', '/other/piano', false, true],
      ]) {
        const previous = await evaluate('performance.timeOrigin')
        await send('Page.navigate', { url: origin + path })
        await expect(`performance.timeOrigin !== ${previous} && location.pathname === '${path}'`, instrument + ' route did not load')
        await mapReady()
        assert(await evaluate("!performance.getEntriesByType('resource').some(e=>e.name.includes('orchestra-atlas-protected.') || /\\.glb($|[?#])/.test(e.name))"))
        const selector = 'button[aria-label="' + 'Explore ' + instrument + '"]'
        await expect(`Boolean(document.querySelector(${JSON.stringify(selector)}))`, instrument + ' Explore action unavailable')
        await click(selector)
        await ready()
        const cold = await events()
        const sequence = cold.timeline.map(event => event.name)
        assert(sequence.includes('frame:ready'))
        assert.equal(sequence.includes('meshopt:decode-end'), meshopt)
        assert.equal(sequence.includes('delivery:decrypt-end'), protectedModel)
        if (protectedModel) {
          assert(new URL(cold.modelUrl).hostname === 'orchestra-atlas-protected.debutist85.workers.dev')
          assert(sequence.indexOf('delivery:decrypt-end') < sequence.indexOf('parse:start'))
        } else {
          assert(cold.modelUrl.includes('/runtime/final-v2/piano-58bdd607d98c9948.meshopt.glb'))
        }
        await capture(instrument.toLowerCase())
        await click(returnButton)
        await expect(`!document.querySelector('${modelCanvas}') && location.pathname === '${path}'`, instrument + ' failed to return to Map')
        await click(selector)
        await ready()
        const cached = await events()
        assert(cached.timeline.some(event => event.name === 'resource:lookup' && event.details.outcome === 'decoded'))
        assert(!cached.timeline.some(event => event.name === 'fetch:start' || event.name === 'parse:start' || event.name.startsWith('delivery:')))
        await click(returnButton)
        await expect(`!document.querySelector('${modelCanvas}') && location.pathname === '${path}'`, instrument + ' failed cached Map return')
        results.push({ instrument, startupModelRequests: 0, cold, cached })
      }
    } else if (policy === 'production' || policy === 'protected-live') {
      if (policy === 'production') {
        await navigate('meshopt-fetch')
        await mapReady()
        await open()
        await modelFailure()
        await click('.atlas-explore-recovery')
        await open()
        await ready()
        assert((await events()).timeline.some(event => event.name === 'meshopt:decode-end'))

        await navigate('meshopt-init')
        await mapReady()
        assert(await mark('startup:meshopt:initialize-error'))
        await open()
        await modelFailure()
        await click('.atlas-explore-recovery')
        await expect(`location.pathname === '${mapPath}'`, 'Map did not recover from decoder initialization failure')
        await evaluate("history.pushState(null, '', '/woodwinds/bassoon'); dispatchEvent(new PopStateEvent('popstate'))")
        await expect("Boolean(document.querySelector('button[aria-label=\"Explore Bassoon\"]:not([inert])'))", 'Bassoon selection did not load')
        await click('button[aria-label="Explore Bassoon"]')
        await ready()
        const bassoon = await events()
        assert.equal(bassoon.instrument, 'bassoon')
        assert(!bassoon.timeline.some(event => event.name.startsWith('meshopt:')))
        results.push({ passed: ['GLB 503 and re-entry', 'optional decoder initialization failure and Map return', 'uncompressed Bassoon after decoder failure'], bassoon })
      }
      await navigate('meshopt-visual')
      await mapReady()
      await open()
      await ready()
      const first = await events()
      assert(first.timeline.some(event => event.name === 'meshopt:decode-end'))
      if (policy === 'protected-live') {
        const milestones = first.timeline.map(event => event.name)
        assert(milestones.includes('delivery:decrypt-end'))
        assert(milestones.indexOf('delivery:decrypt-end') < milestones.indexOf('parse:start'))
      }
      const marker = await evaluate(`(() => {
        const visible = [...document.querySelectorAll('.instrument-anchor')].find(
          element => getComputedStyle(element).visibility === 'visible' && !element.closest('[inert]'));
        visible?.click();
        return visible?.getAttribute('aria-label');
      })()`)
      await expect("Boolean(document.querySelector('.instrument-anatomy-label h3'))", 'Authored hotspot did not open')
      await send('Input.dispatchKeyEvent', { type:'keyDown', key:'Escape', code:'Escape', windowsVirtualKeyCode:27 })
      await send('Input.dispatchKeyEvent', { type:'keyUp', key:'Escape', code:'Escape', windowsVirtualKeyCode:27 })
      await expect("Boolean(document.querySelector('.atlas-miniature-return:not([inert])'))", 'Hotspot did not return to overview')
      await click(returnButton)
      await expect(`!document.querySelector('${modelCanvas}') && location.pathname === '${mapPath}'`, 'Map return did not dispose Inspector')
      await open()
      await ready()
      const repeated = await events()
      assert(repeated.timeline.some(event => event.name === 'resource:lookup' && event.details.outcome === 'decoded'))
      assert(!repeated.timeline.some(event => event.name.startsWith('delivery:') || event.name === 'fetch:start'))
      results.push({ passed: ['visible readiness', 'authored hotspot', 'Map return', 'decoded re-entry'], marker, first, repeated })
    } else if (policy === 'exact-cold') {
      await navigate('meshopt-fetch')
      await mapReady()
      await open()
      await modelFailure()
      await click('.atlas-explore-recovery')
      await open()
      await ready()
      assert((await events()).timeline.some(event => event.name === 'meshopt:decode-end'))

      await navigate('meshopt-init')
      await mapReady()
      await open()
      await modelFailure()
      assert((await events()).timeline.some(event => event.name === 'meshopt:initialize-error'))
      await click('.atlas-explore-recovery')
      await expect(`location.pathname === '${mapPath}'`, 'Map did not recover from decoder initialization failure')

      await navigate('meshopt-pending')
      await mapReady()
      await open()
      await expect('Boolean(window.atlasWasmRelease)', 'Decoder initialization was not held')
      const pending = await events()
      await escape()
      assert(!(await events()).timeline.some(event => event.name === 'public:ready'))
      await open()
      await expect(`Boolean(document.querySelector('${modelCanvas}'))`, 'Replacement stage did not open')
      await evaluate('atlasWasmRelease()')
      await ready()
      const replacement = await events()
      assert.notEqual(pending.requestId, replacement.requestId)
      assert(replacement.timeline.some(event => event.name === 'resource:lookup' && event.details.outcome === 'pending'))
      assert(!replacement.timeline.some(event => event.name === 'fetch:start'))
      assert(replacement.timeline.some(event => event.name === 'public:ready'))
      results.push({ passed: ['GLB 503 and re-entry', 'WASM initialization rejection and Map return', 'close during decoder initialization and shared pending reuse'], pending, replacement })
    } else {
      await navigate('meshopt-visual')
      await mapReady()
      await open()
      await ready()
      const first = await events()
      if (policy !== 'original') assert(first.timeline.some(event => event.name === 'meshopt:decode-end'))
      await capture('landscape')
      const pose = `[...document.querySelectorAll('.instrument-anchor')].map(e=>{
        const {x,y}=e.getBoundingClientRect();return [Math.round(x),Math.round(y),e.style.visibility]
      })`
      const baseline = JSON.stringify(await evaluate(pose))
      const canvas = await evaluate(`document.querySelector('${modelCanvas}').getBoundingClientRect().toJSON()`)
      const point = { x: canvas.left + canvas.width / 2, y: canvas.top + canvas.height / 2 }
      await send('Input.dispatchMouseEvent', { ...point, type: 'mousePressed', button: 'left', clickCount: 1 })
      const turn = { x: point.x + 82, y: point.y + 38 }
      await send('Input.dispatchMouseEvent', { ...turn, type: 'mouseMoved', buttons: 1 })
      await send('Input.dispatchMouseEvent', { ...turn, type: 'mouseReleased', button: 'left', clickCount: 1 })
      await expect(`JSON.stringify(${pose}) !== ${JSON.stringify(baseline)}`, 'Rotation did not move projections')
      await wait(450)
      await capture('gesture-rotated')
      const rotated = JSON.stringify(await evaluate(pose))
      await send('Input.dispatchMouseEvent', { ...point, type: 'mouseWheel', deltaY: -180, deltaX: 0 })
      await expect(`JSON.stringify(${pose}) !== ${JSON.stringify(rotated)}`, 'Zoom did not change projections')
      await wait(450)
      await capture('gesture-zoomed')
      const hotspot = await evaluate(`(() => {
        const marker = [...document.querySelectorAll('.instrument-anchor')].find(
          element => getComputedStyle(element).visibility === 'visible' && !element.closest('[inert]'));
        marker.click();
        return marker.getAttribute('aria-label')
      })()`)
      await expect("Boolean(document.querySelector('.instrument-anatomy-label h3'))", 'Flute hotspot did not open')
      await wait(450)
      await capture('hotspot')
      await send('Input.dispatchKeyEvent', { type:'keyDown', key:'Escape', code:'Escape', windowsVirtualKeyCode:27 })
      await send('Input.dispatchKeyEvent', { type:'keyUp', key:'Escape', code:'Escape', windowsVirtualKeyCode:27 })
      await expect(`!document.querySelector('.production-experience[data-anatomy-focus]')`, 'Hotspot did not dismiss')
      await escape()
      await open()
      await ready()
      const repeated = await events()
      assert(repeated.timeline.some(event => event.name === 'resource:lookup' && event.details.outcome === 'decoded'))
      assert(!repeated.timeline.some(event => event.name === 'meshopt:decode-start'))
      await evaluate(`(() => {
        const canvas = document.querySelector('${modelCanvas}');
        const rect = canvas.getBoundingClientRect();
        const x = rect.x + rect.width * 0.4, y = rect.y + rect.height / 2;
        const capture = canvas.setPointerCapture, release = canvas.releasePointerCapture;
        canvas.setPointerCapture = () => {}; canvas.releasePointerCapture = () => {};
        try {
          for (const [type, dx, dy, buttons] of [['pointerdown', 0, 0, 1], ['pointermove', 60, 16, 1], ['pointerup', 60, 16, 0]]) {
            canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'mouse', pointerId: 5,
              clientX: x + dx, clientY: y + dy, buttons, button: 0 }));
          }
        } finally { canvas.setPointerCapture = capture; canvas.releasePointerCapture = release; }
      })()`)
      await wait(1600)
      await capture('rotated')
      await evaluate(`(() => {
        const canvas = document.querySelector('${modelCanvas}');
        canvas.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -180 }));
      })()`)
      await wait(1600)
      await capture('zoomed')
      await click('.instrument-anchor[aria-label=' + JSON.stringify(closeupLabel) + ']')
      await expect(`document.querySelector('.instrument-anatomy-label h3')?.textContent === ${JSON.stringify(closeupLabel)}`, 'Authored hotspot did not open')
      await wait(850)
      await capture('keys')
      results.push({ passed: ['rotation', 'zoom', 'hotspot', 'decoded re-entry', closeupLabel + ' close-up'], hotspot, first, repeated })
    }
  } else if (textureSmoke) {
    await navigate('textures')
    await mapReady()
    await open()
    await expect(`window.atlasClosedDuringTextures && !document.querySelector('${modelCanvas}')`,
      'The first texture batch did not trigger a stage exit')
    const cancelled = await events()
    assert(cancelled.timeline.some(event => event.name === 'stage:dispose'))
    assert(!cancelled.timeline.some(event => event.name === 'textures:end' || event.name === 'public:ready'))
    await open()
    await ready()
    const replacement = await events()
    assert.notEqual(cancelled.requestId, replacement.requestId)
    assert(replacement.timeline.some(event => event.name === 'resource:lookup' && event.details.outcome === 'decoded'))
    assert(replacement.timeline.some(event => event.name === 'frame:ready'))

    const canvas = await evaluate(`document.querySelector('${modelCanvas}').getBoundingClientRect().toJSON()`)
    const center = { x: canvas.left + canvas.width / 2, y: canvas.top + canvas.height / 2 }
    const clip = { x: center.x - 150, y: center.y - 150, width: 300, height: 300, scale: 1 }
    const pixels = async () => {
      const image = await send('Page.captureScreenshot', { format: 'png', clip })
      return sharp(Buffer.from(image.data, 'base64')).removeAlpha().raw().toBuffer()
    }
    const changesFrom = previous => until(async () => {
      const current = await pixels()
      let changed = 0
      for (let i = 0; i < current.length; i += 3) {
        if (Math.abs(current[i] - previous[i]) > 12 ||
          Math.abs(current[i + 1] - previous[i + 1]) > 12 ||
          Math.abs(current[i + 2] - previous[i + 2]) > 12) changed++
      }
      return changed > 100 && changed
    }, 'The input did not change model pixels')
    const authored = await pixels()
    await send('Input.dispatchMouseEvent', { ...center, type: 'mousePressed', button: 'left', clickCount: 1 })
    const turned = { x: center.x + 82, y: center.y + 38 }
    await send('Input.dispatchMouseEvent', { ...turned, type: 'mouseMoved', buttons: 1 })
    await send('Input.dispatchMouseEvent', { ...turned, type: 'mouseReleased', button: 'left', clickCount: 1 })
    const turnedPixels = await changesFrom(authored)
    await wait(350)
    await send('Input.dispatchMouseEvent', { ...center, type: 'mouseMoved' })
    const rotated = await pixels()
    await send('Input.dispatchMouseEvent', { ...center, type: 'mouseWheel', deltaY: 210, deltaX: 0 })
    const zoomedPixels = await changesFrom(rotated)
    await evaluate(`[...document.querySelectorAll('.instrument-anchor')].find(
      element => getComputedStyle(element).visibility === 'visible' && !element.closest('[inert]')).click()`)
    await expect("Boolean(document.querySelector('.instrument-anatomy-label h3'))", 'Trombone hotspot did not open')
    const hotspot = await evaluate("document.querySelector('.instrument-anatomy-label h3').textContent")
    results.push({ cancelled, replacement, turnedPixels, zoomedPixels, hotspot })
  } else if (process.argv[3] === 'public') {
    await navigate('public')
    await mapReady()
    assert(await mark('startup:environment-ready'))
    await open()
    await ready()
    const first = await events()
    assert(first.timeline.some(e => e.name === 'environment:assigned' && e.details.source === 'offline'))
    assert(!first.timeline.some(e => e.name === 'studio-pmrem:start'))
    const atlas = await evaluate(`(async () => {
      const response = await fetch('/__media/3d/studio/r186-128-ae0e8394329d5736/studio.rgba16f.gzip.bin')
      const data = await response.arrayBuffer()
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
      return { userAgent: navigator.userAgent, url: response.url, status: response.status,
        bytes: data.byteLength, sha256: Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('') }
    })()`)
    assert.equal(atlas.bytes, 1572864)
    assert.equal(atlas.sha256, 'ae0e8394329d57360df0896f54169678ae46a5f0e13cd2899bc3bdd55a35a078')
    results.push({ atlas, startup: await evaluate('atlasStartupBenchmark.export()'), model: first })
  } else {
    await navigate('slow-audio')
    await expect("Boolean(window.atlasRelease) && atlasStartupBenchmark.export().events.some(e=>e.name==='startup:map-first-frame')", 'Bed hold did not overlap Map')
    assert(await evaluate("Boolean(document.querySelector('[data-atlas-loading]'))"))
    assert.equal(await mark('startup:feature-start'), false)
    assert((await evaluate('atlasStartupBenchmark.export()')).noModel)
    const shot = await send('Page.captureScreenshot', { format:'png' })
    await writeFile(join(output, 'loading-slow-audio.png'), Buffer.from(shot.data,'base64'))
    await evaluate('atlasRelease()')
    await mapReady()
    assert(await mark('startup:audio-ready'))
    results.push('Slow initial audio held the gate and audio-first optional work waited')

    await navigate('audio-retry')
    await expect("Boolean(document.querySelector('[data-atlas-loading] button'))", 'Essential audio failure did not offer Retry')
    await click('[data-atlas-loading] button')
    await mapReady()
    assert(await mark('startup:audio-ready'))
    results.push('Essential audio failure displayed Retry and recovered')

    await navigate('slow-atlas')
    await mapReady()
    assert(await mark('startup:optional-timeout'))
    await open()
    await expect(`Boolean(document.querySelector('${modelCanvas}'))`, 'Pending atlas failed to create the Inspector')
    const old = await events()
    assert(old.timeline.some(e=>e.name==='environment:acquire' && e.details.source==='pending'))
    await escape()
    await open()
    await expect(`Boolean(document.querySelector('${modelCanvas}'))`, 'Rapid re-entry failed')
    await evaluate('atlasRelease()')
    await ready()
    const entered = await events()
    assert.notEqual(entered.requestId, old.requestId)
    assert(entered.timeline.some(e=>e.name==='environment:assigned'))
    assert.equal(await evaluate('atlasFaultRequests.length'),1)
    await click(returnButton)
    await expect(`!document.querySelector('${modelCanvas}')`, 'Return did not dispose Inspector')
    await open()
    await ready()
    assert((await events()).timeline.some(e=>e.name==='environment:acquire' && e.details.source==='decoded'))
    assert.equal(await evaluate('atlasFaultRequests.length'),1)
    results.push('Optional timeout opened Map; rapid re-entry reused pending atlas and later entry reused decoded data')

    await navigate('slow-model')
    await mapReady()
    await open()
    await expect('Boolean(window.atlasRelease)', 'Expected a held GLB request')
    const closing = await events()
    await escape()
    const closedStage = await events()
    assert(closedStage.timeline.some(e => e.name === 'stage:dispose'))
    assert(!closedStage.timeline.some(e => e.name === 'public:ready'))
    await open()
    await expect(`Boolean(document.querySelector('${modelCanvas}'))`, 'Stage did not remount after model cancellation')
    await evaluate('atlasRelease()')
    await ready()
    const replacement = await events()
    assert.notEqual(closing.requestId, replacement.requestId)
    assert.equal(await evaluate('atlasFaultRequests.length'), 1)
    results.push('Closing during GLB fetch disposed the stale stage; the replacement reused the pending model')

    await navigate('atlas-failure')
    await mapReady()
    assert(await mark('startup:shared-error'))
    await open()
    await ready()
    assert((await events()).timeline.some(e=>e.name==='environment:fallback'))
    results.push('Atlas failure opened the Map and used procedural Inspector fallback')

    await navigate('abandon')
    await expect('Boolean(window.atlasRelease)', 'Expected a pending audio request before abandonment')
    assert.equal(await mark('startup:map-interactive'),false)
    await send('Page.navigate', { url:'about:blank' })
    await expect("location.href === 'about:blank'", 'Navigation away did not complete')
    results.push('Navigating away ended a pending startup before readiness')

    await send('Page.navigate', { url: origin + mapPath + '/explore?fault=slow-audio' })
    await expect('Boolean(window.atlasRelease)', 'Deep link did not wait for the required bed')
    assert((await evaluate('atlasStartupBenchmark.export()')).noModel)
    await evaluate('atlasRelease()')
    await ready()
    const deepLink = await events()
    assert(deepLink.timeline.find(e => e.name === 'explore:accepted').timeMs >
      (await evaluate('atlasStartupBenchmark.export()')).interactive)
    results.push('A direct Explore deep link waited for essential startup before creating a stage')

    rejectFeature = true
    await send('Fetch.enable', { patterns:[{urlPattern:'*'+feature}] })
    await navigate('feature-failure')
    await until(()=>held.find(e=>e.request.url.endsWith(feature)), 'Feature import was not intercepted')
    await mapReady()
    await until(()=>mark('startup:shared-error'), 'Feature import did not reject')
    await open()
    await expect("Boolean([...document.querySelectorAll('button')].find(e=>e.textContent==='Return to map'))",
      'Failed feature entry did not present a recovery action')
    assert.equal(await evaluate(`Boolean(document.querySelector('${modelCanvas}'))`),false)
    results.push('Feature import failure kept Map usable and offered return without a renderer')
  }
} catch(error) {
  results.push({error:String(error),stack:error.stack})
  process.exitCode=1
} finally {
  socket?.close()
  const closed=once(browser,'close')
  browser.kill()
  await closed
  await rm(profile,{recursive:true,force:true})
  await writeFile(join(output, process.argv[3] === 'public' ? 'chromium-public.json'
    : textureSmoke ? 'texture-functional.json'
    : meshoptSmoke ? (process.env.ATLAS_MESHOPT_SMOKE_POLICY ?? 'exact') + '-functional.json' : 'functional.json'),JSON.stringify(results,null,2)+'\n')
  console.log(results)
}
