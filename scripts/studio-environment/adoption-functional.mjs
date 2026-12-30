import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { once } from 'node:events'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'

const origin = process.argv[2] ?? 'http://127.0.0.1:4176'
const output = process.env.ATLAS_FUNCTIONAL_OUTPUT ?? 'reports/stage-2.3-adoption'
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
      if (rejectFeature && message.params.request.url.endsWith(feature)) {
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
  const openButton = 'button[aria-label="Explore Clarinet"]'
  const returnButton = '.atlas-miniature-return'
  const modelCanvas = '.instrument-explore canvas'
  const mapPath = '/woodwinds/clarinet'
  const events = () => evaluate('atlasModelBenchmark.exportTrial()')
  async function navigate(test) {
    const previous = await evaluate('performance.timeOrigin')
    await send('Page.navigate', { url: origin + mapPath + '?fault=' + test })
    await expect(`performance.timeOrigin !== ${previous} && Boolean(document.querySelector('[data-atlas-loading]'))`, 'New Loading page unavailable')
  }
  await send('Page.enable')
  await send('Network.enable')
  await send('Network.setCacheDisabled', { cacheDisabled: true })
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false })
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  const fixture = `(() => {
    const fault = new URLSearchParams(location.search).get('fault')
    let failed = false
    const fetchResource = window.fetch
    window.atlasFaultRequests = []
    window.atlasRelease = undefined
    window.fetch = (input, init) => {
      const url = new URL(input instanceof Request ? input.url : input, location.href)
      const bed = url.pathname.endsWith('/full_orchestra/000.m4a')
      const atlas = url.pathname.endsWith('/studio.rgba16f.gzip.bin')
      const model = url.pathname.endsWith('/clarinet.glb')
      const perform = () => fetchResource(input, init)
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
  const open = () => click(openButton)
  const ready = () => expect(`Boolean(document.querySelector('${returnButton}:not([inert])'))`, 'Inspector did not settle')
  const escape = async () => {
    await send('Input.dispatchKeyEvent', { type:'keyDown', key:'Escape', code:'Escape', windowsVirtualKeyCode:27 })
    await send('Input.dispatchKeyEvent', { type:'keyUp', key:'Escape', code:'Escape', windowsVirtualKeyCode:27 })
    await expect(`!document.querySelector('${modelCanvas}') && location.pathname === '${mapPath}'`, 'Escape did not close the stage')
  }

  if (process.argv[3] === 'public') {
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
  await writeFile(join(output, process.argv[3] === 'public' ? 'chromium-public.json' : 'functional.json'),JSON.stringify(results,null,2)+'\n')
  console.log(results)
}
