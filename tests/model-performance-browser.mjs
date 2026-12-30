import { spawn, execFileSync } from 'node:child_process'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir, cpus, arch, platform, release, totalmem } from 'node:os'
import { gzipSync } from 'node:zlib'
import { join } from 'node:path'
import sharp from 'sharp'

const exploreSelector = '.map-composition-content[data-caption-phase="map"] button[data-caption-action][aria-label^="Explore "]'
const playingExpression = "Boolean(document.querySelector('.atlas-transport:not([inert]) button[aria-label=Pause]'))"

const defaults = {
  url: 'http://127.0.0.1:4174', targets: 'strings/violin,brass/trombone', scenarios: 'A,B,C,D,alias',
  repetitions: 1, roundstart: 1, width: 1200, height: 800, dpr: 1, motion: 'no-preference', playback: 'paused',
  audio: 'application', cpu: 1, latency: 0, download: 0, upload: 0, renderer: 'hardware', visual: 'on', minimal: 'off',
  order: 'asset', seed: 1, retries: 0, mode: 'timing', pins: '', lifecycle: 'off', trace: 'off', environment: 'any', environmenthash: '', startup: 'off',
  exploredelay: 0, disposal: 'off', sharedready: 'off', build: 'production', revision: 'local', output: '/tmp/atlas-model-benchmark', timeout: 90000,
  chrome: process.env.CHROME_BIN ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
}

function options() {
  const settings = { ...defaults }
  for (const argument of process.argv.slice(process.argv.indexOf('--model-performance') + 1)) {
    const [, key, value] = /^--([a-z]+)=(.+)$/.exec(argument) ?? []
    if (!Object.hasOwn(settings, key)) throw Error(`Unknown option ${argument}`)
    settings[key] = typeof defaults[key] === 'number' ? Number(value) : value
    if (typeof defaults[key] === 'number' && (!Number.isFinite(settings[key]) || settings[key] < 0)) throw Error(argument)
  }
  for (const key of ['repetitions', 'roundstart', 'width', 'height', 'timeout']) {
    if (!Number.isInteger(settings[key]) || settings[key] < 1) throw Error(`Invalid --${key}`)
  }
  if (!Number.isSafeInteger(settings.seed) || !Number.isSafeInteger(settings.retries) || settings.retries > 2) throw Error('Invalid seed or retry limit')
  if (settings.dpr <= 0 || settings.cpu < 1) throw Error('Invalid DPR or CPU multiplier')
  const base = new URL(settings.url)
  if (!['http:', 'https:'].includes(base.protocol) || base.pathname !== '/' || base.search || base.hash
      || base.username || base.password) throw Error('--url must be an HTTP(S) application origin')
  for (const [key, values] of Object.entries({
    order: ['asset', 'round'], mode: ['timing', 'visual', 'diagnostic'],
    renderer: ['hardware', 'software'], visual: ['on', 'off'], minimal: ['on', 'off'],
    lifecycle: ['on', 'off'], trace: ['on', 'off'], environment: ['any', 'procedural', 'offline'],
    startup: ['off', 'only', 'entry'], sharedready: ['off', 'on'], disposal: ['off', 'on'],
    playback: ['paused', 'playing'], audio: ['application', 'synthetic'], motion: ['reduce', 'no-preference'], build: ['production', 'development'],
  })) {
    if (!values.includes(settings[key])) throw Error(`Invalid --${key}`)
  }
  settings.scenarios = settings.scenarios.split(',')
  settings.targets = settings.targets.split(',')
  if (settings.scenarios.some(value => !['A', 'B', 'C', 'D', 'alias'].includes(value))) throw Error('Invalid scenario')
  if (settings.targets.some(value => !/^[\w-]+\/[\w-]+$/.test(value))) throw Error('Use family/instrument target paths')
  if (settings.minimal === 'on' && settings.scenarios.some(value => value !== 'A')) throw Error('Minimal comparison requires scenario A')
  if (settings.lifecycle === 'on' && settings.minimal === 'on') throw Error('Lifecycle instrumentation requires full observation')
  if (settings.sharedready === 'on' && settings.startup !== 'entry') {
    throw Error('Shared readiness verification requires startup entry observation')
  }
  if (settings.environmenthash && (!/^[a-f0-9]{64}$/.test(settings.environmenthash) || settings.mode !== 'visual')) {
    throw Error('Atlas checksum verification is a separate visual companion probe')
  }
  if (settings.environment !== 'any' && settings.lifecycle !== 'on') throw Error('Environment verification requires lifecycle observation')
  if (settings.trace === 'on' && settings.lifecycle !== 'on') throw Error('Trace requires lifecycle instrumentation')
  if (settings.mode !== 'timing' && (settings.scenarios.some(value =>
    value !== 'A' && !(settings.mode === 'diagnostic' && settings.lifecycle === 'on' && value === 'B'))
    || settings.minimal === 'on')) {
    throw Error('Use full scenario A instrumentation or lifecycle diagnostics with scenario B')
  }
  return settings
}

