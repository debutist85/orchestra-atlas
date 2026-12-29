import { spawn, execFileSync } from 'node:child_process'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir, cpus, arch, platform, release, totalmem } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'

const exploreSelector = '.map-composition-content[data-caption-phase="map"] button[data-caption-action][aria-label^="Explore "]'
const playingExpression = "Boolean(document.querySelector('.atlas-transport:not([inert]) button[aria-label=Pause]'))"

const defaults = {
  url: 'http://127.0.0.1:4174', targets: 'strings/violin,brass/trombone', scenarios: 'A,B,C,D,alias',
  repetitions: 1, width: 1200, height: 800, dpr: 1, motion: 'no-preference', playback: 'paused',
  audio: 'application', cpu: 1, latency: 0, download: 0, upload: 0, renderer: 'hardware', visual: 'on', minimal: 'off',
  build: 'production', revision: 'local', output: '/tmp/atlas-model-benchmark', timeout: 90000,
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
  for (const key of ['repetitions', 'width', 'height', 'timeout']) {
    if (!Number.isInteger(settings[key]) || settings[key] < 1) throw Error(`Invalid --${key}`)
  }
  if (settings.dpr <= 0 || settings.cpu < 1) throw Error('Invalid DPR or CPU multiplier')
  const base = new URL(settings.url)
  if (!['http:', 'https:'].includes(base.protocol) || base.pathname !== '/' || base.search || base.hash
      || base.username || base.password) throw Error('--url must be an HTTP(S) application origin')
  for (const [key, values] of Object.entries({
    renderer: ['hardware', 'software'], visual: ['on', 'off'], minimal: ['on', 'off'],
    playback: ['paused', 'playing'], audio: ['application', 'synthetic'], motion: ['reduce', 'no-preference'], build: ['production', 'development'],
  })) {
    if (!values.includes(settings[key])) throw Error(`Invalid --${key}`)
  }
  settings.scenarios = settings.scenarios.split(',')
  settings.targets = settings.targets.split(',')
  if (settings.scenarios.some(value => !['A', 'B', 'C', 'D', 'alias'].includes(value))) throw Error('Invalid scenario')
  if (settings.targets.some(value => !/^[\w-]+\/[\w-]+$/.test(value))) throw Error('Use family/instrument target paths')
  if (settings.minimal === 'on' && settings.scenarios.some(value => value !== 'A')) throw Error('Minimal comparison requires scenario A')
  return settings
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
        wallTime: params.wallTime, loaderId: params.loaderId, type: params.type,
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
  const matching = requests.filter(record => record.url === trial.modelUrl)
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
    child = spawn(settings.chrome, [
      '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--user-data-dir=' + profile,
      '--window-size=' + settings.width + ',' + settings.height,
      ...(software ? ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : []), 'about:blank',
    ], { stdio: 'ignore' })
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
        [...document.querySelectorAll(${JSON.stringify(exploreSelector)})].some(button => !button.closest('[inert]'))`).catch(() => false),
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
    const playbackBefore = await evaluate(playingExpression)
    trial.playbackBefore = playbackBefore
    if (playbackBefore !== (settings.playback === 'playing')) throw Error('Requested playback state was not observed')
    const { result, beforeClick } = await explore()
    trial = { ...trial, ...result }
    trial.playbackAfter = await evaluate(playingExpression)
    trial.cache = verifyCache(trial, prime, readNetwork(), beforeClick, scenario, settings.minimal === 'on')
    const headers = trial.cache.during[0]?.response?.headers
      ?? (prime?.modelUrl === trial.modelUrl ? prime?.assetVersion : undefined)
    const versionHeaders = Object.entries(headers ?? {}).filter(([name]) => /^(etag|last-modified)$/i.test(name))
    if (versionHeaders.length) trial.assetVersion = Object.fromEntries(versionHeaders)
    else trial.unavailable.assetVersion = 'No ETag or Last-Modified available for this asset'
    if (kind === 'visual' && trial.outcome === 'ready') {
      trial.visual = await verifyVisual(page, evaluate, join(settings.output, `${scenario}-${target.replace('/', '-')}-${repetition}`))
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
    if (evaluatePage) trial.partial = await evaluatePage('window.atlasModelBenchmark?.exportTrial()').catch(() => null)
  } finally {
    trial.network = readNetwork?.().filter(entry => entry.type === 'Document' || entry.type === 'Script' ||
      /\.glb(?:$|\?)/i.test(entry.url))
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
  const source = settings.audio === 'synthetic'
    ? 'globalThis.__atlasSyntheticAudio = true;\n' + await readFile(new URL('./fixtures/silent-production-audio.js', import.meta.url), 'utf8') + ';\n' + observer
    : observer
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
  const record = async specification => {
    const trial = await runTrial(settings, specification, connect, wait, source, metadata)
    trials.push(trial)
    await persist()
    console.log(specification.kind, specification.scenario, specification.target, trial.outcome,
      trial.cache?.source ?? trial.error ?? 'no cache evidence', trial.totalMs ?? '')
  }
  for (const scenario of settings.scenarios) {
    for (const target of scenario === 'alias' ? ['strings/viola'] : settings.targets) {
      for (let repetition = 1; repetition <= settings.repetitions; repetition++) {
        await record({ target, scenario, repetition, kind: 'timing' })
      }
    }
  }
  if (settings.visual === 'on') {
    for (const target of settings.targets) await record({ target, scenario: 'A', repetition: 1, kind: 'visual' })
  }
  for (const trial of trials.filter(trial => trial.kind === 'timing')) {
    const companion = trials.find(candidate => candidate.kind === 'visual' && candidate.target === trial.target)
    if (companion) trial.visual = { ...companion.visual, companionRequestId: companion.requestId, companionScenario: companion.scenario }
  }
  await persist()
  const successful = trial => trial.outcome === 'ready' && trial.cache?.verified && trial.consistent
  const lines = ['# Inspector benchmark', '',
    `Build: ${settings.build}. Renderer requested: ${settings.renderer}. Playback: ${settings.playback}.`, '',
    '| Scenario | Target | Samples | Valid | Failed or unverified | Median ms | Min ms | Max ms | Range ms |',
    '|---|---|---:|---:|---:|---:|---:|---:|---:|']
  for (const scenario of settings.scenarios) {
    for (const target of scenario === 'alias' ? ['strings/viola'] : settings.targets) {
      const group = trials.filter(trial => trial.kind === 'timing' && trial.scenario === scenario && trial.target === target)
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
  if (settings.visual === 'off') lines.push('Visual companions disabled.')
  await writeFile(join(settings.output, 'summary.md'), lines.join('\n') + '\n')
  if (trials.some(trial => !successful(trial) || (trial.kind === 'visual' && trial.visual.status !== 'pixels-verified'))) process.exitCode = 1
}
