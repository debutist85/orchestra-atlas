import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import sharp from 'sharp'

const [label, origin, ...requested] = process.argv.slice(2)
const output = join('reports/3d/startup/startup-loading-visibility', label)
await mkdir(output, { recursive: true })
const profile = await mkdtemp(join(tmpdir(), 'atlas-loading-'))
const chrome = process.env.CHROME_BIN ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const browser = spawn(chrome, ['--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check',
  '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' })
const browserExited = once(browser, 'exit')
const results = {}
let socket
async function until(probe, label, timeout = 25000) {
  const end = Date.now() + timeout
  do {
    const value = await probe()
    if (value) return value
    await wait(35)
  } while (Date.now() < end)
  throw Error(label)
}

try {
  const port = (await until(() => readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => null), 'Chrome CDP unavailable')).split('\n')[0]
  const [page] = await fetch('http://127.0.0.1:' + port + '/json/list').then(response => response.json())
  socket = new WebSocket(page.webSocketDebuggerUrl)
  await once(socket, 'open')
  const pending = new Map()
  let serial = 0
  let frames = []
  let network = []
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++serial
    const timeout = setTimeout(() => { pending.delete(id); reject(Error(method + ' timed out')) }, 10000)
    pending.set(id, message => {
      clearTimeout(timeout)
      if (message.error) reject(Error(method + ': ' + message.error.message))
      else resolve(message.result)
    })
    socket.send(JSON.stringify({ id, method, params }))
  })
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data)
    if (message.method === 'Page.screencastFrame') {
      const { data, metadata, sessionId } = message.params
      frames.push({ data, timestamp: metadata.timestamp })
      void send('Page.screencastFrameAck', { sessionId }).catch(() => undefined)
    }
    if (message.method === 'Network.requestWillBeSent' && message.params.type !== 'Document') {
      network.push({ url: message.params.request.url, wallTime: message.params.wallTime })
    }
    if (pending.has(message.id)) {
      pending.get(message.id)(message)
      pending.delete(message.id)
    }
  })
  const evaluate = async expression => {
    const reply = await send('Runtime.evaluate', { expression, returnByValue: true })
    return reply.result.value
  }
  await send('Page.enable')
  await send('Network.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 750, deviceScaleFactor: 1, mobile: false })
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.loadingEvidence = { timeOrigin: performance.timeOrigin, marks: [], nodes: [] }
    window.__atlasStartupObserver = event => {
      loadingEvidence.marks.push(event)
      if (event.name === 'startup:map-interactive') {
        loadingEvidence.inspectorAtAdmission = Boolean(document.querySelector('.instrument-explore canvas'))
        loadingEvidence.loadingAtAdmission = Boolean(document.querySelector('[data-atlas-loading]'))
      }
    }
    let lastLoading
    const watch = new MutationObserver(() => {
      const loading = document.querySelector('[data-atlas-loading]')
      const phase = loading?.id || (loading ? 'react-loading' : null)
      if (phase === lastLoading) return
      lastLoading = phase
      if (phase || loadingEvidence.nodes.length) loadingEvidence.nodes.push({ phase, at: performance.now() })
    })
    watch.observe(document, { childList: true, subtree: true })
  ` })

  const cases = requested.length ? requested : ['fresh', 'warm', 'no-cache', 'throttled', 'explore']
  for (const name of cases) {
    const previous = await evaluate('performance.timeOrigin')
    const throttled = name === 'throttled'
    await send('Network.setCacheDisabled', { cacheDisabled: name !== 'warm' && name !== 'fresh' })
    await send('Network.emulateNetworkConditions', {
      offline: false, latency: throttled ? 80 : 0,
      downloadThroughput: throttled ? 1250000 : -1, uploadThroughput: throttled ? 312500 : -1,
    })
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: name === 'explore' ? 'reduce' : 'no-preference' }] })
    frames = []
    network = []
    await send('Page.startScreencast', { format: 'png', maxWidth: 550, maxHeight: 375, everyNthFrame: 1 })
    if (['warm', 'no-cache', 'throttled'].includes(name)) await send('Page.reload', { ignoreCache: name === 'no-cache' })
    else await send('Page.navigate', { url: origin + (name === 'explore' ? '/woodwinds/clarinet/explore' : '/') })
    try {
      await until(() => evaluate(`performance.timeOrigin !== ${previous} &&
        loadingEvidence?.marks.some(e => e.name === 'startup:map-interactive')`).catch(() => false),
        'Map admission was not recorded', throttled ? 60000 : 25000)
      if (name === 'explore') await until(() => evaluate("!!document.querySelector('.atlas-miniature-return:not([inert])')"), 'Explore did not settle')
    } catch (error) {
      results[name] = { error: error.message }
    }
    await wait(200)
    await send('Page.stopScreencast')
    const evidence = await evaluate(`({...loadingEvidence, paints: performance.getEntriesByType('paint').map(e => e.toJSON()),
      canvasCount: document.querySelectorAll('canvas').length, resources: performance.getEntriesByType('resource').map(e => e.toJSON())})`).catch(() => ({}))
    const admission = evidence?.marks?.find(e => e.name === 'startup:map-interactive')?.timeMs
    const filmstrip = []
    let lastKind
    for (const frame of frames) {
      const at = Math.round(frame.timestamp * 1000 - evidence?.timeOrigin)
      if (at < -2) continue
      const png = Buffer.from(frame.data, 'base64')
      const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true })
      const pixel = (x, y) => [...data.subarray((y * info.width + x) * 3, (y * info.width + x) * 3 + 3)]
      const backdrop = pixel(5, 5)
      const centeredLight = data.some((value, i) => i % 3 === 0 && value > 150 &&
        Math.floor(i / 3 / info.width) > info.height * 0.41 && Math.floor(i / 3 / info.width) < info.height * 0.59 &&
        (i / 3) % info.width > info.width * 0.34 && (i / 3) % info.width < info.width * 0.66)
      const dark = backdrop[0] === 7 && backdrop[1] === 9 && backdrop[2] === 9
      const kind = dark && centeredLight ? 'loading' : backdrop.every(value => value > 245) ? 'blank' : 'app'
      if (lastKind === kind) continue
      lastKind = kind
      const file = `${name}-${filmstrip.length}-${kind}.png`
      await writeFile(join(output, file), png)
      filmstrip.push({ at, kind, file })
    }
    const beforeAdmission = network.filter(r => r.wallTime * 1000 - evidence?.timeOrigin < admission)
    results[name] = { ...results[name], ...evidence, filmstrip,
      startupModels: beforeAdmission.filter(r => /\.glb(?:$|\?)/.test(r.url)),
      atlasRequests: network.filter(r => /studio\.rgba16f\.gzip\.bin$/.test(r.url)).length,
    }
    console.log(label, name, results[name].error ?? 'ready', filmstrip.map(f => [f.at, f.kind]))
    await writeFile(join(output, 'observations.json'), JSON.stringify(results, null, 2) + '\n')
  }
  if (Object.values(results).some(result => result.error)) process.exitCode = 1
} finally {
  socket?.close()
  browser.kill()
  await browserExited
  await rm(profile, { recursive: true, force: true })
}