function orderedTrials(settings) {
  let state = settings.seed >>> 0
  const shuffled = targets => {
    const order = [...targets]
    for (let i = order.length - 1; i > 0; i--) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      const j = Math.floor(state / 0x100000000 * (i + 1))
      ;[order[i], order[j]] = [order[j], order[i]]
    }
    return order
  }
  const repetitions = Array.from({ length: settings.repetitions }, (_, index) => index + settings.roundstart)
  return settings.scenarios.flatMap(scenario => {
    const targets = scenario === 'alias' ? ['strings/viola'] : settings.targets
    const specification = (target, repetition) => ({ target, scenario, repetition, kind: settings.mode })
    return settings.order === 'round'
      ? repetitions.flatMap(repetition => shuffled(targets).map(target => specification(target, repetition)))
      : targets.flatMap(target => repetitions.map(repetition => specification(target, repetition)))
  })
}


function observeNetwork(page) {
  const requests = new Map()
  const pending = new Map()
  let sequence = 0
  page.socket.addEventListener('message', event => {
    const { method, params } = JSON.parse(event.data)
    if (!method?.startsWith('Network.') || !params?.requestId) return
    const id = params.requestId
    const record = requests.get(id)
    if (method === 'Network.requestWillBeSent') {
      requests.set(id, {
        sequence: ++sequence, id, url: params.request.url, timestamp: params.timestamp,
        wallTime: params.wallTime, loaderId: params.loaderId, type: params.type, method: params.request.method,
        redirected: Boolean(params.redirectResponse), extra: pending.get(id),
      })
      pending.delete(id)
    } else if (method === 'Network.responseReceivedExtraInfo') {
      const extra = { status: params.statusCode }
      if (record) record.extra = extra
      else pending.set(id, extra)
    } else if (record && method === 'Network.requestServedFromCache') record.servedFromCache = true
    else if (record && method === 'Network.responseReceived') {
      const { status, fromDiskCache, fromServiceWorker, fromPrefetchCache, timing, connectionReused, headers } = params.response
      record.response = { timestamp: params.timestamp, status, fromDiskCache, fromServiceWorker, fromPrefetchCache,
        timing, connectionReused, headers: Object.fromEntries(Object.entries(headers ?? {})
          .filter(([name]) => /^(etag|last-modified|cache-control|age|cf-cache-status|timing-allow-origin)$/i.test(name))) }
    } else if (record && method === 'Network.loadingFinished') {
      record.finish = { timestamp: params.timestamp, encodedDataLength: params.encodedDataLength }
    } else if (record && method === 'Network.loadingFailed') Object.assign(record, { error: params.errorText, corsError: params.corsErrorStatus?.corsError })
  })
  return () => [...requests.values()]
}

function delivery(record) {
  if (!record?.response || record.redirected || record.error) return 'unknown'
  if (record.response.fromServiceWorker || record.response.fromPrefetchCache) return 'service-worker-or-prefetch'
  if (record.extra?.status === 304 || record.response.status === 304) return 'revalidated'
  if (record.response.fromDiskCache) return 'disk-cache'
  if (record.servedFromCache) return 'memory-cache'
  if (record.finish?.encodedDataLength > 0) return 'network-transfer'
  return 'unknown'
}

function verifyCache(trial, prime, requests, beforeClick, scenario, minimal) {
  const cacheLookup = trial.timeline.find(event => event.name === 'resource:lookup')?.details.outcome
  const matching = requests.filter(record => record.url === trial.modelUrl && record.method !== 'OPTIONS')
  const before = matching.filter(record => record.sequence <= beforeClick)
  const during = matching.filter(record => record.sequence > beforeClick)
  const source = during.length === 1 ? delivery(during[0]) : during.length ? 'ambiguous' : 'none'
  const freshStage = trial.timeline.some(event => event.name === 'stage:start')
    && (!prime || prime.timeline.some(event => event.name === 'stage:dispose') || scenario === 'C')
  const sameDocument = prime && prime.timeOriginMs === trial.timeOriginMs
  const decodedPrime = prime?.timeline.some(event => event.name === 'parse:end')
  const parsed = trial.timeline.some(event => event.name === 'parse:end')
  const cold = !before.length && source === 'network-transfer' && (minimal || (cacheLookup === 'miss' && parsed && freshStage))
  const verified = !trial.serviceWorkerControlled && ({
    A: cold && !trial.priorAttempts.length,
    B: cold && sameDocument && decodedPrime && prime.modelUrl !== trial.modelUrl,
    C: cacheLookup === 'miss' && freshStage && !sameDocument && decodedPrime && prime?.modelUrl === trial.modelUrl
      && parsed && ['memory-cache', 'disk-cache'].includes(source),
    D: cacheLookup === 'decoded' && freshStage && sameDocument && decodedPrime && prime.modelUrl === trial.modelUrl && !during.length,
    alias: cacheLookup === 'decoded' && freshStage && sameDocument && decodedPrime && prime.modelUrl === trial.modelUrl && !during.length
      && prime.instrument === 'violin' && trial.instrument === 'viola',
  })[scenario]
  return { verified: Boolean(verified), cacheLookup, source, before, during, freshStage, sameDocument, prime }
}

async function verifyVisual(page, evaluate, output) {
  const canvas = "document.querySelector('.instrument-explore canvas')"
  const clip = await evaluate(`(() => {
    const canvas = ${canvas}
    const rect = canvas.getBoundingClientRect()
    const x = Math.max(0, Math.ceil(rect.left)), y = Math.max(0, Math.ceil(rect.top))
    return { x, y, width: Math.floor(Math.min(innerWidth, rect.right) - x),
      height: Math.floor(Math.min(innerHeight, rect.bottom) - y), scale: 1 }
  })()`)
  const capture = async () => Buffer.from((await page.send('Page.captureScreenshot', { format: 'png', clip })).result.data, 'base64')
  const visible = await capture()
  const observedByMs = await evaluate('performance.now()')
  await evaluate(`${canvas}.style.visibility = 'hidden'`)
  let hidden
  try { hidden = await capture() } finally { await evaluate(`${canvas}.style.visibility = ''`) }
  const pixels = png => sharp(png).removeAlpha().raw().toBuffer()
  const [a, b] = await Promise.all([pixels(visible), pixels(hidden)])
  let changed = 0
  for (let i = 0; i < a.length; i += 3) {
    if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 18) changed++
  }
  await Promise.all([writeFile(output + '-visible.png', visible), writeFile(output + '-hidden.png', hidden)])
  return { status: changed >= a.length / 3 * 0.001 ? 'pixels-verified' : 'insufficient-difference',
    changedPixels: changed, sampledPixels: a.length / 3, captureBase: output, observedByMs, appearanceTimeMs: null }
}

async function captureTrace(browser, rpc, output, run) {
  let complete
  const completed = new Promise(resolve => { complete = resolve })
  const listener = ({ data }) => {
    const event = JSON.parse(data)
    if (event.method === 'Tracing.tracingComplete') complete(event.params)
  }
  browser.socket.addEventListener('message', listener)
  try {
    await rpc(browser, 'Tracing.start', {
      categories: 'devtools.timeline,blink.user_timing,toplevel,v8.execute',
      transferMode: 'ReturnAsStream',
    })
    let result
    try {
      result = await run()
    } finally {
      await rpc(browser, 'Tracing.end')
    }
    let timer
    const { stream, dataLossOccurred } = await Promise.race([
      completed,
      new Promise((_, reject) => { timer = setTimeout(() => reject(Error('Trace stream timed out')), 10000) }),
    ]).finally(() => clearTimeout(timer))
    if (dataLossOccurred || !stream) throw Error('Incomplete Chromium trace')
    const chunks = []
    try {
      for (;;) {
        const { data, base64Encoded, eof } = await rpc(browser, 'IO.read', { handle: stream, size: 1024 * 1024 })
        chunks.push(Buffer.from(data, base64Encoded ? 'base64' : 'utf8'))
        if (eof) break
      }
    } finally {
      await rpc(browser, 'IO.close', { handle: stream })
    }
    await writeFile(output, gzipSync(Buffer.concat(chunks)))
    return { ...result, trace: output }
  } finally {
    browser.socket.removeEventListener('message', listener)
  }
}

async function runTrial(settings, specification, connect, wait, source, metadata) {
  const { target, scenario, kind, repetition } = specification
  const profile = await mkdtemp(join(tmpdir(), 'atlas-model-profile-'))
  let child, browser, page, exit, launchError
  let trial = { schemaVersion: 1, ...metadata, ...specification, applicationOrigin: new URL(settings.url).origin,
    build: settings.build, playback: settings.playback,
    outcome: 'incomplete', totalMs: null, visual: { status: 'not-run' }, unavailable: {} }
  let readNetwork, evaluatePage
  try {
    const software = settings.renderer === 'software'
    const args = [
      '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--user-data-dir=' + profile,
      '--window-size=' + settings.width + ',' + settings.height,
      ...(software ? ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : []), 'about:blank',
    ]
    trial.browserLaunchArgs = args
    trial.profile = { newlyCreated: true }
    child = spawn(settings.chrome, args, { stdio: 'ignore' })
    child.on('error', error => { launchError = error })
    exit = new Promise(resolve => child.once('close', resolve))
    const until = async (probe, message, timeout = settings.timeout) => {
      const deadline = Date.now() + timeout
      while (Date.now() < deadline) {
        const result = await probe()
        if (result) return result
        await wait(100)
      }
      throw Error(message)
    }
    const debuggerAddress = await until(async () => {
      if (launchError || child.exitCode !== null) throw launchError ?? Error('Chromium exited before opening CDP')
      return readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => null)
    }, 'Chromium did not open CDP', 15000)
    const [port, path] = debuggerAddress.trim().split('\n')
    browser = await connect(`ws://127.0.0.1:${port}${path}`)
    const rpc = async (session, method, params) => {
      let timer
      const response = await Promise.race([
        session.send(method, params),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(Error(`${method} timed out`)), settings.timeout)
        }),
      ]).finally(() => clearTimeout(timer))
      if (response.error) throw Error(`${method}: ${response.error.message}`)
      return response.result
    }
    const [version, system] = await Promise.all([rpc(browser, 'Browser.getVersion'), rpc(browser, 'SystemInfo.getInfo')])
    trial.browser = { product: version.product, userAgent: version.userAgent, gpu: system.gpu }
    const gpu = system.gpu.auxAttributes ?? {}
    const renderer = String(gpu.glRenderer ?? system.gpu.devices?.[0]?.deviceString ?? '')
    trial.renderingBackend = /swiftshader|llvmpipe|software/i.test(renderer) ? 'software'
      : renderer && system.gpu.featureStatus?.webgl === 'enabled' ? 'hardware' : 'unverified'
    if (trial.renderingBackend !== settings.renderer) throw Error(`Expected ${settings.renderer} WebGL, observed ${trial.renderingBackend} (${renderer})`)
    const tabs = await fetch(`http://127.0.0.1:${port}/json/list`).then(response => response.json())
    page = await connect(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl)
    const command = (method, params) => rpc(page, method, params)
    const evaluate = async expression => {
      const response = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
      if (response.exceptionDetails) throw Error(response.exceptionDetails.exception?.description ?? 'Page evaluation failed')
      return response.result.value
    }
    evaluatePage = evaluate
    readNetwork = observeNetwork(page)
    await command('Network.enable')
    await command('Page.enable')
    await command('Page.bringToFront')
    await command('Emulation.setDeviceMetricsOverride', {
      width: settings.width, height: settings.height, deviceScaleFactor: settings.dpr, mobile: false,
    })
    await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: settings.motion }] })
    if (settings.cpu !== 1) await command('Emulation.setCPUThrottlingRate', { rate: settings.cpu })
    if (settings.latency || settings.download || settings.upload) {
      await command('Network.emulateNetworkConditions', {
        offline: false, latency: settings.latency, downloadThroughput: settings.download || -1,
        uploadThroughput: settings.upload || -1,
      })
    }
    await command('Page.addScriptToEvaluateOnNewDocument', {
      source: (settings.minimal === 'on' ? 'globalThis.__atlasModelBenchmarkMinimal = true;\n' : '') + source,
    })
    let lastDocument
    const click = async (selector, beforePress) => {
      const point = await until(() => evaluate(`(() => {
        for (const button of document.querySelectorAll(${JSON.stringify(selector)})) {
          if (button.closest('[inert]') || button.disabled) continue
          const rect = button.getBoundingClientRect()
          const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2
          if (button.contains(document.elementFromPoint(x, y))) return { x, y }
        }
        return null
      })()`), 'Action did not become clickable within timeout')
      beforePress?.()
      await command('Input.dispatchMouseEvent', { ...point, type: 'mousePressed', button: 'left', clickCount: 1 })
      await command('Input.dispatchMouseEvent', { ...point, type: 'mouseReleased', button: 'left', clickCount: 1 })
    }
    const map = async (route, reload) => {
      const previousLabel = !reload && scenario === 'B' ? await evaluate(
        `document.querySelector(${JSON.stringify(exploreSelector)})?.getAttribute('aria-label')`) : undefined
      const pathname = '/' + route
      const playing = settings.playback === 'playing'
      if (reload) {
        await command('Page.navigate', { url: new URL(playing ? '/' : pathname, settings.url).href })
      }
      if (reload && playing) {
        const previousOrigin = lastDocument
        await until(() => evaluate(`performance.timeOrigin !== ${previousOrigin ?? 'null'} &&
          location.pathname === '/' && Boolean(document.querySelector('.conductor-invitation:not([inert]) button'))`).catch(() => false),
        'Conductor playback action unavailable')
        await click('.conductor-invitation:not([inert]) button')
        await until(() => evaluate(playingExpression), 'Playback did not start within timeout')
      }
      if (!reload || playing) {
        await evaluate(`history.pushState(null, '', ${JSON.stringify(pathname)}); dispatchEvent(new PopStateEvent('popstate'))`)
      }
      await until(() => evaluate(`(${!reload} || performance.timeOrigin !== ${lastDocument ?? 'null'}) &&
        location.pathname === ${JSON.stringify(pathname)} &&
        Boolean(document.querySelector('.production-orchestra-map canvas')) &&
        [...document.querySelectorAll(${JSON.stringify(exploreSelector)})].some(button => !button.closest('[inert]') && (!${JSON.stringify(Boolean(previousLabel))} ||
          button.getAttribute('aria-label') !== ${JSON.stringify(previousLabel ?? '')}))`).catch(() => false),
      'Map Explore action unavailable within timeout')
      lastDocument = await evaluate('performance.timeOrigin')
    }
    const collect = () => evaluate('atlasModelBenchmark.exportTrial()')
    const explore = async () => {
      const oldId = await evaluate('atlasModelBenchmark.requestId')
      let beforeClick
      await click(exploreSelector, () => { beforeClick = Math.max(0, ...readNetwork().map(entry => entry.sequence)) })
      await until(() => evaluate(`atlasModelBenchmark.requestId !== ${JSON.stringify(oldId)} &&
        Boolean(atlasModelBenchmark.terminal)`), 'Explore failed to settle within timeout')
      return { result: await collect(), beforeClick }
    }
    let prime
    if (scenario !== 'A') {
      const primeTarget = scenario === 'B' ? (/(violin|viola)$/.test(target) ? 'brass/trombone' : 'strings/violin')
        : scenario === 'alias' ? 'strings/violin' : target
      await map(primeTarget, true)
      const primed = await explore()
      prime = primed.result
      if (prime.outcome !== 'ready') throw Error('Cache prime failed: ' + JSON.stringify(prime.timeline.at(-2)))
      await click('.atlas-miniature-return')
      await until(() => evaluate(`!document.querySelector('.instrument-explore canvas') &&
        !document.querySelector('[data-exploring]')`), 'Map return did not dispose Inspector')
      prime = await collect()
      prime.assetVersion = readNetwork().find(entry => entry.url === prime.modelUrl)?.response?.headers
    }
    await map(target, scenario === 'A' || scenario === 'C')
    if (settings.startup !== 'off') {
      await until(() => evaluate('Number.isFinite(atlasStartupBenchmark.export().interactive)'), 'Startup readiness mark did not arrive')
      trial.startup = await evaluate('atlasStartupBenchmark.export()')
      trial.startup.noModel = trial.startup.noModel &&
        (scenario !== 'A' || !readNetwork().some(record => /\.glb(?:$|\?)/i.test(record.url)))
      if (!trial.startup.noModel) throw Error('A model request or renderer preceded startup readiness')
      if (settings.startup === 'only') {
        await until(() => evaluate(`atlasStartupBenchmark.export().events.some(e =>
          e.name === 'startup:audio-ready' || e.name === 'startup:audio-error')`), 'Startup audio did not settle')
        trial.startupFinal = await evaluate('atlasStartupBenchmark.export()')
        return { ...trial, outcome: 'ready', totalMs: trial.startup.interactive, consistent: true }
      }
    }
    if (settings.sharedready === 'on') {
      await until(() => evaluate(`atlasStartupBenchmark.export().events.some(e =>
        e.name === 'startup:environment-ready')`), 'Shared studio preparation did not settle before Explore')
    }
    if (settings.exploredelay) await wait(settings.exploredelay)
    const playbackPosition = "Number(document.querySelector('.atlas-transport:not([inert]) input[type=range]')?.value)"
    const playing = settings.playback === 'playing'
    const positionBefore = playing ? await evaluate(playbackPosition) : undefined
    const playbackBefore = await evaluate(playingExpression)
    trial.playbackBefore = playbackBefore
    if (playbackBefore !== (settings.playback === 'playing')) throw Error('Requested playback state was not observed')
    if (kind === 'diagnostic') {
      await evaluate('atlasModelResponsiveness.start()')
      if (settings.lifecycle !== 'on') await wait(750)
    }
    const { result, beforeClick, trace } = settings.trace === 'on'
      ? await captureTrace(browser, rpc, join(settings.output, `${scenario}-${target.replace('/', '-')}-${repetition}.trace.json.gz`), explore)
      : await explore()
    if (trace) trial.trace = trace
    trial = { ...trial, ...result }
    if (kind === 'diagnostic') trial.responsiveness = await evaluate('atlasModelResponsiveness.export()')
    trial.playbackAfter = await evaluate(playingExpression)
    if (playing && settings.lifecycle === 'on' && trial.outcome === 'ready') {
      const afterReveal = await evaluate(playbackPosition)
      await click('.atlas-miniature-return')
      await until(() => evaluate("!document.querySelector('.instrument-explore canvas')"), 'Playback companion did not return')
      const afterReturn = await evaluate(playbackPosition)
      const playingAfterReturn = await evaluate(playingExpression)
      await click('.atlas-transport:not([inert]) button[aria-label=Pause]')
      await until(() => evaluate(`!${playingExpression}`), 'Pause control did not respond')
      await click('.atlas-transport:not([inert]) button[aria-label=Play]')
      await until(() => evaluate(playingExpression), 'Play control did not respond')
      trial.playbackContinuity = { before: positionBefore, afterReveal, afterReturn, playingAfterReturn,
        controlsResponded: true, advanced: afterReveal > positionBefore && afterReturn > afterReveal }
    }
    if (kind === 'visual') {
      trial.presentation = await evaluate(`({
        path: location.pathname,
        miniature: Boolean(document.querySelector('.atlas-miniature-return')),
        caption: document.querySelector('.map-composition-content[data-caption-phase="explore"] h1')?.textContent,
        alert: document.querySelector('.atlas-explore-recovery')?.textContent
      })`)
    }
    if (settings.startup !== 'off') trial.startupFinal = await evaluate('atlasStartupBenchmark.export()')
    trial.cache = verifyCache(trial, prime, readNetwork(), beforeClick, scenario, settings.minimal === 'on')
    const headers = trial.cache.during[0]?.response?.headers
      ?? (prime?.modelUrl === trial.modelUrl ? prime?.assetVersion : undefined)
    const versionHeaders = Object.entries(headers ?? {}).filter(([name]) => /^(etag|last-modified)$/i.test(name))
    if (versionHeaders.length) trial.assetVersion = Object.fromEntries(versionHeaders)
    else trial.unavailable.assetVersion = 'No ETag or Last-Modified available for this asset'
    if (kind === 'visual' && trial.outcome === 'ready' && settings.environmenthash) {
      const url = trial.environmentResources?.[0]?.name
      if (!url) throw Error('No atlas response to verify')
      trial.environmentChecksum = await evaluate(`(async () => {
        const response = await fetch(${JSON.stringify(url)}, { cache: 'no-store' })
        const bytes = await response.arrayBuffer()
        const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
        const entries = performance.getEntriesByName(response.url)
        const transfer = entries.at(-1)?.toJSON()
        return { sha256: Array.from(hash, byte => byte.toString(16).padStart(2, '0')).join(''),
          bodyBytes: bytes.byteLength, encoding: response.headers.get('Content-Encoding'), transfer }
      })()`)
      if (trial.environmentChecksum.sha256 !== settings.environmenthash || trial.environmentChecksum.encoding !== 'br') {
        throw Error('The HTTP Brotli response does not match the baked atlas')
      }
    }
    if (kind === 'visual' && trial.outcome === 'ready') {
      trial.visual = await verifyVisual(page, evaluate, join(settings.output, `${scenario}-${target.replace('/', '-')}-${repetition}`))
    }
    if (settings.disposal === 'on' && trial.outcome === 'ready') {
      await click('.atlas-miniature-return')
      await until(() => evaluate(`!document.querySelector('.instrument-explore canvas') &&
        atlasModelBenchmark.exportTrial().timeline.some(e => e.name === 'stage:dispose')`), 'Stage did not dispose on return')
      trial.disposeVerified = true
    }
    trial.consistent = Number.isFinite(trial.totalMs) && trial.totalMs >= 0
      && trial.timeline.every((event, index, list) => index === 0 || event.timeMs >= list[index - 1].timeMs)
      && trial.playbackBefore === trial.playbackAfter
      && (settings.minimal === 'on' || ['explore:accepted', 'stage:start', 'resource:lookup', 'shader:end',
        'render:return', 'frame:ready', 'public:ready', 'reveal:settled']
        .every((name, index, order) => trial.timeline.findIndex(event => event.name === name)
          > (index ? trial.timeline.findIndex(event => event.name === order[index - 1]) : -1)))
  } catch (error) {
    trial.error = String(error)
    trial.outcome = /timeout|within/.test(trial.error) ? 'timeout' : 'error'
    if (evaluatePage) {
      trial.partial = await evaluatePage('window.atlasModelBenchmark?.exportTrial()').catch(() => null)
      if (kind === 'diagnostic') {
        trial.responsiveness = await evaluatePage('window.atlasModelResponsiveness?.export()').catch(() => null)
      }
    }
  } finally {
    trial.network = readNetwork?.().filter(entry => entry.type === 'Document' || entry.type === 'Script' ||
      /\/__asset-experiment\/[bc]\/session$/.test(entry.url) || /\.glb(?:$|\?)/i.test(entry.url))
    page?.socket.close()
    if (browser) {
      browser.socket.send(JSON.stringify({ id: 99999, method: 'Browser.close' }))
      browser.socket.close()
    }
    if (exit) {
      try {
        await Promise.race([exit, wait(2000)])
        if (child.exitCode === null && child.signalCode === null) child.kill()
        await exit
      } finally { await rm(profile, { recursive: true, force: true }) }
    } else await rm(profile, { recursive: true, force: true })
  }
  return trial
}

export async function runModelPerformance({ connect, wait }) {
  const settings = options()
  const observer = await readFile(new URL('./model-benchmark-observer.js', import.meta.url), 'utf8')
  const responsiveness = settings.mode === 'diagnostic'
    ? await readFile(new URL('./model-benchmark-responsiveness.js', import.meta.url), 'utf8') + ';\n'
    : ''
  const pins = settings.pins ? JSON.parse(await readFile(settings.pins, 'utf8')).targets : undefined
  if (pins) {
    const targets = settings.scenarios.includes('alias') ? [...settings.targets, 'strings/violin'] : settings.targets
    const supported = settings.lifecycle === 'on' ? ['A', 'B', 'D', 'alias'] : ['A']
    if (settings.minimal === 'on' || settings.scenarios.some(value => !supported.includes(value))
        || targets.some(target => !pins[target]?.sha256 || !pins[target]?.etag)) {
      throw Error('Pinned trials require an ETag and SHA-256 per model and supported lifecycle instrumentation')
    }
  }
  const lifecycle = settings.lifecycle === 'on'
    ? `globalThis.__atlasModelBenchmarkLifecycle = true; globalThis.__atlasModelBenchmarkCompactImports = ${settings.mode === 'timing' && settings.trace !== 'on'}; globalThis.__atlasModelBenchmarkTrace = ${settings.trace === 'on'};\n`
    : ''
  const startupSource = settings.startup === 'off' ? '' :
    `globalThis.__atlasStartupFrames = ${settings.mode === 'diagnostic'};\n` +
    await readFile(new URL('./startup-benchmark-observer.js', import.meta.url), 'utf8') + ';\n'
  const source = startupSource + lifecycle + (settings.audio === 'synthetic'
    ? 'globalThis.__atlasSyntheticAudio = true;\n' + await readFile(new URL('./fixtures/silent-production-audio.js', import.meta.url), 'utf8') + ';\n' + responsiveness + observer
    : responsiveness + observer)
  await mkdir(settings.output, { recursive: true })
  const metadata = {
    revision: settings.revision !== 'local' ? settings.revision : execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
    revisionSource: settings.revision === 'local' ? 'runner checkout' : 'operator supplied',
    dirtyCheckout: Boolean(execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trim()),
    settings,
    hardware: { cpu: cpus()[0]?.model, logicalCpus: cpus().length, memoryBytes: totalmem(), arch: arch() },
    os: { platform: platform(), release: release() },
  }
  const trials = []
  const persist = () => writeFile(join(settings.output, 'trials.json'), JSON.stringify({ schemaVersion: 1, trials }, null, 2) + '\n')
  const plan = orderedTrials(settings)
  if (settings.visual === 'on' && settings.mode === 'timing') {
    for (const target of settings.targets) plan.push({ target, scenario: 'A', repetition: 1, kind: 'visual' })
  }
  await writeFile(join(settings.output, 'plan.json'), JSON.stringify({ ...metadata, plan }, null, 2) + '\n')
  const verifyEnvironment = trial => {
    if (settings.environment === 'any') return true
    const timeline = trial.timeline ?? []
    const time = name => timeline.find(event => event.name === name)?.timeMs
    const resources = trial.environmentResources ?? []
    if (settings.environment === 'procedural') {
      return Number.isFinite(time('studio-pmrem:end')) && resources.length === 0
    }
    const source = timeline.find(event => event.name === 'environment:acquire')?.details.source
    const assigned = time('environment:assigned')
    const validAssignment = source && assigned <= time('shader:start') && !timeline.some(event =>
      ['environment:fallback', 'studio-pmrem:start'].includes(event.name))
    if (['B', 'D', 'alias'].includes(trial.scenario) || (settings.startup === 'entry' && source !== 'fetch')) {
      const reused = source === 'decoded' || (settings.startup === 'entry' && source === 'pending')
      return Boolean(validAssignment && reused && resources.length === 1 &&
        resources[0].startTime < time('explore:accepted') && !Number.isFinite(time('environment:fetch-start')))
    }
    const prepared = trial.startupFinal?.events.some(event => event.name === 'startup:feature-start')
    return Boolean(!prepared && validAssignment && source === 'fetch' && resources.length === 1 &&
      resources[0].startTime >= time('explore:accepted') && resources[0].transferSize > 0 &&
      time('environment:decode-end') <= assigned)
  }
  const successful = trial => settings.startup === 'only'
    ? trial.outcome === 'ready' && trial.startup?.noModel && trial.consistent
    : trial.outcome === 'ready' && trial.cache?.verified && trial.consistent
    && (settings.disposal !== 'on' || trial.disposeVerified)
    && (!pins || trial.assetIdentity?.verified) && verifyEnvironment(trial) && (trial.kind !== 'visual' || trial.visual.status === 'pixels-verified')
    && (trial.kind !== 'diagnostic' || trial.responsiveness?.frames.length > 1)
  const record = async (specification, attempt) => {
    const trial = await runTrial(settings, { ...specification, attempt }, connect, wait, source, metadata)
    if (pins && trial.outcome === 'ready' && settings.startup !== 'only') {
      const sharedModel = trial.scenario === 'alias'
      const expected = pins[sharedModel ? 'strings/violin' : trial.target]
      const identityTimeline = ['D', 'alias'].includes(trial.scenario) ? trial.cache.prime?.timeline : trial.timeline
      const bytes = identityTimeline?.find(event => event.name === 'fetch:body')?.details.bytes
      const etag = Object.entries(trial.assetVersion ?? {}).find(([name]) => name.toLowerCase() === 'etag')?.[1]
      trial.assetIdentity = { expected, observed: { instrument: trial.instrument, url: trial.modelUrl, bytes, etag },
        verified: trial.instrument === (sharedModel ? 'viola' : expected.instrument) && trial.modelUrl === expected.url &&
          bytes === expected.bytes && etag === expected.etag }
    }
    if (settings.environment !== 'any') trial.environmentVerified = verifyEnvironment(trial)
    if (!successful(trial)) {
      const timeline = trial.timeline ?? trial.partial?.timeline ?? []
      const modelNetwork = trial.network?.filter(entry => /\.glb(?:$|\?)/i.test(entry.url))
      const appFailure = timeline.some(event => ['public:error', 'model:error'].includes(event.name))
      trial.failure = trial.assetIdentity?.verified === false ? 'asset-identity'
        : modelNetwork?.some(entry => entry.error || entry.response?.status >= 400) ? 'delivery'
          : appFailure ? 'application'
            : trial.outcome === 'ready' && trial.kind === 'visual' && trial.visual.status === 'insufficient-difference'
              ? 'presentation'
              : timeline.some(event => event.name === 'explore:accepted' && (trial.scenario !== 'B' || trial.target.endsWith('/' + event.instrument))) && trial.outcome === 'timeout' ? 'unresolved-timeout'
                : 'infrastructure'
    }
    trials.push(trial)
    await persist()
    console.log(specification.kind, specification.scenario, specification.target, specification.repetition,
      attempt, trial.failure ?? trial.outcome, trial.cache?.source ?? trial.error ?? 'no cache evidence', trial.totalMs ?? '')
    return trial
  }
  for (const specification of plan) {
    for (let attempt = 1; attempt <= settings.retries + 1; attempt++) {
      const trial = await record(specification, attempt)
      if (trial.failure === 'asset-identity') throw Error(`Pinned asset identity mismatch for ${trial.target}; stopping`)
      if (!['infrastructure', 'delivery'].includes(trial.failure)) break
    }
  }
  for (const trial of trials.filter(trial => trial.kind === 'timing')) {
    const companion = trials.find(candidate => candidate.kind === 'visual' && candidate.target === trial.target)
    if (companion) trial.visual = { ...companion.visual, companionRequestId: companion.requestId, companionScenario: companion.scenario }
  }
  await persist()
  const lines = ['# Inspector benchmark', '',
    `Build: ${settings.build}. Renderer requested: ${settings.renderer}. Playback: ${settings.playback}.`, '',
    '| Scenario | Target | Samples | Valid | Failed or unverified | Median ms | Min ms | Max ms | Range ms |',
    '|---|---|---:|---:|---:|---:|---:|---:|---:|']
  for (const scenario of settings.scenarios) {
    for (const target of scenario === 'alias' ? ['strings/viola'] : settings.targets) {
      const group = trials.filter(trial => trial.kind === settings.mode && trial.scenario === scenario && trial.target === target)
      const times = group.filter(successful).map(trial => trial.totalMs).sort((a, b) => a - b)
      const count = times.length
      const median = count ? (times[Math.floor((count - 1) / 2)] + times[Math.floor(count / 2)]) / 2 : undefined
      const number = value => Number.isFinite(value) ? value.toFixed(1) : '—'
      lines.push(`| ${scenario} | ${target} | ${group.length} | ${count} | ${group.length - count} | ${number(median)} | ${number(times[0])} | ${number(times.at(-1))} | ${number(times.at(-1) - times[0])} |`)
    }
  }
  lines.push('', '## Companion visual validation', '')
  for (const trial of trials.filter(trial => trial.kind === 'visual')) {
    lines.push(`- ${trial.target} · ${trial.visual.status}${trial.visual.changedPixels ? ` (${trial.visual.changedPixels} pixels)` : ''}`)
  }
  if (settings.visual === 'off' && settings.mode === 'timing') lines.push('Visual companions disabled.')
  await writeFile(join(settings.output, 'summary.md'), lines.join('\n') + '\n')
  const complete = plan.every(entry => trials.some(trial => trial.target === entry.target &&
    trial.scenario === entry.scenario && trial.repetition === entry.repetition && trial.kind === entry.kind && successful(trial)))
  if (!complete) process.exitCode = 1
}
