// Run npm run dev -- --host 127.0.0.1 --port 4174 before this browser regression.
// The regression reuses an automation browser when available and closes its own page. Set
// CHROME_BIN when Chrome is not installed at the default macOS path.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds))
let child, directory, browser, page, targetId
const productionIsolation = process.argv.includes('--production-isolation')
const stage45DevRoutes = process.argv.includes('--stage-45-dev-routes')
const captionChoreography = process.argv.includes('--caption-choreography')
const captionFailure = process.argv.includes('--caption-load-failure')
const captionTween = process.argv.includes('--inspector-caption-tween')
const inspectorCanvasBack = process.argv.includes('--inspector-canvas-back')
const inspectorHotkeys = process.argv.includes('--inspector-hotkeys')
const inspectorPosition = process.argv.includes('--inspector-model-position')
const hotspotEditorSmoke = process.argv.includes('--hotspot-editor-smoke')
const artDirectionExport = process.argv.includes('--art-direction-export')
const unifiedCalibration = process.argv.includes('--unified-calibration')
const hotspotComposition = process.argv.includes('--hotspot-composition')
const simplifiedHotspots = process.argv.includes('--simplified-hotspots')
const inspectorSymmetry = process.argv.includes('--inspector-symmetry')
const stage65Inspector = process.argv.includes('--stage-65-inspector')
const stageFiveInspector = process.argv.includes('--stage-five-inspector')
const stageFourAudio = process.argv.includes('--stage-four-audio')
const stageThreeAudio = process.argv.includes('--stage-three-audio')
const stageTwoModule = process.argv.includes('--stage-two-module')
const stageTwoBaseline = process.argv.includes('--stage-two-baseline')
const exploreTransition = process.argv.includes('--explore-transition')
const phaseOne = process.argv.includes('--phase-one')
const artworkMotion = process.argv.includes('--artwork-motion')
const captionEntry = process.argv.includes('--caption-entry')
const hitRegions = process.argv.includes('--hit-regions')
const generatedArtwork = process.argv.includes('--generated-artwork')
const illustrationLoading = process.argv.includes('--illustration-loading')
const navigationPerformance = process.argv.includes('--navigation-performance')
const percussionTitles = process.argv.includes('--percussion-titles')
const orchestraCamera = process.argv.includes('--orchestra-camera')
const portraitCentering = process.argv.includes('--portrait-centering')
const portraitFraming = process.argv.includes('--portrait-framing')
const adaptiveFraming = process.argv.includes('--adaptive-framing')
const adaptiveFramingEditor = process.argv.includes('--adaptive-framing-editor')
const hoverCorona = process.argv.includes('--hover-corona')
const illumination = process.argv.includes('--musical-illumination')
const musicalBloom = process.argv.includes('--musical-bloom')
const ensembleOverflow = process.argv.includes('--ensemble-overflow')
const ensembleSpatial = process.argv.includes('--ensemble-spatial')
const ensembleReveal = process.argv.includes('--ensemble-reveal')
const ensembleIllumination = process.argv.includes('--ensemble-illumination')
const ensembleGestures = process.argv.includes('--ensemble-gestures')
const compactEnsemble = process.argv.includes('--compact-ensemble')
const landscapeSymmetry = process.argv.includes('--landscape-symmetry')
const landscapeFraming = process.argv.includes('--landscape-framing')

function connect(url) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url)
    const pending = new Map()
    let id = 0
    const send = (method, params = {}) => new Promise(done => {
      const key = ++id
      pending.set(key, done)
      socket.send(JSON.stringify({ id: key, method, params }))
    })
    socket.addEventListener('open', () => resolve({ socket, send }), { once: true })
    socket.addEventListener('error', reject, { once: true })
    socket.addEventListener('close', () => {
      for (const done of pending.values()) done({ error: { message: 'CDP connection closed' } })
      pending.clear()
    })
    socket.addEventListener('message', event => {
      const message = JSON.parse(event.data)
      pending.get(message.id)?.(message)
      pending.delete(message.id)
    })
  })
}

if (process.argv.includes('--model-performance')) {
  const { runModelPerformance } = await import('./model-performance-browser.mjs')
  await runModelPerformance({ connect, wait })
} else try {
  const endpoint = 'http://127.0.0.1:9224'
  const browserVersion = () => fetch(endpoint + '/json/version').then(response => response.json()).catch(() => null)
  let version = await browserVersion()
  if (!version) {
    directory = await mkdtemp(join(tmpdir(), 'orchestra-composition-'))
    const executable = process.env.CHROME_BIN ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    child = spawn(executable, ['--headless=new', '--hide-scrollbars', '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader', '--remote-debugging-port=9224', '--user-data-dir=' + directory, 'about:blank'], { stdio: 'ignore' })
    for (let attempt = 0; attempt < 50 && !version; attempt++) {
      await wait(100)
      version = await browserVersion()
    }
  }
  if (!version) throw Error('Automation browser unavailable')
  browser = await connect(version.webSocketDebuggerUrl)
  const productionMap = stageTwoModule || stageTwoBaseline || exploreTransition || phaseOne || artworkMotion || captionEntry || hitRegions || illustrationLoading || navigationPerformance || percussionTitles || orchestraCamera || portraitFraming || landscapeFraming
  const url = hoverCorona || illumination || musicalBloom || ensembleIllumination || ensembleOverflow || ensembleSpatial || ensembleReveal || ensembleGestures || compactEnsemble || artDirectionExport || productionIsolation || hotspotEditorSmoke || unifiedCalibration || hotspotComposition || simplifiedHotspots || inspectorPosition || landscapeSymmetry || inspectorSymmetry || captionFailure || captionChoreography || portraitCentering || adaptiveFramingEditor || adaptiveFraming || inspectorCanvasBack || captionTween || inspectorHotkeys || stage65Inspector || stageFiveInspector || exploreTransition || stage45DevRoutes || stageFourAudio || illustrationLoading || generatedArtwork ? 'about:blank'
    : stageThreeAudio ? 'http://127.0.0.1:4174/?audio-engine'
      : stageTwoModule ? 'http://127.0.0.1:4174/?standalone-map'
      : productionMap ? 'http://127.0.0.1:4174/' : 'http://127.0.0.1:4174/?composition-preview'
  const created = await browser.send('Target.createTarget', { url })
  targetId = created.result.targetId
  let info
  for (let attempt = 0; attempt < 30 && !info; attempt++) {
    await wait(100)
    const targets = await fetch(endpoint + '/json').then(response => response.json())
    info = targets.find(target => target.id === targetId)
  }
  if (!info) throw Error('Composition preview tab unavailable')
  page = await connect(info.webSocketDebuggerUrl)
  const evaluate = async expression => {
    const { result, error } = await page.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (!result) throw Error(error?.message ?? 'Chromium evaluation returned no result')
    if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description)
    return result.result.value
  }
  await page.send('Page.enable')
  await page.send('Page.bringToFront')
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })

  const until = async (expression, message) => {
    for (let attempt = 0; attempt < (stage65Inspector || stageFourAudio || inspectorHotkeys || captionTween || captionChoreography || inspectorSymmetry || inspectorPosition || simplifiedHotspots || hotspotComposition || unifiedCalibration || hotspotEditorSmoke || artDirectionExport || productionIsolation ? 250 : 75); attempt++) {
      const value = await evaluate(expression).catch(error => {
        if (stage65Inspector && /context|navigat/i.test(error.message)) return undefined
        throw error
      })
      if (value) return value
      await wait(100)
    }
    throw Error(message)
  }

  const installAudioFixture = (failManifest = false, route = null) => page.send('Page.addScriptToEvaluateOnNewDocument', { source: `
      (() => {
      if (${JSON.stringify(route)} !== null && location.pathname !== ${JSON.stringify(route)}) return
      window.fixtureClock = 0
      window.fixtureSources = []
      window.fixtureContexts = []
      window.fixtureFailManifest = ${failManifest}
      window.fixtureDelayedVisual = ${failManifest}
      const parameter = () => ({ value: 1, setTargetAtTime() {}, cancelAndHoldAtTime() {},
        cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {} })
      const node = () => ({ gain: parameter(), connect() {}, disconnect() {}, stop() { this.stopped = true },
        start() { window.fixtureSources.push(this) } })
      window.AudioContext = class {
        constructor() { window.fixtureContexts.push(this) }
        get currentTime() {
          return window.fixtureClock + (window.fixtureLiveAt === undefined ? 0 : (performance.now() - window.fixtureLiveAt) / 1000)
        }
        outputLatency = .1
        sampleRate = 48000
        destination = node()
        resume() { return Promise.resolve() }
        close() { this.closed = true; return Promise.resolve() }
        createGain() { return node() }
        createDynamicsCompressor() {
          return Object.assign(node(), Object.fromEntries(['threshold', 'knee', 'ratio', 'attack', 'release'].map(key => [key, parameter()])))
        }
        createBufferSource() { return node() }
        async decodeAudioData(bytes) { return { id: new TextDecoder().decode(bytes), length: 720000, numberOfChannels: 2 } }
      }
      const fetchNative = window.fetch
      window.fetch = (input, options) => {
        const path = new URL(input, location.href).pathname
        const localPath = path.startsWith('/__media/') ? path.slice(8) : path
        if (path.endsWith('.runtime.json') && !path.endsWith('.gain.runtime.json') && window.fixtureDelayedVisual) {
          return new Promise(resolve => {
            window.fixtureReleaseVisual = () => resolve(fetchNative(localPath, options))
          })
        }
        if (path.includes('/activity/') && path.endsWith('.json')) return fetchNative(localPath, options)
        if (path.endsWith('/stems/chunks/manifest.json') && window.fixtureFailManifest) {
          return Promise.resolve(new Response('Fixture manifest unavailable', { status: 404 }))
        }
        if (path.endsWith('/stems/chunks/manifest.json')) {
          const manifest = Response.json({
          version: 1, excerptId: 'beethoven-7th-2nd', duration: 90, chunkDuration: 15, chunkCount: 6,
          stems: ${failManifest ? JSON.stringify(['full_orchestra', 'strings', 'brass', 'cello', 'contrabass', 'horn']) : JSON.stringify(['full_orchestra', 'cello'])},
          })
          if (window.fixtureHoldManifest) return new Promise(resolve => {
            window.fixtureContinueManifest = () => resolve(manifest)
          })
          return Promise.resolve(manifest)
        }
        if (path.endsWith('.m4a')) return Promise.resolve(new Response(path, { headers: { 'content-type': 'audio/mp4' } }))
        return fetchNative(input, options)
      }
      })()
    ` })

  const goTo = path => evaluate(`history.pushState(null, '', '${path}'); window.dispatchEvent(new PopStateEvent('popstate'))`)
  const contentSizing = title => until(`(() => {
    const section = document.querySelector('.map-composition-content');
    const heading = section?.querySelector('h1');
    if (heading?.textContent !== ${JSON.stringify(title)}) return null;
    return [parseFloat(getComputedStyle(heading).fontSize),
      section.querySelector('.circular-action').getBoundingClientRect().width];
  })()`, `Content sizing unavailable for ${title}`)

  if (generatedArtwork) {
    const viewport = (width, height) => page.send('Emulation.setDeviceMetricsOverride', {
      width, height, deviceScaleFactor: 1, mobile: false,
    })
    await viewport(390, 844)
    const origin = process.env.ATLAS_PREVIEW_URL ?? 'http://127.0.0.1:4174'
    await page.send('Page.navigate', { url: origin + '/strings/violin' })
    const artwork = variant => until(`(() => {
      const image = document.querySelector('.production-orchestra-artwork__figure:not([hidden]) img');
      if (!image?.naturalWidth || !image.src.includes('/assets/images/generated/violin-${variant}.')) return null;
      return { width: image.naturalWidth, filter: getComputedStyle(image).filter };
    })()`, `Generated violin ${variant} did not render`)
    const small = await artwork('small')
    await viewport(1200, 1800)
    const large = await artwork('large')
    assert.ok(large.width > small.width)
    assert.equal(small.filter, 'none')
    assert.equal(large.filter, 'none')
    await viewport(390, 844)
    assert.deepEqual(await artwork('small'), small)
    await page.send('Network.enable')
    await page.send('Network.setBlockedURLs', { urls: ['*/assets/images/generated/violin-*'] })
    await page.send('Page.reload', { ignoreCache: true })
    await until(`(() => {
      const image = document.querySelector('.production-orchestra-artwork__figure:not([hidden]) img');
      return Boolean(image?.naturalWidth && image.src.includes('/assets/images/generated/neutral/violin')
        && getComputedStyle(image).filter !== 'none');
    })()`, 'Neutral violin with SVG tint did not render after the R2 artwork failed')
    for (const [route, source] of [
      ['/percussion', '/assets/images/generated/neutral/percussions'],
      ['/percussion/timpani', '/assets/images/generated/timpani-'],
    ]) {
      await goTo(route)
      await until(`(() => {
        const image = document.querySelector('.production-orchestra-artwork__figure:not([hidden]) img');
        return Boolean(image?.naturalWidth && image.src.includes(${JSON.stringify(source)})
          && getComputedStyle(image).filter === 'none');
      })()`, `Expected illustration did not render for ${route}`)
    }
    console.log('Passed responsive baked tint, neutral fallback, Percussion, and Timpani artwork.')
  } else if (adaptiveFramingEditor) {
    const origin = process.env.ATLAS_PREVIEW_URL ?? 'http://127.0.0.1:4174'
    const press = key => evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', { key: '${key}' }))`)
    const guide = "document.querySelector('.production-orchestra-map__guides')"
    const horn = { zoom: .409, x: .532, y: .679 }
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `
      const count = Number(new URL(location.href).searchParams.get('entries'))
      const groups = [
        ...['strings', 'woodwinds', 'brass', 'percussion', 'pitched-percussions', 'unpitched-percussions', 'other']
          .map(familyId => ({ level: 'family', familyId })),
        ...['violin', 'viola', 'cello', 'contrabass', 'harp']
          .map(instrumentId => ({ level: 'instrument', familyId: 'strings', instrumentId })),
      ]
      localStorage.setItem('orchestra-atlas.personal-ensemble', JSON.stringify((count === 19 ? groups.slice(5).filter(group => !['doubleBass', 'tuba', 'bassoon', 'piano'].includes(group.instrumentId)) : groups.slice(0, count)).map(group => ({group, muted: false}))))
      localStorage.setItem('orchestra-atlas.camera-calibration.v1', JSON.stringify({ orchestra: {}, families: {},
        instruments: { horn: { landscape: { camera: ${JSON.stringify(horn)} } } } }))
    ` })
    for (const count of [1, 4, 12]) {
      await page.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
      await page.send('Page.navigate', { url: origin + '/brass/horn?entries=' + count })
      await until(`Boolean(document.querySelector('.production-map-ensemble li') &&
        document.querySelector('.production-orchestra-map__canvas canvas') &&
        document.querySelector('.production-map-content h1')?.textContent === 'Horn')`, 'Pinned Horn view did not mount')
      await press('d')
      await until(`JSON.parse(${guide}.dataset.adaptive ?? 'null')?.valid`, 'Landscape caption with pinned ensemble did not fit').catch(async error => {
        throw new Error(`${error.message}: ${JSON.stringify(await evaluate(`({ guide: ${guide}?.dataset.adaptive, focus: ${guide}?.dataset.focus })`))}`)
      })
      const saved = await evaluate("localStorage.getItem('orchestra-atlas.camera-calibration.v1')")
      await press('c')
      await until(`JSON.parse(${guide}.dataset.adaptive ?? 'null')?.raw`, 'Calibration did not show the raw pose')
      await press('e')
      const exported = await until(`document.querySelector('[aria-label="Exported camera JSON"]')?.value`, 'Calibration export unavailable')
      const { zoom, x, y } = JSON.parse(exported).instruments.horn.landscape.camera
      assert.deepEqual({ zoom, x, y }, horn)
      await press('c')
      await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: false })
      await until(`${guide}.getAttribute('viewBox') === '0 0 390 844' &&
        JSON.parse(${guide}.dataset.adaptive ?? 'null')?.valid`, 'Portrait caption with pinned ensemble did not fit')
      const portrait = await evaluate(`JSON.parse(${guide}.dataset.portraitFraming)`)
      assert.ok(Math.abs(portrait.upper - portrait.lower) < .15, 'Pinned ensemble should keep the portrait frame centered')
      assert.equal(await evaluate("localStorage.getItem('orchestra-atlas.camera-calibration.v1')"), saved)
      if (count === 12) assert.ok(await evaluate(`(() => {
        const list = document.querySelector('.atlas-ensemble-list')
        return list.scrollWidth > list.clientWidth
      })()`), 'The many-entry fixture should overflow the portrait panel')
    }
    console.log('Passed pinned and overflowing ensemble framing, raw calibration export, orientation change, and draft preservation.')
  } else if (adaptiveFraming) {
    const { writeFile, mkdir } = await import('node:fs/promises')
    const origin = process.env.ATLAS_PREVIEW_URL ?? 'http://127.0.0.1:4174'
    const output = process.env.ATLAS_FRAMING_CAPTURE
    const baseline = process.env.ATLAS_FRAMING_BASELINE === '1'
    if (output) await mkdir(output, { recursive: true })
    const storage = 'orchestra-atlas.camera-calibration.v1'
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `
      localStorage.setItem('${storage}', JSON.stringify({ orchestra: {}, families: {}, instruments: {
        horn: { landscape: { camera: { zoom: .409, x: .532, y: .679 } } }
      } }))
    ` })
    const matrix = [[1024, 768], [1180, 820], [1280, 800], [1440, 900], [1920, 1080], [2560, 1080], [844, 390], [640, 480],
      [768, 1024], [820, 1180], [390, 844], [390, 740], [360, 640]]
    const measurement = `(() => {
      const guides = document.querySelector('.production-orchestra-map__guides')
      const host = document.querySelector('.production-map-content')
      const caption = host?.firstElementChild
      if (!guides?.dataset.focus || !caption || !guides.querySelector('[data-protected-bounds]').hasAttribute('d')) return
      const [viewport, frame, safe, nodes] = [...guides.querySelectorAll('rect')].map(rect =>
        ['x', 'y', 'width', 'height'].map(attribute => Number(rect.getAttribute(attribute))))
      const { x, y, width, height } = caption.getBoundingClientRect()
      return { viewport, frame, safe, nodes, caption: [x, y, width, height],
        visible: getComputedStyle(host).visibility === 'visible',
        warning: guides.querySelector('[data-framing-constraint]').textContent,
        adaptive: guides.dataset.adaptive && JSON.parse(guides.dataset.adaptive) }
    })()`
    const results = []
    const resize = (width, height) => page.send('Emulation.setDeviceMetricsOverride', {
      width, height, deviceScaleFactor: width <= 390 ? 2 : 1, mobile: false,
    })
    for (const [instrument, path] of [['horn', '/brass/horn'], ['contrabass', '/strings/contrabass'], ['trombone', '/brass/trombone']]) {
      await resize(1024, 768)
      await page.send('Page.navigate', { url: origin + path })
      await until(`Boolean(document.querySelector('.production-orchestra-map__canvas canvas'))`, 'Map unavailable')
      await evaluate("window.dispatchEvent(new KeyboardEvent('keydown', { key: 'd' }))")
      const saved = await evaluate(`localStorage.getItem('${storage}')`)
      const settle = async (width, height) => {
        await resize(width, height)
        await until(`${measurement}?.viewport[2] === ${width - 1} && ${measurement}?.viewport[3] === ${height - 1}`, 'Framing viewport did not settle')
        await wait(140)
        return evaluate(measurement)
      }
      const sizes = baseline ? [[1024, 768], [1440, 900]] : matrix
      for (const [width, height] of sizes) {
        const rendered = await settle(width, height)
        results.push({ instrument, width, height, ...rendered })
        if (!baseline) {
          const [sx, sy, sw, sh] = rendered.safe
          const [cx, cy, cw, ch] = rendered.caption
          assert.ok(rendered.visible && cx >= sx - .2 && cy >= sy - .2 &&
            cx + cw <= sx + sw + .2 && cy + ch <= sy + sh + .2, JSON.stringify(results.at(-1)))
          assert.ok(rendered.adaptive && rendered.adaptive.cameraCorrection === 0)
          if (rendered.adaptive.valid) {
            assert.ok(!rendered.warning, JSON.stringify(results.at(-1)))
            const { nodes: n } = rendered.adaptive
            assert.ok(cx + cw <= n.x + .2 || n.x + n.width <= cx + .2 ||
              cy + ch <= n.y + .2 || n.y + n.height <= cy + .2, 'Caption should clear the protected nodes')
          } else {
            assert.ok(rendered.warning && instrument !== 'horn', JSON.stringify(results.at(-1)))
          }
        }
        if (output && (width === 1024 || width === 1440)) {
          const capture = await page.send('Page.captureScreenshot', { format: 'png' })
          await writeFile(join(output, `${instrument}-${width}x${height}.png`), Buffer.from(capture.result.data, 'base64'))
        }
      }
      if (!baseline && instrument === 'horn') {
        const first = await settle(1024, 768)
        for (let step = 1; step <= 16; step++) {
          const sample = await settle(1024 + step * 26, 768 + Math.round(step * 8.25))
          assert.ok(sample.adaptive?.valid, JSON.stringify(sample))
        }
        const again = await settle(1024, 768)
        assert.ok(again.caption.every((value, i) => Math.abs(value - first.caption[i]) < .2))
      }
      assert.equal(await evaluate(`localStorage.getItem('${storage}')`), saved)
    }
    if (output) {
      await page.send('Page.navigate', { url: origin + '/brass/horn' })
      await until("Boolean(document.querySelector('.production-orchestra-map__canvas canvas'))", 'Map unavailable')
      await evaluate("window.dispatchEvent(new KeyboardEvent('keydown', { key: 'c' }))")
      for (const [width, height] of [[1024, 768], [1440, 900]]) {
        await resize(width, height)
        await until(`${measurement}?.viewport[2] === ${width - 1} && ${measurement}?.viewport[3] === ${height - 1}`, 'Raw calibration viewport did not settle')
        await wait(140)
        results.push({ instrument: 'horn', rawCalibration: true, width, height, ...await evaluate(measurement) })
        const capture = await page.send('Page.captureScreenshot', { format: 'png' })
        await writeFile(join(output, `horn-raw-${width}x${height}.png`), Buffer.from(capture.result.data, 'base64'))
      }
    }
    if (output) await writeFile(join(output, 'measurements.json'), JSON.stringify(results, null, 2) + '\n')
    console.log(JSON.stringify(results))
  } else if (hoverCorona) {
    const { mkdir, writeFile } = await import('node:fs/promises')
    const output = process.env.ATLAS_BLOOM_CAPTURE
    if (output) await mkdir(output, { recursive: true })
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false })
    await page.send('Page.navigate', { url: 'http://127.0.0.1:4174/tests/fixtures/production-map.html' })
    await until('Boolean(window.mapFixture?.renderActivity)', 'Map fixture unavailable')
    await evaluate('window.mapFixture.renderActivity([])')
    await until("document.querySelector('.production-orchestra-map__canvas canvas')?.width >= 1000", 'Map canvas unavailable')
    const mouse = (x, y) => page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
    for (const [label, target, instrument, point] of [
      ['orchestra', { level: 'orchestra' }, 'cello', [811, 539]],
      ['strings', { level: 'family', familyId: 'strings' }, 'cello', [859, 313]],
      ['cello', { level: 'instrument', familyId: 'strings', instrumentId: 'cello' }, 'cello', [728, 386]],
      ['timpani', { level: 'instrument', familyId: 'percussion', instrumentId: 'timpani' }, 'timpani', [502, 414]],
    ]) {
      await evaluate(`window.mapFixture.navigate(${JSON.stringify(target)})`)
      await wait(1800)
      for (const [state, intensity] of [['rest', 0], ['maximum', 1]]) {
        await mouse(25, 750)
        await evaluate(`(() => {
          const tracks = window.mapFixture.activity
          tracks.clear()
          tracks.set('${instrument}', { active: ${intensity > 0}, intensity: ${intensity}, attack: 0 })
        })()`)
        await wait(650)
        await mouse(...point)
        await wait(500)
        if (output) {
          const frame = await page.send('Page.captureScreenshot', { format: 'png' })
          await writeFile(join(output, label + '-' + state + '.png'), Buffer.from(frame.result.data, 'base64'))
        }
      }
    }
    console.log('Captured hover at rest and maximum activity at all three Map depths.')
  } else if (illumination) {
    const { mkdir, writeFile } = await import('node:fs/promises')
    const origin = process.env.ATLAS_PREVIEW_URL ?? 'http://127.0.0.1:4174'
    const output = process.env.ATLAS_BLOOM_CAPTURE
    const legacy = process.env.ATLAS_LEGACY_HOVER === '1'
    if (output) await mkdir(output, { recursive: true })
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false })
    await page.send('Page.navigate', { url: origin + '/tests/fixtures/production-map.html' })
    await until('Boolean(window.mapFixture?.renderActivity)', 'Map fixture unavailable')
    await evaluate('window.mapFixture.renderActivity([])')
    await until("document.querySelector('.production-orchestra-map__canvas canvas')?.width >= 1000", 'Map canvas unavailable')
    const mouse = (x, y) => page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
    const palette = !legacy && process.env.ATLAS_ILLUMINATION_PALETTE === '1'
    for (const [label, target, point] of palette ? [] : [
      ['orchestra', { level: 'orchestra' }, [811, 539]],
      ['strings', { level: 'family', familyId: 'strings' }, [859, 313]],
      ['cello', { level: 'instrument', familyId: 'strings', instrumentId: 'cello' }, [728, 386]],
    ]) {
      await mouse(25, 750)
      await evaluate(`window.mapFixture.navigate(${JSON.stringify(target)})`)
      await wait(2100)
      for (const [level, value] of legacy
        ? [['legacy-hover', 0]]
        : [['rest', 0], ['low', .15], ['medium', .5], ['strong', .75], ['maximum', 1], ['maximum-hover', 1]]) {
        await evaluate(`(() => {
          const tracks = window.mapFixture.activity
          tracks.clear()
          tracks.set('cello', { active: ${value > 0}, intensity: ${value}, attack: 0 })
        })()`)
        if (level.endsWith('hover')) await mouse(...point)
        await wait(950)
        if (output) {
          const frame = await page.send('Page.captureScreenshot', { format: 'png' })
          await writeFile(join(output, label + '-' + level + '.png'), Buffer.from(frame.result.data, 'base64'))
        }
      }
    }
    if (palette) {
      const instrumentIds = await evaluate(`import('/src/domain/orchestra.ts').then(
        ({ instrumentCatalog }) => instrumentCatalog.map(group => group.instrument),
      )`)
      const settings = await evaluate(`import('/src/modules/orchestra-map/activity-visualization/config.ts').then(
        ({ liquidOrbConfig }) => ({ ...liquidOrbConfig.filled }),
      )`)
      const baseline = { bloomStrength: .096, musicBloomBoost: .25, musicCoreBoost: 1.75, bloomResponse: .84, coreResponse: .86 }
      const top = { bloomStrength: .06, musicBloomBoost: .50, musicCoreBoost: 3, bloomResponse: 1.2, coreResponse: 1.2 }
      for (const [label, target] of [
        ['orchestra', { level: 'orchestra' }],
        ['strings', { level: 'family', familyId: 'strings' }],
        ['cello', { level: 'instrument', familyId: 'strings', instrumentId: 'cello' }],
        ['timpani', { level: 'instrument', familyId: 'percussion', instrumentId: 'timpani' }],
      ]) {
        await mouse(25, 750)
        await evaluate(`window.mapFixture.navigate(${JSON.stringify(target)})`)
        await wait(2100)
        const variants = process.env.ATLAS_ILLUMINATION_FINAL_ONLY === '1'
          ? [['calibrated', settings]] : [['baseline', baseline], ['upper-bound', top], ['calibrated', settings]]
        for (const [variant, values] of variants) {
          await evaluate(`import('/src/modules/orchestra-map/activity-visualization/config.ts').then(
            ({ liquidOrbConfig }) => Object.assign(liquidOrbConfig.filled, ${JSON.stringify(values)}),
          )`)
          for (const [level, value] of [['rest', 0], ['low', .15], ['medium', .5], ['strong', .75], ['maximum', 1]]) {
            await evaluate(`(() => {
              const tracks = window.mapFixture.activity
              tracks.clear()
              for (const id of ${JSON.stringify(instrumentIds)}) tracks.set(id, { active: ${value > 0}, intensity: ${value}, attack: 0 })
            })()`)
            await wait(1100)
            if (output) {
              await mkdir(join(output, variant), { recursive: true })
              const frame = await page.send('Page.captureScreenshot', { format: 'png' })
              await writeFile(join(output, variant, label + '-' + level + '.png'), Buffer.from(frame.result.data, 'base64'))
            }
          }
        }
      }
      console.log('Captured the full palette at five intensities.')
    }
    if (!palette) console.log(legacy ? 'Captured the legacy hover reference at all three depths.'
      : 'Captured rest, low, medium, maximum, and combined hover at all three depths.')
  } else if (musicalBloom) {
    const { mkdir, writeFile } = await import('node:fs/promises')
    const origin = process.env.ATLAS_PREVIEW_URL ?? 'http://127.0.0.1:4174'
    const output = process.env.ATLAS_BLOOM_CAPTURE
    if (output) await mkdir(output, { recursive: true })
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false })
    await page.send('Page.navigate', { url: origin + '/tests/fixtures/production-map.html' })
    await until('Boolean(window.mapFixture?.renderActivity)', 'Map fixture unavailable')
    await evaluate(`window.mapFixture.renderActivity(Object.entries({
      violin: .2, viola: .08, cello: .85, flute: .5, oboe: .12, bassoon: .7, horn: .8, trumpet: .25, timpani: .55,
    }).map(([id, intensity]) => [id, { active: true, intensity, attack: 0 }]))`)
    await until("document.querySelector('.production-orchestra-map__canvas canvas')?.width >= 1000", 'Map canvas unavailable')
    const captures = []
    const sampleCadence = milliseconds => evaluate(`(async () => {
      const fixture = window.mapFixture, before = fixture.samples, start = performance.now()
      await new Promise(resolve => setTimeout(resolve, ${milliseconds}))
      return { ms: performance.now() - start, samples: fixture.samples - before }
    })()`)
    const screenshot = async label => {
      const frame = await page.send('Page.captureScreenshot', { format: 'png' })
      const bytes = Buffer.from(frame.result.data, 'base64')
      if (output && label) await writeFile(join(output, label + '.png'), bytes)
      return bytes
    }
    const capture = async (label, selection) => {
      await evaluate(`window.mapFixture.navigate(${JSON.stringify(selection)})`)
      const transition = await sampleCadence(650)
      await wait(1000)
      const steady = await sampleCadence(600)
      captures.push({ label, transition, steady })
      if (output) await screenshot(label)
    }
    await capture('orchestra', { level: 'orchestra' })
    if (!process.env.ATLAS_BLOOM_BASELINE) {
      // Last pointer sample wins when moving quickly between two families.
      for (const [x, y] of [[811, 539], [580, 312], [811, 539], [580, 312]]) {
        await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
      }
      await wait(400)
      for (const [x, y] of [[811, 539], [580, 312], [24, 755]]) {
        await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
      }
    }
    await capture('strings', { level: 'family', familyId: 'strings' })
    await capture('cello', { level: 'instrument', familyId: 'strings', instrumentId: 'cello' })
    if (!process.env.ATLAS_BLOOM_BASELINE) {
      // The fixed 1280 × 800 fixture places the upper Cello node here.
      // Compare only its neighborhood so canvas chrome cannot affect the test.
      const whites = async label => {
        const pixels = await sharp(await screenshot(label))
          .extract({ left: 694, top: 352, width: 68, height: 68 }).removeAlpha().raw().toBuffer()
        let count = 0
        for (let i = 0; i < pixels.length; i += 3) {
          if (pixels[i] > 110 && pixels[i + 1] > 105 && pixels[i + 2] > 105) count++
        }
        return count
      }
      const clear = await whites(undefined)
      await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 728, y: 386 })
      await wait(450)
      const hovered = await whites('cello-hover-playing')
      assert.ok(hovered > clear + 8, `Desktop hover did not outline the active Cello node: ${clear}, ${hovered}`)
      await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 24, y: 755 })
      await wait(450)
      assert.ok(await whites(undefined) < hovered, 'The hover outline remained after pointer exit')
      await evaluate('window.mapFixture.playing = false; window.mapFixture.activity.clear()')
      await wait(600)
      const paused = await whites('cello-paused')
      await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 728, y: 386 })
      await wait(450)
      const pausedHover = await whites('cello-hover-paused')
      assert.ok(pausedHover > paused + 8, 'The outline is unavailable during pause')
      await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 728, y: 386 }] })
      await page.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
      await wait(450)
      assert.ok(await whites(undefined) < pausedHover, 'Touch left a persistent hover outline')
      await evaluate('window.mapFixture.playing = true; window.mapFixture.activity.set("cello", { active: true, intensity: .85 })')
      await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 24, y: 755 })
    }

    await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false })
    await capture('cello-portrait', { level: 'instrument', familyId: 'strings', instrumentId: 'cello' })
    await evaluate('window.mapFixture.playing = false; window.mapFixture.activity.clear()')
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
    await wait(950)
    const settled = await evaluate(`(async () => {
      const before = window.mapFixture.samples
      await new Promise(resolve => setTimeout(resolve, 400))
      return window.mapFixture.samples - before
    })()`)
    assert.equal(settled, 0, 'Stationary map continues sampling after pause')
    if (output) await writeFile(join(output, 'measurements.json'), JSON.stringify({ captures, settled }, null, 2) + '\n')
    if (!process.env.ATLAS_BLOOM_BASELINE) {
      await installAudioFixture()
      await page.send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false })
      await page.send('Page.navigate', { url: origin + '/dev/liquid-orb' })
      await until("Boolean(document.querySelector('[aria-label=\"Orb preview\"] canvas'))", 'Orb calibration did not render')
      await evaluate(`(() => {
        const source = document.querySelector('option[value="manual"]').parentElement
        source.value = 'manual'
        source.dispatchEvent(new Event('change', { bubbles: true }))
        const preset = document.querySelector('option[value="playing"]').parentElement
        preset.value = 'playing'
        preset.dispatchEvent(new Event('change', { bubbles: true }))
        document.querySelector('[aria-label="Hover outline controls"] input[type="checkbox"]').click()
      })()`)
      await until("Boolean(document.querySelector('[aria-label=\"Manual intensity\"]'))", 'Manual bloom calibration did not activate')
      await wait(350)
      const clip = await evaluate(`(() => {
        const { x, y, width, height } = document.querySelector('[aria-label="Orb preview"] canvas').getBoundingClientRect()
        return { x: Math.ceil(x + width * .25), y: Math.ceil(y + height * .25),
          width: Math.floor(width * .5), height: Math.floor(height * .5), scale: 1 }
      })()`)
      const frame = await page.send('Page.captureScreenshot', { format: 'png', clip })
      const pixels = await sharp(Buffer.from(frame.result.data, 'base64')).removeAlpha().raw().toBuffer()
      let bluePixels = 0
      for (let i = 0; i < pixels.length; i += 3) {
        if (pixels[i + 2] > 170 && pixels[i + 2] > pixels[i] + 45) bluePixels++
      }
      assert.ok(bluePixels > 500, 'The calibration shader did not draw the colored disc')
      const preset = name => `[...document.querySelectorAll('button')].find(button => button.textContent.trim() === '${name}')`
      await evaluate(`${preset('Maximum musical intensity')}.click()`)
      await until("document.querySelector('[aria-label=\"Manual intensity\"]')?.value === '1'", 'Maximum illumination preset did not reach 100%')
      const legacyHover = preset('Legacy overview hover')
      await evaluate(`${legacyHover}.click()`)
      assert.equal(await evaluate(`${legacyHover}.getAttribute('aria-pressed')`), 'true')
      await evaluate(`${legacyHover}.click()`)
      console.log('Verified manual bloom and hover controls in the dev Orb study.')
    }
    console.log(JSON.stringify({ captures, settled }))
  } else if (ensembleOverflow) {
    await page.send('Emulation.setDeviceMetricsOverride', { width: 640, height: 480, deviceScaleFactor: 1, mobile: false })
    await page.send('Page.navigate', { url: 'http://127.0.0.1:4174/tests/fixtures/production-map.html' })
    await until('Boolean(window.mapFixture)', 'Overflow fixture did not mount')
    await evaluate(`(async () => {
      const { createEnsembleController } = await import('/src/modules/orchestra-map/index.ts')
      const { instrumentMetadata } = await import('/src/domain/orchestra.ts')
      localStorage.removeItem('orchestra-atlas.personal-ensemble')
      const ensemble = createEnsembleController()
      window.overflowEnsemble = ensemble
      window.overflowPin = id => ensemble.setPinned({ level: 'instrument', instrumentId: id,
        familyId: instrumentMetadata(id).familyId }, true)
      mapFixture.renderEnsemble(ensemble)
    })()`)
    const list = "document.querySelector('.atlas-ensemble-list')"
    const overlay = "document.querySelector('.atlas-ensemble-overflow')"
    const flags = (leading, trailing) =>
      `Boolean(${overlay}) && ${overlay}.hasAttribute('data-leading-overflow') === ${leading}
        && ${overlay}.hasAttribute('data-trailing-overflow') === ${trailing}`
    const output = process.env.ATLAS_ENSEMBLE_OVERFLOW_CAPTURE
    for (const [orientation, axis, scroll, client] of [
      ['landscape', 'scrollTop', 'scrollHeight', 'clientHeight'],
      ['portrait', 'scrollLeft', 'scrollWidth', 'clientWidth'],
    ]) {
      await evaluate(`(() => {
        overflowEnsemble.clear()
        const map = document.querySelector('#map')
        map.dataset.orientation = '${orientation}'
        Object.assign(map.style, { width: '340px', height: '255px' })
      })()`)
      await until(`${list}?.children.length === 0 && ${flags(false, false)}`, 'Empty list displayed an indicator')
      await evaluate("overflowPin('cello')")
      await until(`${list}.children.length === 1 && ${flags(false, false)}`, 'A fitting list displayed an indicator')
      await evaluate("for (const id of ['flute','violin','horn','oboe','trumpet','viola','timpani','clarinet']) overflowPin(id)")
      await until(`${list}.children.length === 9 && ${list}.${axis} > 1
        && ${overlay}.hasAttribute('data-leading-overflow')
        && ${overlay}.hasAttribute('data-trailing-overflow') === (${list}.${scroll} - ${list}.${client} - ${list}.${axis} > 1)`,
      'Automatic reveal did not update overflow')
      for (const [fraction, leading, trailing, position] of [
        [0, false, true, 'beginning'], [.5, true, true, 'middle'], [1, true, false, 'end'],
      ]) {
        await evaluate(`${list}.${axis} = (${list}.${scroll} - ${list}.${client}) * ${fraction}`)
        await until(flags(leading, trailing), `Wrong ${orientation} ${position} overflow state`)
        assert.equal(await evaluate(`(() => {
          const edges = ${overlay}
          const a = edges.getBoundingClientRect(), b = ${list}.getBoundingClientRect()
          const controls = document.querySelector('.atlas-ensemble-controls').getBoundingClientRect()
          const horizontal = '${orientation}' === 'portrait'
          const overlapsControls = horizontal ? a.left < controls.right : a.top < controls.bottom
          return edges.inert && edges.getAttribute('aria-hidden') === 'true' &&
            getComputedStyle(edges).pointerEvents === 'none' && !overlapsControls &&
            getComputedStyle(edges, '::before').opacity === '${Number(leading)}' &&
            getComputedStyle(edges, '::after').opacity === '${Number(trailing)}' &&
            ['left', 'top', 'width', 'height'].every(key => Math.abs(a[key] - b[key]) <= 1)
        })()`), true, 'Indicators must match only the stationary entries viewport')
        if (output) {
          const { mkdir, writeFile } = await import('node:fs/promises')
          await mkdir(output, { recursive: true })
          const shot = await page.send('Page.captureScreenshot', { format: 'png' })
          await writeFile(join(output, orientation + '-' + position + '.png'), Buffer.from(shot.result.data, 'base64'))
        }
      }
    }
    await evaluate('overflowEnsemble.clear()')
    await until(`${list}.children.length === 0 && ${flags(false, false)}`, 'Clear left overflow indicators')
    console.log('Verified empty, fitting, automatic reveal, all scroll edges, viewport bounds, controls and orientation.')
  } else if (ensembleSpatial) {
    await page.send('Emulation.setDeviceMetricsOverride', { width: 720, height: 480, deviceScaleFactor: 1, mobile: false })
    await page.send('Page.navigate', { url: 'http://127.0.0.1:4174/tests/fixtures/production-map.html' })
    await until('Boolean(window.mapFixture)', 'Spatial fixture did not mount')
    await evaluate(`(async () => {
      const { createEnsembleController } = await import('/src/modules/orchestra-map/index.ts')
      const { instrumentMetadata } = await import('/src/domain/orchestra.ts')
      localStorage.removeItem('orchestra-atlas.personal-ensemble')
      const ensemble = createEnsembleController()
      window.spatialEnsemble = ensemble
      window.spatialPin = (instrumentId, pinned = true) => ensemble.setPinned({
        level: 'instrument', instrumentId, familyId: instrumentMetadata(instrumentId).familyId,
      }, pinned)
      mapFixture.renderEnsemble(ensemble)
    })()`)
    const list = "document.querySelector('.atlas-ensemble-list')"
    const active = "document.querySelector('[data-ensemble-family-motion]')"
    const path = id => `document.querySelector('[data-ensemble-entry="${id}"]')`
    const labels = () => evaluate(`[...${list}.querySelectorAll('button')].map(button => button.textContent.trim())`)
    const motion = reduce => page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reduce ? 'reduce' : 'no-preference' }] })
    const pin = (id, value = true) => evaluate(`spatialPin('${id}', ${value})`)
    const capture = async name => {
      const directory = process.env.ATLAS_ENSEMBLE_SPATIAL_CAPTURE
      if (!directory) return
      const { mkdir, writeFile } = await import('node:fs/promises')
      await mkdir(directory, { recursive: true })
      const shot = await page.send('Page.captureScreenshot', { format: 'png' })
      await writeFile(join(directory, name + '.png'), Buffer.from(shot.result.data, 'base64'))
    }
    const inspect = (orientation, incoming) => evaluate(`(() => {
      const layer = ${active}, button = ${path(incoming)}, list = ${list}
      const clip = layer.getBoundingClientRect(), viewport = list.getBoundingClientRect()
      const edges = layer.parentElement.querySelector('.atlas-ensemble-overflow')
      if (!edges || Number(getComputedStyle(edges).zIndex) <= Number(getComputedStyle(layer).zIndex))
        throw Error('Overflow indicators must layer above the family transformation')
      const seats = [...layer.querySelectorAll('[data-moving-seat]')]
      if (!layer.inert || layer.getAttribute('aria-hidden') !== 'true' || getComputedStyle(layer).overflow !== 'hidden')
        throw Error('Transformation layer is interactive or unclipped')
      if (Math.abs(clip.left - viewport.left) > 1 || Math.abs(clip.top - viewport.top) > 1 ||
          Math.abs(clip.width - viewport.width) > 1 || Math.abs(clip.height - viewport.height) > 1)
        throw Error('Transformation layer does not match the scroll viewport')
      if (getComputedStyle(button.querySelector('svg')).visibility !== 'hidden')
        throw Error('Destination displays a duplicate miniature')
      if (new Set(seats.map(seat => seat.dataset.movingSeat)).size !== seats.length)
        throw Error('A seat is represented twice')
      for (const halo of layer.querySelectorAll('[data-miniature-halo] circle')) {
        const id = halo.getAttribute('fill').slice(5, -1)
        if (!layer.contains(document.getElementById(id))) throw Error('Temporary gradient is unresolved')
      }
      return {orientation: '${orientation}', seats: seats.length, svgElements: layer.querySelectorAll('svg *').length}
    })()`)
    const profiles = []
    for (const orientation of ['landscape', 'portrait']) {
      await motion(true)
      await evaluate(`(() => { spatialEnsemble.clear(); const map = document.querySelector('#map');
        map.dataset.orientation = '${orientation}'; Object.assign(map.style, {width: '310px', height: '280px'});
        for (const id of ['horn','cello','trumpet','flute','trombone']) spatialPin(id) })()`)
      await until(`Boolean(${path('/brass/trombone')})`, 'Separated Brass entries never mounted')
      assert.deepEqual(await labels(), ['Horn', 'Cello', 'Trumpet', 'Flute', 'Trombone'])
      await motion(false)
      await capture(orientation + '-consolidation-before')
      await pin('tuba')
      await until(`Boolean(${active})`, 'Consolidation did not animate')
      assert.deepEqual(await labels(), ['Brass', 'Cello', 'Flute'])
      profiles.push(await inspect(orientation, '/brass'))
      await wait(150)
      await capture(orientation + '-consolidation-during')
      await until(`!${active}`, 'Consolidation resources were retained')
      await capture(orientation + '-consolidation-after')
      await capture(orientation + '-expansion-before')
      await pin('tuba', false)
      await until(`Boolean(${active})`, 'Expansion did not animate')
      assert.deepEqual(await labels(), ['Horn', 'Trumpet', 'Trombone', 'Cello', 'Flute'])
      profiles.push(await inspect(orientation, '/brass/horn'))
      await wait(150)
      await capture(orientation + '-expansion-during')
      await until(`!${active}`, 'Expansion resources were retained')
      await capture(orientation + '-expansion-after')
      await pin('tuba')
      await until(`Boolean(${active})`, 'Second consolidation did not start')
      await pin('tuba', false)
      await until(`Boolean(${active} && ${path('/brass/horn')})`, 'Latest transaction did not replace consolidation')
      await evaluate('spatialEnsemble.clear()')
      await until(`!${active} && !${list}.children.length`, 'Clear did not supersede the transformation')
      await until("!document.querySelector('.atlas-ensemble-layout-overlay')", 'Clear left temporary DOM')
      await motion(true)
      await evaluate("for (const id of ['horn','trumpet','trombone','tuba']) spatialPin(id)")
      await until(`Boolean(${path('/brass')})`, 'Reduced-motion family did not consolidate')
      assert.equal(await evaluate(`Boolean(${active})`), false)
    }
    console.log(JSON.stringify(profiles))
    console.log('Verified non-adjacent consolidation, viewport clipping, stable ordering, expansion, interruption, Clear and reduced motion.')
  } else if (ensembleReveal) {
    await page.send('Page.navigate', { url: 'http://127.0.0.1:4174/tests/fixtures/production-map.html' })
    await until('Boolean(window.mapFixture)', 'Embedded production Map did not mount')
    const list = "document.querySelector('.atlas-ensemble-list')"
    const motion = reduce => page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reduce ? 'reduce' : 'no-preference' }] })
    await evaluate(`(async () => {
      const fixture = window.mapFixture
      const { createEnsembleController } = await import('/src/modules/orchestra-map/index.ts')
      localStorage.removeItem('orchestra-atlas.personal-ensemble')
      const ensemble = createEnsembleController()
      const { instrumentMetadata } = await import('/src/domain/orchestra.ts')
      window.changeMember = (id, pinned) => {
        const instrument = instrumentMetadata(id)
        ensemble.setPinned(instrument ? { level: 'instrument', familyId: instrument.familyId, instrumentId: id }
          : { level: 'family', familyId: id }, pinned)
      }
      window.fixtureMembers = () => ensemble.getSelectedInstrumentIds()
      document.querySelector('#map').dataset.orientation = 'landscape'
      fixture.renderEnsemble(ensemble)
    })()`)
    await until(`Boolean(${list})`, 'Ensemble fixture did not mount')
    const set = (id, pinned = true) => evaluate(`window.changeMember('${id}', ${pinned})`)
    const member = id => `${list}.querySelector('[data-ensemble-entry$="/${id}"]')`
    const removeAll = () => evaluate(`for (const id of window.fixtureMembers()) window.changeMember(id, false)`)
    for (const [orientation, axis, extent] of [['landscape','scrollTop','height'], ['portrait','scrollLeft','width']]) {
      await motion(true)
      await removeAll()
      await evaluate(`Object.assign(document.querySelector('#map').style, { width: '240px', height: '170px' });
        document.querySelector('#map').dataset.orientation = '${orientation}'`)
      const controls = "document.querySelector('.atlas-ensemble-controls')"
      const setExtent = value => evaluate(`
        document.querySelector('#map').style.${extent} = (${value} + ${controls}.getBoundingClientRect().${extent}) + 'px'
        ${list}.${axis} = 0
      `)
      const offset = () => evaluate(`${list}.${axis}`)
      const fullyVisible = id => `(() => {
        const list = ${list}, entry = ${member(id)}
        if (!entry) return false
        const rect = list.getBoundingClientRect(), item = entry.getBoundingClientRect()
        const [start, end, viewStart, viewEnd] = '${axis}' === 'scrollTop'
          ? [item.top, item.bottom, rect.top, rect.bottom]
          : [item.left, item.right, rect.left, rect.right]
        return end - start > viewEnd - viewStart
          ? Math.abs(start - viewStart) <= 1
          : start >= viewStart - 1 && end <= viewEnd + 1
      })()`
      await set('horn')
      await until(fullyVisible('horn'), 'First entry was not visible')
      assert.equal(await offset(), 0, 'First visible addition must not scroll')
      await set('trumpet')
      await until(fullyVisible('trumpet'), 'Second entry did not reveal')
      const priorExtent = await evaluate(`(() => {
        const list = ${list}, entry = ${member('trumpet')}
        const rect = list.getBoundingClientRect(), item = entry.getBoundingClientRect()
        return '${axis}' === 'scrollTop' ? item.bottom - rect.top + list.scrollTop
          : item.right - rect.left + list.scrollLeft
      })()`)
      await setExtent(priorExtent + 22)
      await motion(false)
      await set('trombone')
      await until(fullyVisible('trombone'), 'Partially visible new entry did not reveal')
      await wait(380)
      const partial = await offset()
      assert.ok(partial > 0)
      await set('trombone')
      await wait(400)
      assert.equal(await offset(), partial, 'Idempotent add changed the scroll position')
      await removeAll()
      await set('percussion')
      await set('horn')
      await set('trumpet')
      await set('trombone')
      await until(`Boolean(${member('trombone')})`, 'Family fixture did not mount')
      await setExtent(92)
      assert.equal(await evaluate(fullyVisible('trombone')), false)
      await set('tuba')
      await until(fullyVisible('brass'), 'The offscreen consolidated family did not reveal').catch(async error => {
        const layout = await evaluate(`({orientation: document.querySelector('#map').dataset.orientation,
          scroll: ${list}.${axis}, limit: [${list}.scrollWidth, ${list}.scrollHeight],
          viewport: ${list}.getBoundingClientRect().toJSON(),
          brass: ${member('brass')}?.getBoundingClientRect().toJSON()})`)
        throw Error(error.message + ': ' + JSON.stringify(layout))
      })
      assert.ok(await offset() > 0)
      assert.equal(await evaluate(`Boolean(${member('tuba')})`), false)
      await set('flute')
      await set('cello')
      await until(fullyVisible('cello'), 'Consecutive additions did not reveal the latest target')
      assert.equal(await evaluate(`getComputedStyle(${list}).scrollbarWidth`), 'none')
      const interrupt = async (id, event) => {
        await evaluate(`${list}.${axis} = 0`)
        await set(id)
        await until(`${list}.${axis} > 1`, 'Expected an active automatic scroll')
        const stopped = await evaluate(`${list}.dispatchEvent(new ${event}); ${list}.${axis}`)
        await wait(370)
        assert.ok(Math.abs((await offset()) - stopped) <= 1, 'User input did not cancel the tween')
      }
      await interrupt('harp', "WheelEvent('wheel')")
      await interrupt('viola', "PointerEvent('pointerdown')")
      await evaluate(`${list}.${axis} = 0`)
      await set('violin')
      await until(`${list}.${axis} > 1`, 'Expected scrolling before resize')
      const rotated = await evaluate(`document.querySelector('#map').dataset.orientation = '${orientation === 'portrait' ? 'landscape' : 'portrait'}'; ${list}.${axis}`)
      await wait(380)
      assert.ok(Math.abs((await offset()) - rotated) <= 1, 'Orientation change did not stop the scroll')
      await evaluate(`document.querySelector('#map').dataset.orientation = '${orientation}'; ${list}.${axis} = 0`)
      await motion(true)
      await set('doubleBass')
      await until(`Boolean(${member('strings')})`, 'Reduced-motion target did not mount')
      assert.equal(await evaluate(fullyVisible('strings')), true, 'Reduced motion must reveal immediately')
      await removeAll()
      await until(`${list}.children.length === 0 && ${list}.scrollLeft === 0 && ${list}.scrollTop === 0`, 'Empty membership did not clear scroll offsets')
      assert.equal(await evaluate('window.scrollY + window.scrollX'), 0, 'The document was scrolled')
      const brassBlock = `(() => {
        const list = ${list}, first = ${member('trumpet')}, last = ${member('tuba')}
        if (!first || !last) return null
        const rect = list.getBoundingClientRect()
        const a = first.getBoundingClientRect(), b = last.getBoundingClientRect()
        const vertical = '${axis}' === 'scrollTop'
        const origin = vertical ? rect.top + list.clientTop : rect.left + list.clientLeft
        return { start: (vertical ? a.top : a.left) - origin + list.${axis},
          end: (vertical ? b.bottom : b.right) - origin + list.${axis},
          view: vertical ? list.clientHeight : list.clientWidth,
          offset: list.${axis},
          labels: [...list.querySelectorAll('button')].map(button => button.textContent.trim()) }
      })()`
      const configure = async (before, after) => {
        await removeAll()
        for (const id of [...before, 'brass', ...after]) await set(id)
        await until(`Boolean(${member('brass')})`, 'Full Brass fixture did not mount')
      }
      const resizeList = async extentValue => {
        await evaluate("Object.assign(document.querySelector('#map').style, { width: '240px', height: '190px' })")
        await setExtent(extentValue)
      }
      for (const sample of [
        { before: [], after: ['harp'], mode: 'visible', extent: 350 },
        { before: ['cello', 'viola', 'percussion', 'flute'], after: ['harp'], mode: 'oversized', extent: 110 },
        { before: ['cello', 'viola', 'percussion', 'harp'], after: [], mode: 'fits', extent: 320 },
      ]) {
        await resizeList(sample.extent)
        await configure(sample.before, sample.after)
        await evaluate(`${list}.${axis} = 0`)
        await motion(false)
        await set('horn', false)
        const block = await until(brassBlock, 'The Brass block did not mount')
        const expected = sample.mode === 'oversized' ? block.start : Math.max(0, block.end - block.view)
        if (sample.mode === 'oversized') assert.ok(block.end - block.start > block.view)
        else assert.ok(block.end - block.start <= block.view, JSON.stringify({ orientation, sample, block }))
        if (sample.mode === 'visible') assert.equal(expected, 0)
        else assert.ok(expected > 0)
        assert.deepEqual(block.labels.slice(sample.before.length, sample.before.length + 3), ['Trumpet', 'Trombone', 'Tuba'])
        await until(`Math.abs(${list}.${axis} - ${expected}) <= 1`, JSON.stringify({ block, expected }))
        await set('horn')
        await until(fullyVisible('brass'), 'Reconsolidated family did not reveal')
        await wait(380)
        const beforeRemoval = await offset()
        if (sample.mode === 'oversized') {
          await set('harp', false)
          await wait(380)
          const limit = await evaluate(axis === 'scrollTop' ? `${list}.scrollHeight - ${list}.clientHeight` : `${list}.scrollWidth - ${list}.clientWidth`)
          assert.ok(Math.abs((await offset()) - Math.min(beforeRemoval, limit)) <= 1, 'Ordinary removal repositioned the list')
        }
        await motion(true)
      }
      await resizeList(110)
      await configure(['cello', 'viola', 'percussion'], ['piano'])
      await evaluate(`${list}.${axis} = 0`)
      await motion(false)
      await set('horn', false)
      await until(`${list}.${axis} > 1`, 'Expansion tween did not start')
      const stopped = await evaluate(`${list}.dispatchEvent(new WheelEvent('wheel')); ${list}.${axis}`)
      await wait(390)
      assert.ok(Math.abs((await offset()) - stopped) <= 1, 'Manual scroll did not interrupt expansion reveal')
      await configure(['cello', 'viola', 'percussion'], ['piano'])
      await evaluate(`${list}.${axis} = 0`)
      const fixedBefore = await evaluate(`${controls}.getBoundingClientRect().toJSON()`)
      await set('horn', false)
      await until(`${list}.${axis} > 1`, 'Expected scrolling before Clear')
      assert.deepEqual(await evaluate(`${controls}.getBoundingClientRect().toJSON()`), fixedBefore)
      await evaluate(`${controls}.querySelector('[aria-label="Remove all pinned groups"]').click()`)
      await until(`${list}.children.length === 0`, 'Clear did not empty the fixture')
      await set('horn')
      await wait(390)
      assert.equal(await offset(), 0, 'A stale reveal ran after Clear and a subsequent addition')
      assert.equal(await evaluate(fullyVisible('horn')), true)

    }
    console.log('Verified reveal, consolidation, expansion blocks, idempotence, retargeting, cancellation, reset and hidden scrollbars in both orientations.')
  } else if (ensembleGestures) {
    await page.send('Network.enable')
    await page.send('Network.setBlockedURLs', { urls: ['*.m4a*', '*.mp3*', '*.wav*'] })
    await installAudioFixture()
    const size = (width, height) => page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
    const key = name => evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', { key: '${name}' }))`)
    const selected = () => evaluate("JSON.parse(localStorage.getItem('orchestra-atlas.personal-ensemble'))?.selectedInstrumentIds ?? []")
    const point = id => until(`(() => {
      const region = document.querySelector('.map-hit-debug [data-region="${id}"]')
      const label = region?.querySelector('text')
      if (!label) return
      const x = Number(label.getAttribute('x')), y = Number(label.getAttribute('y'))
      const path = region.querySelector('path')
      const matrix = path.getScreenCTM()?.inverse()
      if (!matrix) return
      for (let r = 0; r <= 50; r += 5) for (let step = 0; step < 8; step++) {
        const px = x + r * Math.cos(step * Math.PI / 4), py = y + r * Math.sin(step * Math.PI / 4)
        if (document.elementFromPoint(px, py)?.matches('.production-orchestra-map__canvas canvas')
          && path.isPointInFill(new DOMPoint(px, py).matrixTransform(matrix))) return { x: px, y: py }
      }
    })()`, `No usable canvas point for ${id}`)
    const dispatchMouse = (type, where, properties) => page.send('Input.dispatchMouseEvent', { type, ...where, ...properties })
    const down = start => dispatchMouse('mousePressed', start, { button: 'left', clickCount: 1 })
    const up = end => dispatchMouse('mouseReleased', end, { button: 'left', clickCount: 1 })
    const move = (start, dx, dy) => dispatchMouse('mouseMoved', { x: start.x + dx, y: start.y + dy }, { buttons: 1 })
    const drag = async (start, dx, dy) => {
      await down(start)
      await move(start, dx / 3, dy / 3)
      await move(start, dx, dy)
      await up({ x: start.x + dx, y: start.y + dy })
    }
    const touch = (type, points) => page.send('Input.dispatchTouchEvent', { type, touchPoints: points })
    const swiping = (start, dx, dy) => touch('touchMove', [{ x: start.x + dx, y: start.y + dy, id: 1 }])
    const panel = "document.querySelector('.production-map-ensemble')"
    const route = () => evaluate('location.pathname')
    await size(1440, 900)
    await page.send('Page.navigate', { url: 'http://127.0.0.1:4174/' })
    await until(`${panel}?.dataset.orientation === 'landscape'`, 'Landscape Map did not mount')
    await key('h')
    const root = await point('woodwinds')
    const length = await evaluate('history.length')
    await drag(root, 56, 0)
    assert.deepEqual(await selected(), [], 'The overview must not add families')
    assert.equal(await route(), '/')
    assert.equal(await evaluate('history.length'), length)
    await down(root)
    await up(root)
    await until("location.pathname === '/woodwinds'", 'Canvas tap did not navigate')
    const flute = await point('flute')
    await down(flute)
    await move(flute, 18, 0)
    await wait(100)
    await move(flute, 56, 0)
    assert.equal(await evaluate(`${panel}.dataset.ensembleAddition`), 'ready')
    assert.deepEqual(await selected(), [])
    await up({ x: flute.x + 56, y: flute.y })
    const winds = ['flute', 'oboe', 'clarinet', 'bassoon']
    assert.deepEqual(await selected(), winds, 'A family view adds the family, even when starting on one instrument')
    await drag(flute, 56, 0)
    assert.deepEqual(await selected(), winds)
    assert.equal(await route(), '/woodwinds')
    await down(flute)
    await up(flute)
    await until("location.pathname === '/woodwinds/flute'", 'Instrument tap did not navigate')
    await until("document.querySelector('.map-hit-debug [data-protected]')?.dataset.region === 'flute'", 'Instrument regions did not settle')
    const selectedFlute = await point('flute')
    const pin = "document.querySelector('.production-map-caption-slot [data-caption-pin]')"
    await until(`${pin}?.getAttribute('aria-pressed') === 'true'`, 'Inherited Flute pin missing')
    await evaluate(`${pin}.click()`)
    assert.deepEqual(await selected(), winds.slice(1))
    await drag(selectedFlute, 24, 0)
    await drag(selectedFlute, 45, 37)
    await drag(selectedFlute, -55, 0)
    await down(selectedFlute)
    await move(selectedFlute, 56, 0)
    await move(selectedFlute, 0, 0)
    await up(selectedFlute)
    assert.deepEqual(await selected(), winds.slice(1))
    assert.equal(await route(), '/woodwinds/flute')
    await drag(selectedFlute, 56, 0)
    assert.deepEqual(await selected(), winds)
    await evaluate(`${pin}.click()`)
    await goTo('/woodwinds')
    const partialFamily = await point('flute')
    await drag(partialFamily, 56, 0)
    assert.deepEqual(await selected(), winds)
    await goTo('/brass/trombone')
    await until(`${pin}?.disabled && ${pin}.title === 'No audio stem in this recording'`, 'Trombone pin did not disable')
    await drag(await point('trombone'), 56, 0)
    assert.deepEqual(await selected(), winds, 'An instrument without a stem cannot be added by drag')
    await goTo('/brass/horn')
    const horn = await point('horn')
    await drag(horn, 56, 0)
    assert.deepEqual(await selected(), [...winds, 'horn'])
    await goTo('/strings/violin')
    const violin = await point('violin')
    await key('c')
    await drag(violin, 56, 0)
    assert.deepEqual(await selected(), [...winds, 'horn'])
    await key('p')
    await drag(await point('violin'), 56, 0)
    assert.deepEqual(await selected(), [...winds, 'horn', 'violin'])
    await key('c')
    await size(390, 844)
    await until(`${panel}?.dataset.orientation === 'portrait'`, 'Portrait Map did not mount')
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 })
    await goTo('/strings/cello')
    const cello = await point('cello')
    await touch('touchStart', [{ ...cello, id: 1 }])
    await swiping(cello, 0, -55)
    await touch('touchCancel', [])
    assert.deepEqual(await selected(), [...winds, 'horn', 'violin'])
    await touch('touchStart', [{ ...cello, id: 1 }])
    await touch('touchStart', [{ ...cello, id: 1 }, { x: cello.x + 30, y: cello.y, id: 2 }])
    await swiping(cello, 0, -55)
    await touch('touchEnd', [])
    assert.deepEqual(await selected(), [...winds, 'horn', 'violin'])
    await touch('touchStart', [{ ...cello, id: 1 }])
    await swiping(cello, 0, -20)
    await swiping(cello, 0, -56)
    await touch('touchEnd', [])
    assert.deepEqual(await selected(), [...winds, 'horn', 'violin', 'cello'])
    assert.equal(await route(), '/strings/cello')
    console.log('Verified Map addition, unchanged navigation/history, tap, cancellation, calibration, mouse and emulated touch.')
    if (!process.argv.includes('--addition-only')) {
      const row = name => `document.querySelector('.production-map-ensemble button[aria-label="Explore ${name}"]')`
      const entryPoint = name => until(`(() => {
        const button = ${row(name)}
        const box = button?.getBoundingClientRect()
        if (!box) return
        const x = box.left + box.width / 2, y = box.top + box.height / 2
        if (button.contains(document.elementFromPoint(x, y))) return { x, y }
      })()`, `No clickable ensemble entry for ${name}`)
      const preview = "document.querySelector('.atlas-ensemble-drag-preview')"
      const verifyPreview = async (name, axis, shift) => {
        const measurement = await evaluate(`(() => {
          const preview = ${preview}
          const original = ${row(name)}
          const copy = preview?.querySelector('button')
          if (!copy) return
          const a = original.getBoundingClientRect(), b = copy.getBoundingClientRect()
          const list = original.closest('ul').getBoundingClientRect()
          return { x: b.left - a.left, y: b.top - a.top, widthDifference: b.width - a.width, heightDifference: b.height - a.height,
            font: getComputedStyle(copy).font === getComputedStyle(original).font,
            svg: Math.abs(copy.querySelector('svg').getBoundingClientRect().height - original.querySelector('svg').getBoundingClientRect().height) < .02,
            label: copy.textContent === original.textContent,
            outside: '${axis}' === 'x' ? b.left < list.left : b.bottom > list.bottom,
            float: preview.parentElement === document.body && preview.inert && preview.getAttribute('aria-hidden') === 'true',
            pointerEvents: getComputedStyle(preview).pointerEvents,
            original: getComputedStyle(original).opacity }
        })()`)
        assert.ok(measurement, 'The drag preview was missing')
        assert.ok(Math.abs(measurement[axis] - shift) < .05, JSON.stringify(measurement))
        assert.ok(Math.abs(measurement[axis === 'x' ? 'y' : 'x']) < .05)
        assert.ok(Math.abs(measurement.widthDifference) < .05 && Math.abs(measurement.heightDifference) < .05)
        assert.ok(measurement.font && measurement.svg && measurement.label && measurement.outside && measurement.float, JSON.stringify(measurement))
        assert.equal(measurement.pointerEvents, 'none')
        assert.equal(measurement.original, '0')
      }
      const woodwindEntry = await entryPoint('Woodwinds')
      await touch('touchStart', [{ ...woodwindEntry, id: 1 }])
      await swiping(woodwindEntry, 0, 54)
      await verifyPreview('Woodwinds', 'y', 54)
      await touch('touchCancel', [])
      assert.equal(await evaluate(`Boolean(${preview})`), false)
      assert.deepEqual(await selected(), [...winds, 'horn', 'violin', 'cello'])
      await touch('touchStart', [{ ...woodwindEntry, id: 1 }])
      await swiping(woodwindEntry, 0, 54)
      await touch('touchEnd', [])
      await until(`!${row('Woodwinds')}`, 'Portrait touch did not remove the consolidated family')
      assert.deepEqual(await selected(), ['horn', 'violin', 'cello'])
      assert.equal(await route(), '/strings/cello')
      await page.send('Emulation.setTouchEmulationEnabled', { enabled: false })
      await size(640, 480)
      await until(`${panel}.dataset.orientation === 'landscape'`, 'Landscape panel did not resize')
      let hornEntry = await entryPoint('Horn')
      const throwDistance = -54
      await drag(hornEntry, -12, 0)
      assert.equal(await route(), '/strings/cello', 'An incomplete swipe navigated')
      await drag(hornEntry, -26, 22)
      assert.deepEqual(await selected(), ['horn', 'violin', 'cello'])
      await down(hornEntry)
      await move(hornEntry, throwDistance, 0)
      await move(hornEntry, 0, 0)
      await up(hornEntry)
      assert.equal(await route(), '/strings/cello')
      assert.deepEqual(await selected(), ['horn', 'violin', 'cello'])
      await down(hornEntry)
      await move(hornEntry, throwDistance, 0)
      await until(`${row('Horn')}?.dataset.ensembleRemoving === 'ready'`, 'Landscape removal feedback missing')
      await verifyPreview('Horn', 'x', -54)
      await size(390, 844)
      await until(`${panel}.dataset.orientation === 'portrait'`, 'Orientation change did not settle')
      assert.equal(await evaluate(`${row('Horn')}?.dataset.ensembleRemoving`), undefined)
      assert.equal(await evaluate(`Boolean(${preview})`), false)
      await up(hornEntry)
      assert.deepEqual(await selected(), ['horn', 'violin', 'cello'])
      await size(640, 480)
      await until(`${panel}.dataset.orientation === 'landscape'`, 'Landscape panel did not return')
      hornEntry = await entryPoint('Horn')
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
      await down(hornEntry)
      await move(hornEntry, -24, 0)
      await up({ x: hornEntry.x - 24, y: hornEntry.y })
      await until(`(${preview})?.getAnimations().some(animation => animation.playState === 'running')`, 'Cancelled preview did not animate back')
      await until(`!${preview} && getComputedStyle(${row('Horn')}).opacity === '1'`, 'Cancelled preview did not restore the original')
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
      await drag(hornEntry, 42, 0)
      assert.deepEqual(await selected(), ['horn', 'violin', 'cello'], 'An outward drag must not remove an entry')
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
      await down(hornEntry)
      await move(hornEntry, -85, 0)
      await verifyPreview('Horn', 'x', -85)
      await up({ x: hornEntry.x - 85, y: hornEntry.y })
      assert.deepEqual(await selected(), ['violin', 'cello'], 'An inward drag must remove the entry immediately')
      assert.equal(await route(), '/strings/cello')
      const exit = await evaluate(`(() => {
        const overlay = ${preview}
        const animation = overlay?.getAnimations()[0]
        if (!animation) return
        animation.pause()
        return { frames: animation.effect.getKeyframes().map(({ transform, opacity }) => ({ transform, opacity })),
          duration: animation.effect.getTiming().duration, sourceRemoved: !${row('Horn')} }
      })()`)
      assert.equal(exit?.duration, 180)
      assert.equal(exit.sourceRemoved, true)
      assert.deepEqual(exit.frames, [{ transform: 'translateX(-85px)', opacity: '0.65' }, { transform: 'translateX(-85px)', opacity: '0' }])
      const violinEntry = await entryPoint('Violin')
      await down(violinEntry)
      assert.equal(await evaluate(`Boolean(${preview})`), false, 'A new gesture must clear the previous exit')
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
      await up(violinEntry)
      await until("location.pathname === '/strings/violin'", 'Ordinary panel tap did not navigate')
      await drag(await entryPoint('Violin'), -54, 0)
      const celloEntry = await entryPoint('Cello')
      await drag(celloEntry, -54, 0)
      assert.deepEqual(await selected(), [])
      assert.equal(await route(), '/strings/violin')
      const scrollingIds = ['violin', 'viola', 'cello', 'flute', 'oboe', 'clarinet', 'horn', 'timpani']
      await evaluate(`localStorage.setItem('orchestra-atlas.personal-ensemble', JSON.stringify({ version: 2, selectedInstrumentIds: ${JSON.stringify(scrollingIds)} }))`)
      await page.send('Page.reload')
      await until(`${panel}?.querySelectorAll('li').length === ${scrollingIds.length}`, 'Scrollable panel fixture did not load')
      await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 })
      const listExpression = `${panel}.querySelector('.atlas-ensemble-list')`
      const scrollbarHidden = () => evaluate(`(() => {
        const list = ${listExpression}
        return getComputedStyle(list).scrollbarWidth === 'none'
          && getComputedStyle(list, '::-webkit-scrollbar').display === 'none'
      })()`)
      assert.equal(await scrollbarHidden(), true)
      const scrollStart = await entryPoint('Viola')
      await touch('touchStart', [{ ...scrollStart, id: 1 }])
      for (const step of [22, 42, 66, 94]) await swiping(scrollStart, 2, -step)
      assert.equal(await scrollbarHidden(), true)
      await touch('touchEnd', [])
      assert.equal(await scrollbarHidden(), true)
      await until(`${listExpression}.scrollTop > 30`, 'Vertical touch did not scroll the landscape list')
      assert.deepEqual(await selected(), scrollingIds)
      await size(390, 844)
      await until(`${panel}.dataset.orientation === 'portrait'`, 'Portrait scroll panel unavailable')
      assert.equal(await scrollbarHidden(), true)
      const horizontalStart = await entryPoint('Cello')
      await touch('touchStart', [{ ...horizontalStart, id: 1 }])
      for (const step of [22, 42, 66, 94]) await swiping(horizontalStart, -step, -2)
      assert.equal(await scrollbarHidden(), true)
      await touch('touchEnd', [])
      assert.equal(await scrollbarHidden(), true)
      await until(`${listExpression}.scrollLeft > 30`, 'Horizontal touch did not scroll the portrait list')
      assert.deepEqual(await selected(), scrollingIds)
      await page.send('Emulation.setTouchEmulationEnabled', { enabled: false })
      await evaluate(`${listExpression}.scrollLeft = 0`)
      const wheelPoint = await entryPoint('Violin')
      for (const deltaY of [18, 18, 18]) {
        await dispatchMouse('mouseWheel', wheelPoint, { deltaX: 0, deltaY })
      }
      await wait(180)
      assert.deepEqual(await selected(), scrollingIds, 'A two-finger scroll must not remove an entry')
      await evaluate(`${listExpression}.scrollLeft = ${listExpression}.scrollWidth`)
      // Let the scroll event clear prior tracking before beginning the next drag.
      await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))')
      const timpani = await entryPoint('Timpani')
      const neighbor = () => evaluate(`(() => {
        const rect = ${row('Horn')}.getBoundingClientRect()
        return [rect.left, rect.top, ${listExpression}.scrollLeft]
      })()`)
      const beforeDrag = await neighbor()
      await down(timpani)
      await move(timpani, 0, 54)
      await verifyPreview('Timpani', 'y', 54)
      assert.deepEqual(await neighbor(), beforeDrag, 'Drag presentation must preserve the neighbor and scroll position')
      assert.deepEqual(await selected(), scrollingIds)
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
      await up({ x: timpani.x, y: timpani.y + 54 })
      assert.deepEqual(await selected(), scrollingIds.filter(id => id !== 'timpani'))
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
      await until(`!${row('Timpani')} && !${preview}`, 'A scrolled entry did not remove cleanly')
      assert.deepEqual(await selected(), scrollingIds.filter(id => id !== 'timpani'))
      assert.equal(await route(), '/strings/violin')
      const clear = "document.querySelector('[aria-label=\"Remove all pinned groups\"]')"
      const clearPoint = await evaluate(`(() => {
        const rect = ${clear}.getBoundingClientRect()
        return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
      })()`)
      await down(clearPoint)
      await move(clearPoint, 0, 54)
      assert.equal(await evaluate(`Boolean(${preview})`), false)
      await up({ x: clearPoint.x, y: clearPoint.y + 54 })
      assert.deepEqual(await selected(), scrollingIds.filter(id => id !== 'timpani'))
      const lastEntry = await entryPoint('Horn')
      await down(lastEntry)
      await move(lastEntry, 0, 54)
      await until(`Boolean(${preview})`, 'Expected an active removal overlay before Clear')
      await evaluate(`${clear}.click()`)
      await up({ x: lastEntry.x, y: lastEntry.y + 54 })
      assert.equal(await evaluate(`Boolean(${preview})`), false)
      assert.deepEqual(await selected(), [])
      assert.equal(await route(), '/strings/violin')
      console.log('Verified inward removal, tap, reversal, rotation, and native perpendicular scrolling.')
      await evaluate("localStorage.setItem('orchestra-atlas.personal-ensemble', JSON.stringify({ version: 2, selectedInstrumentIds: [] }))")
      await page.send('Page.navigate', { url: 'http://127.0.0.1:4174/' })
      await until(`Boolean(${panel}?.dataset.orientation)`, 'Map did not restart for the viewport matrix')
      await key('h')
      await goTo('/woodwinds')
      for (const [width, height] of [[1920,1080], [1440,900], [1024,768], [844,390], [640,480],
        [768,1024], [430,932], [390,844], [390,740], [360,640]]) {
        const portrait = height >= width
        const useTouch = portrait || width === 844
        await page.send('Emulation.setTouchEmulationEnabled', { enabled: useTouch, maxTouchPoints: 2 })
        await size(width, height)
        await until(`innerWidth === ${width} && innerHeight === ${height} &&
          ${panel}.dataset.orientation === '${portrait ? 'portrait' : 'landscape'}' &&
          document.querySelector('.map-hit-debug svg')?.getAttribute('viewBox') === '0 0 ${width} ${height}'`, 'Map frame did not settle at ' + width)
        const familyStart = await point('flute')
        if (useTouch) {
          await touch('touchStart', [{ ...familyStart, id: 1 }])
          await swiping(familyStart, portrait ? 0 : 55, portrait ? -55 : 0)
          await touch('touchEnd', [])
        } else await drag(familyStart, 55, 0)
        await until(`Boolean(${row('Woodwinds')})`, 'Matrix addition failed at ' + width)
        const familyEntry = await entryPoint('Woodwinds')
        if (useTouch) {
          await touch('touchStart', [{ ...familyEntry, id: 1 }])
          await swiping(familyEntry, portrait ? 0 : -54, portrait ? 54 : 0)
          await touch('touchEnd', [])
        } else await drag(familyEntry, -55, 0)
        await until(`!${row('Woodwinds')}`, 'Matrix removal failed at ' + width)
        assert.deepEqual(await selected(), [])
        assert.equal(await route(), '/woodwinds')
      }
      console.log('Verified addition and removal at all ten requested viewports.')

    }
  } else if (compactEnsemble) {
    const { writeFile, mkdir } = await import('node:fs/promises')
    const output = process.env.ATLAS_ENSEMBLE_CAPTURE
    const origin = process.env.ATLAS_PREVIEW_URL ?? 'http://127.0.0.1:4174'
    if (output) await mkdir(output, { recursive: true })
    await page.send('Network.enable')
    await page.send('Network.setBlockedURLs', { urls: ['*.m4a*', '*.mp3*', '*.opus*', '*.wav*', '*.ogg*'] })
    await installAudioFixture()
    const fixture = await readFile(new URL('./fixtures/instrument-inspector.js', import.meta.url), 'utf8')
    const model = fixture.slice(fixture.indexOf('const positions'), fixture.indexOf('const fetchOriginal'))
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `
      ${model}
      const originalFetch = window.fetch
      window.fetch = (input, options) => {
        const path = new URL(input instanceof Request ? input.url : input, location.href).pathname
        if (path.endsWith('.glb')) return Promise.resolve(new Response(gltf, { headers: { 'Content-Type': 'model/gltf+json' } }))
        return originalFetch(input, options)
      }
      const selection = [
        { level: 'family', familyId: 'strings' },
        { level: 'instrument', familyId: 'percussion', instrumentId: 'unpitchedPercussion' },
        { level: 'family', familyId: 'woodwinds' },
        { level: 'instrument', familyId: 'woodwinds', instrumentId: 'flute' },
      ]
      if (!sessionStorage.ensembleSeeded) {
        localStorage.setItem('orchestra-atlas.personal-ensemble', JSON.stringify(selection.map(group => ({ group }))))
        sessionStorage.ensembleSeeded = '1';
      }
      const key = 'orchestra-atlas.personal-ensemble';
      const originalSet = Storage.prototype.setItem;
      window.ensembleWrites = 0;
      Storage.prototype.setItem = function (name, value) {
        if (name === key) window.ensembleWrites++;
        originalSet.call(this, name, value);
      };
    ` })
    await page.send('Page.navigate', { url: origin + '/' })
    await until("Boolean(document.querySelector('.production-map-ensemble[data-ready]'))", 'Ensemble panel did not mount')
    const tutti = "document.querySelector('.atlas-tutti-switch')"
    if (!process.env.ATLAS_ENSEMBLE_BASELINE) {
      assert.equal(await evaluate(`${tutti}.getAttribute('aria-checked')`), 'false')
      await evaluate(`${tutti}.click()`)
      assert.equal(await evaluate(`${tutti}.getAttribute('aria-checked')`), 'true')
      assert.equal(await evaluate('window.fixtureSources.length'), 0)
    }
    await evaluate("window.dispatchEvent(new KeyboardEvent('keydown', { key: 'd' }))")
    const samples = []
    for (const [width, height] of [[1920,1080],[1440,900],[1024,768],[844,390],[640,480],[768,1024],[390,844],[390,740],[360,640]]) {
      await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
      const sample = await until(`(() => {
        const panel = document.querySelector('.production-map-ensemble')
        const guides = document.querySelector('.production-orchestra-map__guides')
        const rects = guides?.querySelectorAll('rect')
        if (innerWidth !== ${width} || innerHeight !== ${height} || Number(rects?.[0]?.getAttribute('width')) !== ${width - 1}
          || Number(rects?.[0]?.getAttribute('height')) !== ${height - 1}) return
        const rect = panel.getBoundingClientRect()
        if (innerWidth <= innerHeight && (panel.dataset.orientation !== 'portrait'
          || rect.width !== innerWidth || Math.abs(rect.height - (innerHeight - 52.8) * .27) > 1)) return
        const box = i => ['x', 'y', 'width', 'height'].map(key => Number(rects[i].getAttribute(key)))
        const [safeX,,safeWidth] = box(2)
        return { width: innerWidth, height: innerHeight, panel: [rect.x, rect.y, rect.width, rect.height],
          right: box(4), left: box(5), safeWidth, safeCenter: safeX + safeWidth / 2,
          centralWidth: innerWidth > innerHeight ? box(1)[2] - 2 * box(4)[2] : box(1)[2],
          labels: [...panel.querySelectorAll('[data-ensemble-entry] > span')].map(label => ({
            name: label.textContent, accessibleName: label.parentElement.getAttribute('aria-label'),
            oneLine: getComputedStyle(label).whiteSpace === 'nowrap', ellipsis: getComputedStyle(label).textOverflow === 'ellipsis',
            buttonWidth: label.parentElement.getBoundingClientRect().width
          })) }
      })()`, 'Ensemble layout did not settle')
      assert.ok(sample.labels.every(label => label.oneLine && label.ellipsis && label.accessibleName.endsWith(label.name)))
      if (width > height) {
        if (!process.env.ATLAS_ENSEMBLE_BASELINE) assert.ok(sample.labels.every(label => label.buttonWidth >= 44))
        assert.ok(Math.abs(sample.safeCenter - width / 2) < .1)
        assert.ok(Math.abs(sample.panel[2] - sample.right[2]) < .1 && sample.left[2] === sample.right[2])
      }
      samples.push(sample)
      if (output && process.env.ATLAS_ENSEMBLE_BASELINE) {
        const screenshot = await page.send('Page.captureScreenshot', { format: 'png' })
        await writeFile(join(output, `${width}x${height}.png`), Buffer.from(screenshot.result.data, 'base64'))
      }
    }
    if (output) await writeFile(join(output, 'measurements.json'), JSON.stringify(samples, null, 2) + '\n')
    console.log('Verified ensemble panel, labels and frame geometry across nine viewport sizes.')
    if (!process.env.ATLAS_ENSEMBLE_BASELINE) {
      const storage = "localStorage.getItem('orchestra-atlas.personal-ensemble')"
      const labels = "Array.from(document.querySelectorAll('.production-map-ensemble li button'), button => button.textContent.trim())"
      assert.deepEqual(await evaluate(labels), ['Strings', 'Woodwinds'])
      assert.equal(await evaluate('window.ensembleWrites'), 1)
      const migrated = await evaluate(storage)
      await page.send('Page.reload')
      await until(`${labels}.length === 2`, 'Reloaded ensemble did not mount')
      assert.equal(await evaluate(storage), migrated)
      assert.equal(await evaluate('window.ensembleWrites'), 0)
      await page.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
      await until("document.querySelector('.conductor-invitation')?.hasAttribute('data-settled')", 'Conductor was not positioned on the overview')
      await evaluate("document.querySelector('.conductor-invitation button').click()")
      await until("window.fixtureSources.some(source => source.buffer.id.includes('/full_orchestra/')) && !document.querySelector('.atlas-transport').inert", 'Conductor did not start playback')
      await evaluate("window.fixtureClock = 3; window.ensembleBed = window.fixtureSources.find(source => source.buffer.id.includes('/full_orchestra/'))")
      const pin = "document.querySelector('.production-map-caption-slot [data-caption-pin]')"
      const action = async (path, label, pressed) => {
        if (await evaluate("location.pathname") !== path) await goTo(path)
        await until(`(${pin})?.title === ${JSON.stringify(label)} && ${pin}.getAttribute('aria-pressed') === '${pressed}' && !${pin}.closest('[inert]')`, `Pin action did not settle on ${path}`)
      }
      const clickPin = () => evaluate(`${pin}.click()`)
      for (const [family, familyLabel, instrumentPath, instrumentLabel, remaining, startsFull] of [
        ['woodwinds', 'Woodwinds', 'flute', 'Flute', ['Oboe', 'Clarinet', 'Bassoon'], true],
        ['strings', 'Strings', 'cello', 'Cello', ['Violin', 'Viola', 'Contrabass'], true],
        ['brass', 'Brass', 'horn', 'Horn', ['Trumpet'], false],
      ]) {
        const path = '/' + family
        if (!startsFull) {
          const label = 'Pin Brass'
          await action(path, label, false)
          await clickPin()
        }
        await action(path + '/' + instrumentPath, 'Unpin ' + instrumentLabel, true)
        await clickPin()
        await until(`! ${labels}.includes(${JSON.stringify(familyLabel)}) && ${JSON.stringify(remaining)}.every(name => ${labels}.includes(name))`, `${familyLabel} did not expand`)
        await action(path, `Complete ${familyLabel} selection`, false)
        await clickPin()
        await until(`${labels}.includes(${JSON.stringify(familyLabel)}) && !${JSON.stringify(remaining)}.some(name => ${labels}.includes(name))`, `${familyLabel} did not consolidate`)
        await action(path + '/' + instrumentPath, 'Unpin ' + instrumentLabel, true)
        await clickPin()
        await action(path + '/' + instrumentPath, 'Pin ' + instrumentLabel, false)
        await clickPin()
        await until(`${labels}.includes(${JSON.stringify(familyLabel)})`, 'Adding the last instrument did not consolidate')
        await action(path, 'Unpin ' + familyLabel, true)
        await clickPin()
        await until(`! ${labels}.includes(${JSON.stringify(familyLabel)}) && !${JSON.stringify(remaining)}.some(name => ${labels}.includes(name))`, 'Unpinning a family did not clear its members')
      }
      assert.deepEqual(await evaluate(labels), [])
      assert.equal(await evaluate('!window.ensembleBed.stopped'), true)
      await action('/percussion/timpani', 'Pin Timpani', false)
      await clickPin()
      const explorer = "document.querySelector('.production-map-caption-slot button[aria-label=\"Explore Timpani\"]')"
      await until(`Boolean(${explorer}) && !${explorer}.closest('[inert]')`, 'Timpani exploration unavailable')
      await evaluate(`if (${tutti}.getAttribute('aria-checked') === 'false') ${tutti}.click()`)
      await until(`${tutti}.getAttribute('aria-checked') === 'true'`, 'Tutti did not enable before Inspector entry')
      await evaluate(`${explorer}.click()`)
      await until("Boolean(document.querySelector('.atlas-miniature-return:not([inert])'))", 'Inspector did not open')
      await until(`(() => {
        const panel = document.querySelector('.production-map-ensemble .atlas-ensemble')
        return panel?.inert && panel.getBoundingClientRect().left >= innerWidth - 1
      })()`, 'Panel did not leave the viewport in Inspector')
      await evaluate("document.querySelector('.atlas-miniature-return').click()")
      await until("!document.querySelector('.production-map-ensemble .atlas-ensemble').inert && location.pathname === '/percussion/timpani'", 'Inspector did not restore Map and panel')
      assert.deepEqual(await evaluate(labels), ['Timpani'])
      assert.equal(await evaluate(`${tutti}.getAttribute('aria-checked')`), 'true')
      assert.equal(await evaluate('!window.ensembleBed.stopped'), true)
      await page.send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 1, mobile: false })
      const panelWidth = "document.querySelector('.production-map-ensemble').getBoundingClientRect().width"
      await until(`${panelWidth} > 54 && ${panelWidth} < 70`, 'Short landscape panel did not resize')
      const widthBefore = await evaluate(panelWidth)
      for (const [path, name] of [
        ['/strings/violin', 'Violin'], ['/strings/viola', 'Viola'], ['/strings/cello', 'Cello'],
        ['/woodwinds/flute', 'Flute'], ['/woodwinds/oboe', 'Oboe'], ['/woodwinds/clarinet', 'Clarinet'],
        ['/brass/horn', 'Horn'],
      ]) {
        await action(path, 'Pin ' + name, false)
        await clickPin()
      }
      assert.equal(await evaluate(panelWidth), widthBefore)
      assert.ok(await evaluate(`(() => {
        const list = document.querySelector('.production-map-ensemble .atlas-ensemble-list')
        list.scrollTop = list.scrollHeight
        return list.scrollTop > 0 && list.scrollWidth === list.clientWidth
      })()`))
      await evaluate(`document.querySelector('.production-map-ensemble button[aria-label="Explore Flute"]').click()`)
      await until("location.pathname === '/woodwinds/flute'", 'The Flute miniature did not navigate')
      await action('/woodwinds/flute', 'Unpin Flute', true)
      await evaluate('history.back()')
      await until("location.pathname === '/brass/horn' && document.querySelector('.production-map-caption-slot [data-caption-pin]')?.getAttribute('aria-pressed') === 'true'", 'Browser history did not restore the pinned instrument')
      const clear = "document.querySelector('[aria-label=\"Remove all pinned groups\"]')"
      const metrics = `(() => {
        const panel = document.querySelector('.production-map-ensemble')
        const aside = panel.querySelector('aside')
        const list = panel.querySelector('.atlas-ensemble-list')
        const controls = panel.querySelector('.atlas-ensemble-controls')
        const horizontal = panel.dataset.orientation === 'portrait'
        const axis = horizontal ? 'scrollLeft' : 'scrollTop'
        const boxes = [aside, controls, list].map(element => element.getBoundingClientRect().toJSON())
        const buttons = [...controls.querySelectorAll('button')].map(button => button.getBoundingClientRect().toJSON())
        return { boxes, buttons, axis, offset: list[axis], scrollbar: getComputedStyle(list).scrollbarWidth }
      })()`
      const captures = []
      const captureControls = async name => {
        if (!output) return
        const screenshot = await page.send('Page.captureScreenshot', { format: 'png' })
        await writeFile(join(output, name + '.png'), Buffer.from(screenshot.result.data, 'base64'))
      }
      for (const [width, height] of [[844,390],[390,844]]) {
        const orientation = width > height ? 'landscape' : 'portrait'
        await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
        await until(`document.querySelector('.production-map-ensemble').dataset.orientation === '${orientation}'`, 'Panel did not rotate')
        const populated = await evaluate(metrics)
        const [aside, controls, list] = populated.boxes
        assert.ok(populated.buttons.every(button => button.width >= 44 && button.height >= 44))
        assert.ok(controls.bottom <= aside.bottom && controls.right <= aside.right)
        const [tuttiBox, clearBox] = populated.buttons
        assert.ok(orientation === 'portrait' ? tuttiBox.right <= clearBox.left : clearBox.right <= tuttiBox.left)
        assert.equal(tuttiBox.top, clearBox.top)
        assert.ok(orientation === 'portrait' ? controls.right <= list.left : controls.bottom <= list.top)
        assert.equal(populated.scrollbar, 'none')
        await evaluate(`document.querySelector('.atlas-ensemble-list').${populated.axis} = 10000`)
        const scrolled = await evaluate(metrics)
        assert.ok(scrolled.offset > 0)
        assert.deepEqual(scrolled.buttons, populated.buttons)
        assert.equal(await evaluate(`${tutti}.getAttribute('aria-checked')`), 'true')
        await captureControls(orientation + '-populated')
        captures.push({ orientation, populated })
      }

      const pathBeforeClear = await evaluate('location.pathname')
      const writesBeforeClear = await evaluate('window.ensembleWrites')
      await page.send('Page.bringToFront')
      assert.equal(await evaluate(`${clear}.focus(); document.activeElement === ${clear}`), true)
      for (const type of ['keyDown', 'keyUp']) {
        await page.send('Input.dispatchKeyEvent', { type, key: ' ', code: 'Space', windowsVirtualKeyCode: 32 })
      }
      await until(`${clear}.disabled && ${labels}.length === 0`, 'Keyboard Clear did not empty the ensemble')
      assert.equal(await evaluate('window.ensembleWrites'), writesBeforeClear + 1)
      assert.equal(await evaluate('location.pathname'), pathBeforeClear)
      assert.equal(await evaluate(`${pin}.getAttribute('aria-pressed')`), 'false')
      assert.equal(await evaluate('!window.ensembleBed.stopped'), true)
      assert.equal(await evaluate(`${tutti}.getAttribute('aria-checked')`), 'true')
      for (const [width, height] of [[390,844],[844,390]]) {
        const orientation = width > height ? 'landscape' : 'portrait'
        await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
        await until(`document.querySelector('.production-map-ensemble').dataset.orientation === '${orientation}'`, 'Empty panel did not rotate')
        const empty = await evaluate(metrics)
        const sample = captures.find(sample => sample.orientation === orientation)
        sample.empty = empty
        assert.equal(empty.offset, 0)
        assert.deepEqual(empty.buttons, sample.populated.buttons)
        assert.deepEqual(empty.boxes[0], sample.populated.boxes[0])
        await captureControls(orientation + '-empty')
      }
      if (output) await writeFile(join(output, 'controls-measurements.json'), JSON.stringify(captures, null, 2) + '\n')
      await page.send('Page.reload')
      await until(`window.ensembleWrites === 0 && ${clear}?.disabled && ${pin}?.getAttribute('aria-pressed') === 'false' && !${pin}.closest('[inert]')`, 'Empty membership was not restored')
      assert.deepEqual(JSON.parse(await evaluate(storage)).selectedInstrumentIds, [])
      await clickPin()
      await until(`!${clear}.disabled && ${labels}.length === 1`, 'Addition after Clear failed')
      console.log('Verified playable family workflows, migration and reload, Inspector return, and uninterrupted conductor playback.')
    }
  } else if (landscapeSymmetry) {
    const { writeFile, mkdir } = await import('node:fs/promises')
    const origin = process.env.ATLAS_PREVIEW_URL ?? 'http://127.0.0.1:4174'
    const output = process.env.ATLAS_FRAMING_CAPTURE
    const baseline = process.env.ATLAS_FRAMING_BASELINE === '1'
    if (output) await mkdir(output, { recursive: true })
    const measure = `(() => {
      const guides = document.querySelector('.production-orchestra-map__guides')
      if (!guides?.dataset.focus) return null
      const [viewport, cinematic, safe, nodes, ensemble, mirror] = Array.from(guides.querySelectorAll('rect'), rect =>
        ['x', 'y', 'width', 'height'].map(attribute => Number(rect.getAttribute(attribute))))
      const bottom = Number(guides.querySelector('[data-playback-outline]').getAttribute('d')?.match(/^M[^ ]+ ([^H]+)/)?.[1])
      const caption = document.querySelector('.production-map-content .map-composition-content')
      const box = caption?.getBoundingClientRect()
      return { viewport, cinematic, safe, nodes, ensemble, mirror, focus: guides.dataset.focus,
        playback: viewport[3] + 1 - bottom, warning: guides.querySelector('[data-framing-constraint]').textContent,
        reservations: guides.dataset.landscapeFraming && JSON.parse(guides.dataset.landscapeFraming),
        caption: box && [box.x, box.y, box.width, box.height] }
    })()`
    const resize = (width, height) => page.send('Emulation.setDeviceMetricsOverride', {
      width, height, deviceScaleFactor: 1, mobile: false,
    })
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `
      const count = Number(new URL(location.href).searchParams.get('entries'));
      const groups = [
        ...['strings', 'woodwinds', 'brass', 'percussion', 'other']
          .map(familyId => ({ level: 'family', familyId })),
        ...Object.entries({
          strings: ['violin', 'viola', 'cello', 'doubleBass'],
          brass: ['horn', 'trumpet', 'trombone', 'tuba'],
          woodwinds: ['flute', 'oboe', 'clarinet', 'bassoon'],
          other: ['harp', 'piano'],
        }).flatMap(([familyId, ids]) => ids.map(instrumentId => ({ level: 'instrument', familyId, instrumentId }))),
      ];
      localStorage.setItem('orchestra-atlas.personal-ensemble', JSON.stringify((count === 19 ? groups.slice(5).filter(group => !['doubleBass', 'tuba', 'bassoon', 'piano'].includes(group.instrumentId)) : groups.slice(0, count)).map(group => ({group, muted: false}))));
    ` })
    const samples = []
    const sizes = [[1024,768],[1280,800],[1440,900],[1920,1080],[2560,1080],[844,390],[640,480]]
    const routes = [['strings','/strings'], ['orchestra','/'], ['brass','/brass'], ['horn','/brass/horn'],
      ['trombone','/brass/trombone'], ['contrabass','/strings/contrabass']]
    for (const [instrument, path] of baseline ? routes.slice(0, 1) : routes) {
      await resize(1440, 900)
      await page.send('Page.navigate', { url: origin + path })
      await until(`Boolean(document.querySelector('.production-map-ensemble[data-ready]'))`, 'Map did not mount')
      await evaluate("window.dispatchEvent(new KeyboardEvent('keydown', { key: 'd' }))")
      const sample = async (width, height) => {
        await resize(width, height)
        await until(`${measure}?.viewport[2] === ${width - 1} && ${measure}?.viewport[3] === ${height - 1}`, 'Landscape frame did not resize')
        await wait(140)
        const result = await evaluate(measure)
        if (!baseline) {
          const { available, viewportCenter, availableCenter, cinematicCenter, inset } = result.reservations
          assert.ok(availableCenter.every((value, axis) => Math.abs(value - viewportCenter[axis]) < .02))
          for (let axis = 0; axis < 2; axis++) assert.ok(Math.abs(cinematicCenter[axis] - viewportCenter[axis]) < .02)
          assert.ok(Math.abs(inset.top - inset.bottom) < .02 && Math.abs(inset.left - inset.right) < .02)
          assert.ok(Math.abs(inset.top - result.playback) < .02 && available[2] > 0 && available[3] > 0)
          if (result.caption && !result.warning) {
            const [x,y,w,h] = result.caption
            const [sx,sy,sw,sh] = result.safe
            assert.ok(x >= sx - .2 && y >= sy - .2 && x + w <= sx + sw + .2 && y + h <= sy + sh + .2, JSON.stringify(result))
          }
        }
        samples.push({ instrument, width, height, ...result })
        return result
      }
      for (const [width, height] of baseline ? [[1440,900]] : sizes) {
        await sample(width, height)
        if (output && instrument === 'strings' && width === 1440) {
          const capture = await page.send('Page.captureScreenshot', { format: 'png' })
          await writeFile(join(output, 'strings-1440x900.png'), Buffer.from(capture.result.data, 'base64'))
        }
      }
      if (!baseline && instrument === 'strings') {
        const first = await sample(1440, 900)
        for (let width = 1280; width <= 1640; width += 40) await sample(width, 900)
        const last = await sample(1440, 900)
        assert.deepEqual(last.cinematic, first.cinematic)
        await evaluate("document.querySelector('.atlas-transport').style.minHeight = '78px'")
        await until(`${measure}?.playback >= 78`, 'Transport height did not update')
        const changed = await sample(1440, 900)
        assert.ok(changed.reservations.inset.top >= 78)
      }
    }
    if (output) await writeFile(join(output, 'measurements.json'), JSON.stringify(samples, null, 2) + '\n')
    if (!baseline) {
      const empty = samples.find(sample => sample.instrument === 'strings' && sample.width === 1440)
      for (const count of [4, 19]) {
        await resize(1440, 900)
        await page.send('Page.navigate', { url: origin + '/strings?entries=' + count })
        await until("Boolean(document.querySelector('.production-map-ensemble[data-ready] li'))", 'Ensemble did not mount')
        await evaluate("window.dispatchEvent(new KeyboardEvent('keydown', { key: 'd' }))")
        const result = await until(measure, 'Ensemble framing unavailable')
        assert.deepEqual(result.reservations, empty.reservations)
        assert.deepEqual(result.cinematic, empty.cinematic)
        if (count === 19) assert.ok(await evaluate(`(() => {
          const list = document.querySelector('.atlas-ensemble-list')
          return list.scrollHeight > list.clientHeight
        })()`), 'The many-entry fixture should overflow')
      }
    }
    console.log(`Captured ${samples.length} landscape navigation measurements.`)
  } else if (landscapeFraming) {
    await until("Boolean(document.querySelector('.production-orchestra-map__canvas canvas'))", 'Production map unavailable')
    await evaluate("window.dispatchEvent(new KeyboardEvent('keydown', { key: 'd' }))")
    await page.send('Emulation.setDeviceMetricsOverride', { width: 667, height: 375, deviceScaleFactor: 1, mobile: false })
    await goTo('/strings/cello')
    const measure = `(() => {
      const guides = document.querySelector('.production-orchestra-map__guides');
      if (guides?.dataset.focus !== 'cello') return null;
      const [viewport, frame, safe, nodes, ensemble, mirror] = [...guides.querySelectorAll('rect')].map(rect =>
        ['x', 'y', 'width', 'height'].map(attribute => Number(rect.getAttribute(attribute))));
      const host = document.querySelector('.production-map-content');
      const art = document.querySelector('.production-orchestra-artwork__figure:not([hidden]) img');
      const heading = host.querySelector('h1'), button = host.querySelector('.circular-action');
      if (!heading || !button || !art?.naturalWidth || !guides.querySelector('[data-protected-bounds]').hasAttribute('d')) return null;
      const rect = element => { const { x, y, width, height } = element.getBoundingClientRect(); return [x, y, width, height]; };
      const [ax, ay, aw, ah] = rect(art);
      return { viewport, frame, safe, nodes, ensemble, mirror, caption: rect(host.firstElementChild), hit: rect(button)[2],
        surface: rect(button.firstElementChild)[2], title: parseFloat(getComputedStyle(heading).fontSize),
        breadcrumb: parseFloat(getComputedStyle(host.querySelector('.map-content-parent')).fontSize),
        visible: getComputedStyle(host).visibility === 'visible',
        artwork: [(ax - nodes[0]) / nodes[2], (ay - nodes[1]) / nodes[2], aw / nodes[2], ah / nodes[2]] };
    })()`
    const storage = "localStorage.getItem('orchestra-atlas.camera-calibration.v1')"
    const saved = await evaluate(storage)
    const close = (a, b) => Math.abs(a - b) < .15
    const inside = (a, b) => a[0] >= b[0] - .15 && a[1] >= b[1] - .15 &&
      a[0] + a[2] <= b[0] + b[2] + .15 && a[1] + a[3] <= b[1] + b[3] + .15
    let phone, artwork
    for (const [width, height] of [[667, 375], [755, 381], [844, 390], [901, 409], [952, 427], [1024, 768], [1366, 768], [1920, 1080], [2560, 1080], [667, 375]]) {
      await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
      const sample = await until(`(() => {
        const sample = ${measure};
        return sample?.viewport[2] === ${width - 1} && sample.viewport[3] === ${height - 1} && sample.visible && sample;
      })()`, `Landscape caption unavailable at ${width} × ${height}`)
      const { frame, safe, nodes, caption, ensemble, mirror } = sample
      assert.ok(close(frame[0] * 2 + frame[2], width) && close(safe[0] * 2 + safe[2], width))
      assert.ok(close(frame[1] * 2 + frame[3], height))
      assert.ok(close(ensemble[0] + mirror[0] + ensemble[2], width) && close(ensemble[2], mirror[2]))
      assert.ok(inside(caption, safe) && inside(nodes, safe), `Protected content escaped at ${width} × ${height}`)
      assert.ok(caption[0] + caption[2] <= nodes[0] || nodes[0] + nodes[2] <= caption[0] ||
        caption[1] + caption[3] <= nodes[1] || nodes[1] + nodes[3] <= caption[1], 'Caption overlaps active nodes')
      assert.ok(sample.hit >= 43.99 && sample.breadcrumb >= 11)
      phone ??= sample
      if (width === 1024) assert.ok(phone.title < sample.title && phone.surface < sample.surface)
      artwork ??= sample.artwork
      sample.artwork.forEach((value, i) => assert.ok(Math.abs(value - artwork[i]) < .001))
    }
    await evaluate(`(() => {
      const style = document.querySelector('.production-orchestra-map__canvas').style;
      for (const [edge, pixels] of [['left', 28], ['right', 12], ['top', 18], ['bottom', 16]]) {
        style.setProperty('--map-safe-' + edge, pixels + 'px');
      }
    })()`)
    await page.send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 1, mobile: false })
    const inset = await until(`(() => {
      const sample = ${measure};
      return sample?.viewport[2] === 843 && sample.visible && sample;
    })()`, 'Landscape framing did not pick up device insets')
    assert.ok(inset.frame[0] >= 28 && inset.frame[1] >= 18 && close(inset.frame[0] * 2 + inset.frame[2], 844))
    assert.ok(inside(inset.caption, inset.safe) && inside(inset.nodes, inset.safe))
    await page.send('Emulation.setDeviceMetricsOverride', { width: 340, height: 125, deviceScaleFactor: 1, mobile: false })
    await until(`(() => {
      const guides = document.querySelector('.production-orchestra-map__guides');
      return Number(guides.querySelector('rect')?.getAttribute('width')) === 339 &&
        guides.querySelector('[data-framing-constraint]').textContent.includes('readable size');
    })()`, 'The development guide did not report an impossible fit')
    assert.equal(await evaluate(storage), saved)
    console.log('Passed compact, tablet, desktop and ultrawide landscape framing, device insets, and shared caption sizing.')
  } else if (portraitCentering) {
    const { writeFile, mkdir } = await import('node:fs/promises')
    const origin = process.env.ATLAS_PREVIEW_URL ?? 'http://127.0.0.1:4174'
    const output = process.env.ATLAS_PORTRAIT_CAPTURE
    const baseline = process.env.ATLAS_FRAMING_BASELINE === '1'
    if (output) await mkdir(output, { recursive: true })
    const measure = `(() => {
      const guides = document.querySelector('.production-orchestra-map__guides')
      if (!guides?.dataset.focus) return null
      const [viewport, frame, safe, nodes, ensemble] = Array.from(guides.querySelectorAll('rect'), rect =>
        ['x', 'y', 'width', 'height'].map(attribute => Number(rect.getAttribute(attribute))))
      const availableBottom = Number(guides.querySelector('[data-playback-outline]').getAttribute('d')?.match(/^M[^ ]+ ([^H]+)/)?.[1])
      const [x, y, width, height] = frame
      return { viewport, frame, safe, nodes, ensemble, focus: guides.dataset.focus,
        upper: y - ensemble[1] - ensemble[3], lower: availableBottom - y - height,
        warning: guides.querySelector('[data-framing-constraint]').textContent }
    })()`
    const resize = (width, height) => page.send('Emulation.setDeviceMetricsOverride', {
      width, height, deviceScaleFactor: width < 500 ? 2 : 1, mobile: false,
    })
    const results = []
    const sizes = [[390,650], [390,740], [390,844], [390,932], [390,1000],
      [375,667], [360,640], [393,852], [430,932], [768,1024], [820,1180]]
    const routes = [['orchestra','/'], ['horn','/brass/horn'], ['strings','/strings'], ['brass','/brass'],
      ['violin','/strings/violin'], ['contrabass','/strings/contrabass'], ['trombone','/brass/trombone']]
    for (const [instrument, path] of baseline ? routes.slice(0, 2) : routes) {
      await resize(390, 650)
      await page.send('Page.navigate', { url: origin + path })
      await until("Boolean(document.querySelector('.production-orchestra-map__canvas canvas') && document.querySelector('.production-map-ensemble[data-ready]'))", 'Map did not mount')
      await evaluate("window.dispatchEvent(new KeyboardEvent('keydown', { key: 'd' }))")
      const storage = "localStorage.getItem('orchestra-atlas.camera-calibration.v1')"
      const saved = await evaluate(storage)
      const sample = async (width, height) => {
        await resize(width, height)
        await until(`${measure}?.viewport[2] === ${width - 1} && ${measure}?.viewport[3] === ${height - 1}`, 'Portrait frame did not resize')
        await wait(120)
        const result = await evaluate(measure)
        if (!baseline) assert.ok(Math.abs(result.upper - result.lower) < .15, JSON.stringify(result))
        return result
      }
      for (const [width, height] of baseline ? [[390,650], [390,1000]] : sizes) {
        results.push({ instrument, width, height, ...await sample(width, height) })
        if (output && (instrument === 'orchestra' || instrument === 'horn') && width === 390 && [650,1000].includes(height)) {
          const capture = await page.send('Page.captureScreenshot', { format: 'png' })
          await writeFile(join(output, `${instrument}-${width}x${height}.png`), Buffer.from(capture.result.data, 'base64'))
        }
      }
      if (!baseline && instrument === 'orchestra') {
        const first = await sample(390, 650)
        for (let h = 675; h <= 1000; h += 25) await sample(390, h)
        const again = await sample(390, 650)
        assert.deepEqual(again.frame, first.frame)
      }
      assert.equal(await evaluate(storage), saved)
    }
    if (output) await writeFile(join(output, 'measurements.json'), JSON.stringify(results, null, 2) + '\n')
    console.log(`Captured ${results.length} portrait measurements`)
  } else if (portraitFraming) {
    await until("Boolean(document.querySelector('.production-orchestra-map__canvas canvas'))", 'Production map unavailable')
    const press = key => evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', { key: '${key}' }))`)
    await press('d')
    const measure = `(() => {
      const guides = document.querySelector('.production-orchestra-map__guides');
      if (guides?.dataset.focus !== 'violin') return null;
      const [viewport, frame, safe, nodes, ensemble] = [...guides.querySelectorAll('rect')].map(rect =>
        ['x', 'y', 'width', 'height'].map(attribute => Number(rect.getAttribute(attribute))));
      const host = document.querySelector('.production-map-content');
      const art = document.querySelector('.production-orchestra-artwork__figure:not([hidden]) img');
      const protectedOutline = guides.querySelector('[data-protected-bounds]');
      if (!host?.firstElementChild || !art?.complete || !art.naturalWidth || !protectedOutline.hasAttribute('d')) return null;
      const image = art.getBoundingClientRect(), caption = host.firstElementChild.getBoundingClientRect();
      return { viewport, frame, safe, nodes, ensemble, caption: [caption.x, caption.y, caption.width, caption.height],
        visible: getComputedStyle(host).visibility === 'visible',
        artwork: [(image.x - nodes[0]) / nodes[2], (image.y - nodes[1]) / nodes[2],
          image.width / nodes[2], image.height / nodes[2]] };
    })()`
    await page.send('Emulation.setDeviceMetricsOverride', { width: 375, height: 667, deviceScaleFactor: 1, mobile: false })
    await goTo('/strings/violin')
    const storage = "localStorage.getItem('orchestra-atlas.camera-calibration.v1')"
    const original = await evaluate(storage)
    const close = (a, b) => Math.abs(a - b) < .15
    const inside = (a, b) => a[0] >= b[0] - .15 && a[1] >= b[1] - .15 &&
      a[0] + a[2] <= b[0] + b[2] + .15 && a[1] + a[3] <= b[1] + b[3] + .15
    let artwork
    for (const [width, height] of [[375, 667], [393, 760], [410, 840], [427, 952], [500, 979], [640, 1000], [768, 1024], [375, 667]]) {
      await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
      const sample = await until(`(() => {
        const sample = ${measure};
        return sample?.viewport[2] === ${width - 1} && sample.viewport[3] === ${height - 1} && sample.visible && sample;
      })()`, `Caption unavailable at ${width} × ${height}`)
      const { frame, ensemble, safe, nodes, caption } = sample
      const topSpace = frame[1] - ensemble[1] - ensemble[3]
      const bottomSpace = height - 52.8 - frame[1] - frame[3]
      assert.ok(close(topSpace, bottomSpace), `Unbalanced frame at ${width} × ${height}`)
      assert.ok(Math.abs(frame[2] / frame[3] - .7) < .001)
      assert.ok(inside(caption, safe) && inside(nodes, safe), `Protected content escaped at ${width} × ${height}`)
      assert.ok(caption[0] + caption[2] <= nodes[0] || nodes[0] + nodes[2] <= caption[0] ||
        caption[1] + caption[3] <= nodes[1] || nodes[1] + nodes[3] <= caption[1], 'Caption overlaps active nodes')
      artwork ??= sample.artwork
      sample.artwork.forEach((value, i) => assert.ok(Math.abs(value - artwork[i]) < .001))
    }
    await evaluate(`(() => {
      const style = document.querySelector('.production-orchestra-map__canvas').style;
      for (const [edge, pixels] of [['left', 20], ['top', 22], ['bottom', 16]]) {
        style.setProperty('--map-safe-' + edge, pixels + 'px');
      }
    })()`)
    await page.send('Emulation.setDeviceMetricsOverride', { width: 376, height: 667, deviceScaleFactor: 1, mobile: false })
    const insetFrame = await until(`(() => {
      const sample = ${measure};
      return sample?.viewport[2] === 375 && sample.visible && sample;
    })()`, 'The asymmetric safe insets were not fitted')
    assert.ok(insetFrame.ensemble[1] >= 22 && insetFrame.frame[0] >= 20)
    assert.ok(inside(insetFrame.caption, insetFrame.safe) && inside(insetFrame.nodes, insetFrame.safe))
    await evaluate(`(() => {
      const style = document.querySelector('.production-orchestra-map__canvas').style;
      for (const edge of ['left', 'top', 'bottom']) style.removeProperty('--map-safe-' + edge);
    })()`)
    await page.send('Emulation.setDeviceMetricsOverride', { width: 375, height: 667, deviceScaleFactor: 1, mobile: false })
    await until(`(() => {
      const sample = ${measure};
      return sample?.viewport[2] === 374 && sample.visible && sample;
    })()`, 'The portrait frame did not restore after clearing insets')
    assert.equal(await evaluate(storage), original)
    const captionTransform = "document.querySelector('.production-map-content').style.transform"
    const protectedTransform = await evaluate(captionTransform)
    await press('c')
    const calibrationCaption = await until(`(() => {
      const sample = ${measure};
      return !document.querySelector('.map-camera-calibration').hidden &&
        ${captionTransform} !== ${JSON.stringify(protectedTransform)} && sample?.visible && sample.caption;
    })()`, 'The authored caption was not exposed in calibration')
    const [left, top, captionWidth, captionHeight] = calibrationCaption
    const point = {
      x: (Math.max(1, left) + Math.min(374, left + captionWidth)) / 2,
      y: (Math.max(1, top) + Math.min(666, top + captionHeight)) / 2,
    }
    const hit = await evaluate(`document.elementFromPoint(${point.x}, ${point.y})?.closest('.production-map-content')?.className`)
    assert.equal(hit, 'production-map-content', `Calibration drag origin missed the caption at ${JSON.stringify(calibrationCaption)}`)
    await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 })
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: point.x, y: 640, button: 'left', buttons: 1 })
    const outside = await until(`(() => {
      const sample = ${measure};
      return sample && sample.caption[1] + sample.caption[3] > sample.safe[1] + sample.safe[3] + 20 && sample;
    })()`, 'Calibration should allow dragging the caption outside the safe area')
    await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: point.x, y: 640, button: 'left' })
    assert.ok(outside.visible)
    await press('c')
    const saved = await evaluate(storage)
    assert.ok(JSON.parse(saved).instruments.violin.portrait.content)
    await until(`(() => {
      const sample = ${measure};
      return sample?.visible && sample.caption[1] + sample.caption[3] <= sample.safe[1] + sample.safe[3] + .15;
    })()`, 'Closing calibration did not restore protected fitting')
    assert.equal(await evaluate(storage), saved)
    console.log('Passed portrait framing, protected captions, stable illustration proportions, and calibration persistence.')
  } else if (orchestraCamera) {
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1000, height: 640, deviceScaleFactor: 1, mobile: false })
    const press = key => evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', { key: '${key}' }))`)
    const selection = `[...document.querySelectorAll('.production-orchestra-map__guides rect')].at(3)`
    const bounds = `['x', 'y', 'width', 'height'].map(attribute => Number(${selection}.getAttribute(attribute)))`
    const readout = "document.querySelector('[data-camera-readout]').textContent"
    const showFrame = async () => {
      await until("Boolean(document.querySelector('.production-orchestra-map__canvas canvas'))", 'Production map unavailable')
      await press('d')
      await until(`Boolean(${selection}?.hasAttribute('width'))`, 'Full-orchestra frame unavailable')
    }
    await showFrame()
    const original = await evaluate(bounds)
    await press('c')
    await until(`${readout}.includes('Full orchestra · landscape')`, 'Full-orchestra calibration unavailable')
    const point = { x: 500, y: 310 }
    await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', ...point, deltaX: 0, deltaY: 120 })
    const zoomed = await until(`${bounds}[2] < ${original[2]} - 5 && ${bounds}`, 'The orchestra did not zoom out')
    await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 })
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: point.x + 12, y: point.y + 14, button: 'left', buttons: 1 })
    const calibrated = await until(`${bounds}[1] > ${zoomed[1]} + 10 && ${bounds}`, 'The orchestra did not pan')
    await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: point.x + 12, y: point.y + 14, button: 'left', clickCount: 1 })
    await press('e')
    const fragment = JSON.parse(await until("document.querySelector('.map-camera-calibration textarea').value", 'No orchestra camera export'))
    assert.ok(fragment.orchestra.landscape.camera.zoom < 1)
    assert.ok(fragment.orchestra.landscape.camera.y > .5)
    const matches = expected => until(`Boolean(${selection}) && ${bounds}.every((value, i) =>
      Math.abs(value - ${JSON.stringify(expected)}[i]) < .02)`, 'The orchestra camera did not match its saved pose')
    await press('c')
    await matches(calibrated)
    await page.send('Page.reload')
    await showFrame()
    await matches(calibrated)
    await press('c')
    await until(`${readout}.includes('modified')`, 'Reloaded calibration unavailable')
    await press('r')
    await matches(original)

    const inwardZoom = await evaluate(`(async () => {
      const { frameMap } = await import('/src/modules/orchestra-map/composition/framing.ts');
      const { calibrationExport, calibrationPose } = await import('/src/dev/map-diagnostics/camera-calibration.ts');
      const { createOrchestraPositions } = await import('/src/modules/orchestra-map/rendering/seating.ts');
      const { orchestraSceneConfig } = await import('/src/modules/orchestra-map/config.ts');
      const { groupBounds } = await import('/src/modules/orchestra-map/composition/composition.ts');
      const nodes = createOrchestraPositions({ ...orchestraSceneConfig, showConductor: false });
      const selected = groupBounds(nodes);
      const glow = groupBounds(nodes, 1.35);
      return [[1000, 640], [1440, 900], [1920, 850], [390, 844]].some(([width, height]) => {
        const frame = camera => frameMap(width, height, orchestraSceneConfig.camera.fov,
          orchestraSceneConfig.camera.desktopOccupancy, nodes, selected, { level: 'orchestra' }, undefined, glow, camera);
        const initial = frame();
        const adjustment = { x: .6, y: .4, zoom: 1.03 };
        if (!calibrationExport(initial, adjustment)) return false;
        const preview = calibrationPose(initial, adjustment);
        const authored = frame(adjustment);
        return authored.position[2] < initial.position[2] &&
          authored.position.every((value, i) => Math.abs(value - [preview.x, preview.y, preview.z][i]) < 1e-8);
      });
    })()`)
    assert.ok(inwardZoom, 'An exportable zoom above the default must reproduce the preview camera')
    console.log('Passed full-orchestra camera pan, zoom, export, reload, and reset.')
  } else if (percussionTitles) {
    await until("Boolean(document.querySelector('.production-orchestra-map__canvas canvas'))", 'Production map unavailable')
    await evaluate("window.dispatchEvent(new KeyboardEvent('keydown', { key: 'd' }))")
    for (const [width, height] of [[1440, 900], [360, 480]]) {
      await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
      await until(`Number(document.querySelector('.production-orchestra-map__guides rect')?.getAttribute('width')) === ${width - 1}`, 'Title viewport unavailable')
      await goTo('/brass/horn')
      const [, actionWidth] = await contentSizing('Horn')
      for (const [slug, firstLine] of [['pitched-percussion', 'Pitched'], ['unpitched-percussion', 'Unpitched']]) {
        await goTo(`/percussion/${slug}`)
        const [fontSize, diameter] = await contentSizing(`${firstLine}\npercussions`)
        assert.ok(fontSize >= 20)
        assert.equal(diameter, actionWidth)
        const lines = await evaluate(`(() => {
          const heading = document.querySelector('.map-composition-content h1');
          return heading.getBoundingClientRect().height / parseFloat(getComputedStyle(heading).lineHeight);
        })()`)
        assert.ok(Math.abs(lines - 2) < .02, `Expected two lines for ${firstLine} percussions, got ${lines}`)
      }
    }
    console.log('Passed the two-line percussion captions in landscape and portrait.')
  } else if (productionIsolation) {
    const origin = process.env.ATLAS_PREVIEW_URL ?? 'http://127.0.0.1:4177'
    const switching = process.env.ATLAS_SWITCH_BUILD === '1'
    await page.send('Network.enable')
    await page.send('Network.setBlockedURLs', { urls: ['*.m4a*', '*.mp3*', '*.opus*', '*.wav*', '*.ogg*'] })
    await installAudioFixture()
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `
      const keys = {
        'orchestra-atlas.camera-calibration.v1': { orchestra: { landscape: { camera: { x: .23, y: .61, zoom: .8 } } }, families: {}, instruments: {} },
        'atlas.inspector-composition-editor.v1': { draft: { timpani: { landscape: { model: { rotation: [8, 24, 0], scale: .2 } } } } },
        'atlas.hotspot-composition-editor.v1': { version: 1, draft: { timpani: { 'hotspot-1': { landscape: { position: [-.8, .8] } } } } },
        'atlas.composition-editor.v1': {},
        'orchestra-atlas:hotspot-draft:timpani:3d/timpani/timpani.glb': { hotspots: [] }
      };
      const get = Storage.prototype.getItem, set = Storage.prototype.setItem;
      const remove = Storage.prototype.removeItem;
      if (!sessionStorage.isolationSeeded) {
        for (const [key, value] of Object.entries(keys)) set.call(localStorage, key, JSON.stringify(value));
        sessionStorage.isolationSeeded = '1';
      }
      window.calibrationAccess = [];
      window.checkDraftBytes = () => Object.entries(keys).every(([key, value]) => get.call(localStorage, key) === JSON.stringify(value));
      for (const [name, method] of [['getItem', get], ['setItem', set], ['removeItem', remove]]) {
        Storage.prototype[name] = function (key, ...args) {
          if (Object.hasOwn(keys, key)) window.calibrationAccess.push([name, key]);
          return method.call(this, key, ...args);
        };
      }
      window.keyListeners = 0;
      const listen = EventTarget.prototype.addEventListener;
      EventTarget.prototype.addEventListener = function (type, ...args) {
        if (type === 'keydown') window.keyListeners++;
        return listen.call(this, type, ...args);
      };
    ` })
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
    const key = value => evaluate(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: '${value}', bubbles: true }))`)
    const noEditor = () => evaluate("!document.querySelector('[data-calibration-layer], .map-camera-calibration, .inspector-calibration, .instrument-explore__debug, .map-debug-ui')")
    await page.send('Page.navigate', { url: origin + (process.env.ATLAS_STARTUP_ONLY ? '/' : '/dev/activity-review?composition-editor&audio-engine&standalone-map&instrument-inspector&style-preview&debug=true&forceQuality=2') })
    await until("Boolean(document.querySelector('.production-orchestra-map__canvas canvas'))", 'Production fallback did not mount')
    const startup = await evaluate(`({
      scripts: performance.getEntriesByType('resource').filter(entry => /\\.js(?:\\?|$)/.test(entry.name)).length,
      styles: performance.getEntriesByType('resource').filter(entry => /\\.css(?:\\?|$)/.test(entry.name)).length,
      keyListeners: window.keyListeners
    })`)
    console.log('Production startup request sample', JSON.stringify(startup))
    await key('c')
    assert.equal(await evaluate(`(() => {
      const event = new KeyboardEvent('keydown', { code: 'KeyE', key: 'E', shiftKey: true, altKey: true, metaKey: true, cancelable: true })
      window.dispatchEvent(event)
      return event.defaultPrevented
    })()`), false)
    assert.equal(await noEditor(), true)
    assert.deepEqual(await evaluate('window.calibrationAccess'), [])
    assert.equal(await evaluate('window.checkDraftBytes()'), true)
    if (!process.env.ATLAS_STARTUP_ONLY) {
      for (const shortcut of ['c', 'p', 'd', 'h', 'i', 'm', 'u', 'r', 'e']) await key(shortcut)
      assert.equal(await noEditor(), true)
      await goTo('/percussion')
      await until("document.querySelector('.map-composition-content h1')?.textContent === 'Percussions'", 'Production family navigation failed')
      await goTo('/percussion/timpani')
      const pin = "document.querySelector('.production-map-caption-slot button[data-caption-pin]')"
      await until(`Boolean(${pin})`, 'Instrument pin did not appear')
      await evaluate(`(${pin}).click()`)
      await until("Boolean(document.querySelector('.atlas-ensemble [aria-label=\"Explore Timpani\"]'))", 'Pinned instrument did not appear')
      await page.send('Page.reload')
      await until("Boolean(document.querySelector('.atlas-ensemble [aria-label=\"Explore Timpani\"]'))", 'Pinned instrument did not survive reload')
      const inspect = "document.querySelector('.map-composition-content [aria-label=\"Explore Timpani\"]')"
      await until(`Boolean(${inspect}) && !${inspect}.closest('[inert]')`, 'Production Inspect action unavailable')
      await evaluate(`(${inspect}).click()`)
      await until("Boolean(document.querySelector('.atlas-miniature-return') && document.querySelector('.instrument-anchor[aria-label=Pedal]'))", 'Production model did not settle')
      await key('c')
      await evaluate("document.querySelector('.instrument-anchor[aria-label=Pedal]').click()")
      await until("document.querySelector('.instrument-anatomy-label h3')?.textContent === 'Pedal'", 'Production hotspot unavailable')
      assert.equal(await noEditor(), true)
      assert.deepEqual(await evaluate('window.calibrationAccess'), [])
      assert.equal(await evaluate('window.checkDraftBytes()'), true)
      await key('Escape')
      await until("Boolean(document.querySelector('.atlas-miniature-return:not([inert])'))", 'Production hotspot did not dismiss')
      await evaluate("document.querySelector('.atlas-miniature-return').click()")
      await until("location.pathname === '/percussion/timpani' && Boolean(document.querySelector('button[data-caption-pin][aria-pressed=true]'))", 'Production Map return failed')
      await evaluate(`(${pin}).click()`)
      await until("!document.querySelector('.atlas-ensemble [aria-label=\"Explore Timpani\"]')", 'Production ensemble removal failed')
      assert.equal(await evaluate("performance.getEntriesByType('resource').some(entry => /\\/(?:src\\/dev|dev\\/).*\\.(?:js|css|tsx?)/.test(new URL(entry.name).pathname))"), false)
      assert.deepEqual(await evaluate('window.calibrationAccess'), [])
      if (switching) {
        await evaluate("fetch('/__atlas_switch?target=dev')")
        await page.send('Page.navigate', { url: origin + '/' })
        await until("Boolean(document.querySelector('.map-camera-calibration'))", 'Development calibration did not load at the same origin')
        await key('c')
        await until("document.querySelector('[data-camera-readout]')?.textContent.includes('x 0.230')", 'Development did not restore the seeded Map draft')
        assert.equal(await evaluate('window.checkDraftBytes()'), true)
        assert.ok(await evaluate("window.calibrationAccess.some(([operation, key]) => operation === 'getItem' && key === 'orchestra-atlas.camera-calibration.v1')"))
      }
      console.log('Verified production routes, disabled shortcuts, untouched drafts, ensemble persistence, hotspot and return.')
    }
  } else if (stage45DevRoutes) {
    await page.send('Network.enable')
    await page.send('Network.setBlockedURLs', { urls: ['*.m4a*', '*.opus*', '*.mp3*', '*.wav*', '*.ogg*'] })
    for (const [path, heading] of [
      ['/?style-preview', 'Style foundations'],
      ['/dev/liquid-orb', 'Liquid light · Filled nodes'],
      ['/dev/activity-review', 'Activity analysis & review'],
    ]) {
      await page.send('Page.navigate', { url: 'http://127.0.0.1:4174' + path })
      await until(`document.querySelector('h1')?.textContent === ${JSON.stringify(heading)}`, `Development route did not mount: ${path}`)
      assert.equal(await evaluate("Boolean(document.querySelector('.production-orchestra-map'))"), false)
    }
    for (const [path, ready] of [
      ['/?composition-editor', "document.querySelector('.composition-workspace') && document.querySelector('iframe')"],
      ['/?standalone-map', "document.querySelector('.production-orchestra-map canvas')"],
      ['/?audio-engine', "document.querySelector('h1')?.textContent === 'Audio Engine'"],
      ['/?instrument-inspector&debug=true', "document.querySelector('select')"],
      ['/examples/model-inspector/', "document.querySelector('#viewer') && document.querySelector('#load')"],
    ]) {
      await page.send('Page.navigate', { url: 'http://127.0.0.1:4174' + path })
      await until(`Boolean(${ready})`, `Development tool did not mount: ${path}`)
    }
    console.log('Relocated style preview, Liquid Orb study and activity review mounted at their existing URLs.')
    console.log('Illustration workspace, standalone Map, Audio Lab, Inspector Lab and generic model example mounted.')
  } else if (captionFailure) {
    const origin = process.env.ATLAS_PREVIEW_URL ?? 'http://127.0.0.1:4174'
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `
      const fetchModel = window.fetch
      window.fetch = (input, options) => {
        if (new URL(input instanceof Request ? input.url : input, location.href).pathname.endsWith('.glb')) {
          return Promise.reject(new Error('Fixture model load failure'))
        }
        return fetchModel(input, options)
      }
    ` })
    await page.send('Page.navigate', { url: origin + '/brass/horn' })
    const caption = "document.querySelector('.production-map-caption-slot .map-composition-content')"
    await until(`Boolean(${caption}?.checkVisibility({ visibilityProperty: true }) && ${caption}.querySelector('[aria-label="Explore Horn"]'))`, 'Horn caption unavailable')
    await evaluate(`window.captionBeforeFailure = ${caption}; ${caption}.querySelector('[aria-label="Explore Horn"]').click()`)
    await until("Boolean(document.querySelector('.atlas-explore-recovery'))", 'Model failure should provide return navigation')
    assert.equal(await evaluate(`${caption}.dataset.captionPhase`), 'preparing', 'Failure should preserve the navigation title and action semantics')
    await evaluate("document.querySelector('.atlas-explore-recovery').click()")
    await until(`location.pathname.endsWith('/brass/horn') && ${caption}.dataset.captionPhase === 'map' &&
      getComputedStyle(${caption}.querySelector('[data-caption-pin]')).opacity === '1' && !${caption}.parentElement.inert`,
      'Recovery should restore the caption and its actions')
    assert.equal(await evaluate(`${caption} === window.captionBeforeFailure`), true)
    console.log('Passed caption recovery after model-loading failure under reduced motion.')
  } else if (captionChoreography) {
    const { writeFile, mkdir } = await import('node:fs/promises')
    const origin = process.env.ATLAS_PREVIEW_URL ?? 'http://127.0.0.1:4174'
    const output = process.env.ATLAS_CAPTION_CAPTURE
    if (output) await mkdir(output, { recursive: true })
    const caption = "document.querySelector('.production-map-caption-slot .map-composition-content')"
    const control = label => evaluate(`[...document.querySelectorAll('nav[aria-label="Caption transition preview"] button')].find(button => button.textContent === '${label}').click()`)
    const capture = async name => {
      if (!output) return
      const result = await page.send('Page.captureScreenshot', { format: 'png' })
      await writeFile(join(output, `${name}.png`), Buffer.from(result.result.data, 'base64'))
    }
    const samples = [
      ['horn', '/brass/horn', 1440, 900], ['violin', '/strings/violin', 1024, 768],
      ['clarinet', '/woodwinds/clarinet', 844, 390], ['contrabass', '/strings/contrabass', 390, 844],
      ['trombone', '/brass/trombone', 375, 667], ['long-title', '/percussion/pitched-percussions', 390, 844],
    ]
    for (const [name, path, width, height] of samples) {
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: name === 'long-title' ? 'reduce' : 'no-preference' }] })
      await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
      await page.send('Page.navigate', { url: origin + path + '?caption-transition' })
      if (name === 'long-title') {
        await until(`Boolean(${caption}?.querySelector('h1'))`, 'Long family title did not mount')
        continue
      }
      await until(`Boolean(${caption}?.checkVisibility({ visibilityProperty: true }) && document.querySelector('nav[aria-label="Caption transition preview"]'))`, 'Caption preview did not mount').catch(async error => {
        throw new Error(`${error.message}: ${JSON.stringify(await evaluate(`({
          url: location.href, headings: [...document.querySelectorAll('h1')].map(node => node.textContent),
          preview: Boolean(document.querySelector('nav[aria-label="Caption transition preview"]')),
          caption: ${caption}?.outerHTML.slice(0, 250)
        })`))}`)
      })
      await evaluate(`window.captionNodes = [${caption}, ...${caption}.querySelectorAll('h1, .map-content-parent > svg, .circular-action')]; true`)
      const box = () => evaluate(`${caption}.getBoundingClientRect().toJSON()`)
      const source = await box()
      if (name === 'horn') await capture('horn-map')
      await control('Prepare')
      await until(`Number(getComputedStyle(${caption}.querySelector('[data-caption-pin]')).opacity) === 0`, 'Preparing pin remained visible')
      const prepared = await box()
      assert.deepEqual(prepared, source, 'Preparation must preserve caption geometry')
      if (name === 'horn') await capture('horn-preparation')
      await control('Handoff')
      await until(`Number(getComputedStyle(${caption}).getPropertyValue('--caption-icon-mix')) > .1`, 'Caption crossfade did not start')
      if (name === 'horn') await capture('horn-handoff')
      if (name === 'contrabass') {
        await control('Navigation')
        await until(`Number(getComputedStyle(${caption}).getPropertyValue('--caption-icon-mix')) === 0 &&
          !document.querySelector('[data-caption-tween]')`, 'Interrupted handoff did not reverse')
        const restored = await box()
        assert.ok(Math.hypot(source.left - restored.left, source.top - restored.top) < 1)
        await control('Handoff')
      }
      if (name === 'violin') {
        await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false })
      }
      await until(`Number(getComputedStyle(${caption}).getPropertyValue('--caption-icon-mix')) === 1 && !document.querySelector('[data-caption-tween]')`, 'Inspector caption did not settle')
      assert.equal(await evaluate(`[${caption}, ...${caption}.querySelectorAll('h1, .map-content-parent > svg, .circular-action')].every((node, i) => node === window.captionNodes[i])`), true)
      const action = await evaluate(`(() => {
        const button = ${caption}.querySelector('[data-caption-action]')
        return { inert: button.inert, eye: Boolean(button.querySelector('[data-caption-eye]')) }
      })()`)
      assert.equal(action.inert, !action.eye)
      if (name === 'horn') await capture('horn-inspector')
      await control('Navigation')
      await until(`Number(getComputedStyle(${caption}).getPropertyValue('--caption-icon-mix')) < .9`, 'Caption reverse did not start')
      if (name === 'horn') await capture('horn-return')
      await until(`Number(getComputedStyle(${caption}).getPropertyValue('--caption-icon-mix')) === 0 &&
        !document.querySelector('[data-caption-tween]') && Number(getComputedStyle(${caption}.querySelector('[data-caption-pin]')).opacity) === 1`, 'Map caption did not return')
      if (name !== 'violin') {
        const restored = await box()
        assert.ok(Math.hypot(source.left - restored.left, source.top - restored.top) < 1, 'Return should restore the map position')
      }
    }
    console.log('Passed persistent caption choreography, action availability, resize, and return preview.')
  } else if (captionTween) {
    await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false })
    const origin = process.env.ATLAS_PREVIEW_URL ?? 'http://127.0.0.1:4174'
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `
      const fetchModel = window.fetch
      window.fetch = (input, options) => {
        if (new URL(input instanceof Request ? input.url : input, location.href).pathname.endsWith('.glb')) {
          window.modelHeld = true
          return new Promise(resolve => { window.releaseModel = () => resolve(fetchModel(input, options)) })
        }
        return fetchModel(input, options)
      }
      localStorage.setItem('orchestra-atlas.personal-ensemble', JSON.stringify([
        { group: { level: 'instrument', familyId: 'percussion', instrumentId: 'unpitchedPercussion' }, muted: false },
      ]))
      localStorage.setItem('atlas.inspector-composition-editor.v1', JSON.stringify({
        draft: { trombone: { portrait: { model: { rotation: [0, 0, -42], scale: 1 }, caption: { position: [.40, .72] } } } }
      }));
    ` })
    await page.send('Page.navigate', { url: origin + '/brass/trombone' })
    const caption = "document.querySelector('.production-map-caption-slot .map-composition-content')"
    const explore = `document.querySelector('button[aria-label="Explore Trombone"]')`
    await until(`Boolean(${explore} && ${caption}?.checkVisibility({ visibilityProperty: true }))`, 'Map caption did not become visible')
    const panel = "document.querySelector('.production-map-ensemble')"
    await until(`Boolean(${panel}?.hasAttribute('data-ready') && ${panel}.querySelector('li button span'))`, 'Saved ensemble entry did not appear')
    const style = await evaluate(`(() => {
      const row = ${panel}.querySelector('li')
      const label = row.querySelector('span')
      const style = getComputedStyle(label)
      return { heading: Boolean(${panel}.querySelector('h2')), actions: row.querySelectorAll('button').length,
        wrap: style.whiteSpace, overflow: style.textOverflow, clipped: label.scrollWidth > label.clientWidth }
    })()`)
    assert.deepEqual(style, { heading: false, actions: 1, wrap: 'nowrap', overflow: 'ellipsis', clipped: true })
    const panelRect = () => evaluate(`${panel}.getBoundingClientRect().toJSON()`)
    const portraitPanel = await panelRect()
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
    await until("!matchMedia('(prefers-reduced-motion: reduce)').matches", 'Chromium did not enable motion')
    await evaluate(`(async () => {
      const url = performance.getEntriesByType('resource').find(entry => new URL(entry.name).pathname.endsWith('/three.js'))?.name
      const { Scene } = await import(url)
      const update = Scene.prototype.updateMatrixWorld
      window.nodeAlphaBuffers = new Set()
      Scene.prototype.updateMatrixWorld = function (...args) {
        if (!window.nodeAlphaBuffers.size) this.traverse(object => {
          const light = object.geometry?.getAttribute('orbLight')
          if (light) window.nodeAlphaBuffers.add(light)
        })
        return update.apply(this, args)
      }
    })()`)
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 105, y: 205 })
    await until(`window.nodeAlphaBuffers.size > 0`, 'Could not read the miniature node attributes')
    await wait(300)
    await evaluate(`(() => {
      const node = ${caption}
      const getPosition = () => { const { left, top } = node.getBoundingClientRect(); return [left, top] }
      window.captionIdentity = [node, ...node.querySelectorAll('h1, .map-content-parent > svg, .circular-action')]
      window.captionSlots = () => [...node.querySelectorAll('.circular-action')].map(button => ({
        x: button.getBoundingClientRect().left - node.getBoundingClientRect().left,
        opacity: Number(getComputedStyle(button).opacity),
      }))
      window.mapCaptionSlots = window.captionSlots()
      window.captionTween = { from: getPosition(), positions: [], writes: [], modelOpacity: [], modelScales: [], mapScales: [], finished: false }
      const observer = new MutationObserver(() => {
        if (window.captionTween.finished) return observer.disconnect()
        const [x, y] = node.parentElement.style.translate.split(' ').map(value => parseFloat(value))
        if (Number.isFinite(x) && Number.isFinite(y)) window.captionTween.writes.push([x, y])
      })
      observer.observe(node.parentElement, { attributes: true, attributeFilter: ['style'] })
      const measure = () => {
        if (!window.captionTween.finished) {
          window.captionTween.positions.push(getPosition())
          window.captionTween.modelOpacity.push(Number(getComputedStyle(document.querySelector('.production-orchestra-map__explorer')).opacity))
          const canvas = document.querySelector('.instrument-explore__model-canvas canvas')
          window.captionTween.modelScales.push(canvas ? Number(getComputedStyle(canvas).scale) : null)
          window.captionTween.mapScales.push(window.miniScale())
          requestAnimationFrame(measure)
        }
      }
      requestAnimationFrame(measure)
      window.inactiveNodes = [...window.nodeAlphaBuffers].flatMap(buffer =>
        Array.from({ length: buffer.count }, (_, index) => ({ buffer, index })).filter(({ buffer, index }) => buffer.getW(index) === 0)
      )
      window.inactiveAlpha = () => Math.max(...window.inactiveNodes.map(({ buffer, index }) => buffer.getW(index)))
      window.miniScale = () => {
        const canvas = document.querySelector('.production-orchestra-map__canvas')
        return canvas.getBoundingClientRect().width / canvas.clientWidth
      }
      const recordFade = () => {
        if (window.inactiveAlpha() > .001) window.contextFadeScale ??= window.miniScale()
        else requestAnimationFrame(recordFade)
      }
      requestAnimationFrame(recordFade)
      ${explore}.click()
    })()`)
    await until(`window.modelHeld && ${panel}.getBoundingClientRect().bottom <= 1 &&
      Number(getComputedStyle(document.querySelector('.production-orchestra-artwork')).opacity) === 0`,
    'The ensemble and illustration did not leave while the model loaded')
    assert.deepEqual(await evaluate(`(() => {
      const { left, top } = ${caption}.getBoundingClientRect()
      return [left, top]
    })()`), await evaluate('window.captionTween.from'))
    assert.equal(await evaluate('window.miniScale()'), 1)
    assert.equal(await evaluate('window.inactiveAlpha()'), 0)
    await until('window.captionSlots()[0].opacity === 0', 'The pin did not fade during preparation')
    assert.deepEqual(await evaluate('window.captionSlots().map(slot => slot.x)'), await evaluate('window.mapCaptionSlots.map(slot => slot.x)'))
    assert.equal(await evaluate(`getComputedStyle(document.querySelector('.production-orchestra-map__explorer')).visibility`), 'hidden')
    await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
    await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
    await until(`location.pathname.endsWith('/brass/trombone') && window.captionSlots()[0].opacity > .99 &&
      !document.querySelector('.production-orchestra-map').hasAttribute('data-preparing-inspector') && !${caption}.parentElement.inert`,
      'Canceling model preparation should restore the pin and map presentation').catch(async error => {
      throw new Error(`${error.message}: ${JSON.stringify(await evaluate(`({
        path: location.pathname, phase: ${caption}.dataset.captionPhase, pin: window.captionSlots()[0],
        preparing: document.querySelector('.production-orchestra-map').hasAttribute('data-preparing-inspector')
      })`))}`)
    })
    await evaluate(`${explore}.click()`)
    await until(`${caption}.dataset.captionPhase === 'preparing' && window.captionSlots()[0].opacity === 0`, 'Re-entry should prepare the same caption again')
    await evaluate('window.releaseModel()')
    await until(`(() => {
      const node = ${caption};
      const { left, top } = node?.getBoundingClientRect() ?? {};
      const playback = document.querySelector('.atlas-transport')?.getBoundingClientRect().top;
      return node?.dataset.captionMode === 'explore' && Math.abs(left - 156) < 1 && Math.abs(top - playback * .72) < 1;
    })()`, 'Caption did not finish at the authored anchor').catch(async error => {
      const state = await evaluate(`({
        positions: window.captionTween?.positions.slice(-6), reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
        text: document.body.innerText, tween: Boolean(document.querySelector('[data-caption-tween]'))
      })`)
      throw new Error(`${error.message}: ${JSON.stringify(state)}`)
    })
    await until(`Number(getComputedStyle(document.querySelector('.production-orchestra-map__explorer')).opacity) > .99 &&
      !document.querySelector('.atlas-explore-status')`, 'The prepared model was not revealed after the caption')
    const result = await evaluate(`(() => {
      const tween = window.captionTween
      tween.finished = true
      const { left, top } = ${caption}.getBoundingClientRect()
      const playback = document.querySelector('.atlas-transport').getBoundingClientRect().top
      return { ...tween, to: [left, top], authored: [390 * .40, playback * .72] }
    })()`)
    const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
    assert.ok(distance(result.from, result.to) > 20, `The fixture needs distinct map and Inspector positions: ${JSON.stringify({ from: result.from, to: result.to, authored: result.authored })}`)
    assert.ok(distance(result.positions[0], result.from) < 1, 'The caption should start at its visible map position')
    assert.ok([...result.positions, ...result.writes].some(position => distance(position, result.from) > 3 && distance(position, result.to) > 3),
      `The caption should visit intermediate positions: ${JSON.stringify({ from: result.from, to: result.to, frames: result.positions.slice(-8), writes: result.writes.slice(-12) })}`)
    assert.ok(distance(result.to, result.authored) < 1, 'The caption should settle at the saved Inspector anchor')
    assert.ok(result.mapScales.some((scale, index) => scale < .999 && result.modelOpacity[index] === 0),
      'The map should start pulling back before the model appears')
    assert.ok(result.modelScales.some(scale => scale > .96 && scale < 1), 'The model should scale up during its reveal')
    const miniature = await until(`window.contextFadeScale && window.inactiveAlpha() > .01 && document.querySelector('.atlas-miniature-return') && window.miniScale() < .9 &&
      ({ appear: window.contextFadeScale, settled: window.miniScale(), opacity: window.inactiveAlpha() })`, 'Inactive map nodes did not fade into the miniature').catch(async error => {
      const state = await evaluate(`({ count: window.inactiveNodes.length, alpha: window.inactiveAlpha(), appear: window.contextFadeScale, scale: window.miniScale() })`)
      throw new Error(`${error.message}: ${JSON.stringify(state)}`)
    })
    assert.ok(miniature.appear - miniature.settled < .1, 'Inactive nodes should appear late in the map pullback')
    assert.ok(miniature.opacity > .01 && miniature.opacity < 1, `Unexpected miniature node opacity ${miniature.opacity}`)
    await until(`${panel}.getBoundingClientRect().bottom <= 1 && ${panel}.querySelector('.atlas-ensemble').inert`,
      'The portrait ensemble panel did not slide above the viewport')
    await until(`Boolean(document.querySelector('.atlas-miniature-return'))`, 'The miniature return button did not mount')
    assert.equal(await evaluate("Boolean(document.querySelector('.atlas-explore-back'))"), false)
    assert.equal(await evaluate(`${caption}.querySelector('.map-content-parent').getAttribute('aria-label')`), 'Back')
    assert.equal(await evaluate(`[ ${caption}, ...${caption}.querySelectorAll('h1, .map-content-parent > svg, .circular-action')]
      .every((node, i) => node === window.captionIdentity[i])`), true, 'Caption elements should keep their DOM identity')
    const inspectorSlots = await evaluate('window.captionSlots()')
    const mapSlots = await evaluate('window.mapCaptionSlots')
    assert.ok(Math.abs(inspectorSlots[1].x - mapSlots[0].x) < .1, 'Book should settle in the first slot')
    assert.ok(Math.abs(inspectorSlots[2].x - mapSlots[1].x) < .1, 'Performance should settle in the second slot')
    await evaluate(`(() => {
      window.returnPositions = []
      window.returnModelScales = []
      const measure = () => {
        const { left, top } = ${caption}.getBoundingClientRect()
        window.returnPositions.push([left, top])
        const canvas = document.querySelector('.instrument-explore__model-canvas canvas')
        if (canvas) window.returnModelScales.push(Number(getComputedStyle(canvas).scale))
        if (document.querySelector('.production-orchestra-map').hasAttribute('data-exploring')) requestAnimationFrame(measure)
      }
      requestAnimationFrame(measure)
    })()`)
    const miniTarget = await evaluate(`(() => {
      const button = document.querySelector('.atlas-miniature-return')
      const { left, top, width, height } = button.getBoundingClientRect()
      const x = left + width / 2, y = top + height / 2
      return { x, y, hit: document.elementFromPoint(x, y) === button }
    })()`)
    assert.equal(miniTarget.hit, true, 'The miniature must receive clicks directly')
    const miniRect = await evaluate("document.querySelector('.atlas-miniature-return').getBoundingClientRect().toJSON()")
    assert.ok(Math.abs(miniRect.top - miniRect.left) < 1, 'The miniature should have equal top and left gaps')
    assert.equal(await evaluate("getComputedStyle(document.querySelector('.instrument-explore__model-canvas canvas')).scale"), '1')
    const { x, y } = miniTarget
    await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 })
    await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 })
    await until(`!document.querySelector('.production-orchestra-map').hasAttribute('data-exploring') && window.inactiveAlpha() === 0`,
      'Inactive nodes did not return to transparent on the map')
    await until(`Math.abs(${panel}.getBoundingClientRect().top - ${portraitPanel.top}) < 1 &&
      !${panel}.querySelector('.atlas-ensemble').inert`, 'The portrait ensemble panel did not return')
    const reverse = await evaluate(`(() => {
      const { left, top } = ${caption}.getBoundingClientRect()
      return { positions: window.returnPositions, end: [left, top] }
    })()`)
    assert.ok(await evaluate('window.returnModelScales.some(scale => Math.abs(scale - .96) < .001)'), 'The model should scale down to its entry size')
    assert.ok(reverse.positions.some(position => distance(position, result.to) > 3 && distance(position, result.from) > 3),
      'The returning caption should visit intermediate positions')
    assert.ok(distance(reverse.end, result.from) < 1, 'The returning caption should reach its original map position')
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 768, deviceScaleFactor: 1, mobile: false })
    await until(`${panel}.dataset.orientation === 'landscape' && Boolean(${explore})`, 'Landscape map did not settle')
    const landscapePanel = await panelRect()
    const landscapeEnsemble = await evaluate(`${panel}.querySelector('.atlas-ensemble').getBoundingClientRect().toJSON()`)
    for (const { top, bottom } of [landscapePanel, landscapeEnsemble]) {
      assert.ok(Math.abs(top) < 1 && Math.abs(bottom - 768) < 1, 'The landscape panel should span the viewport height')
    }
    await evaluate(`${explore}.click()`)
    await until(`${panel}.getBoundingClientRect().left >= innerWidth - 1 && ${panel}.querySelector('.atlas-ensemble').inert`,
      'The landscape ensemble panel did not slide off to the right')
    await until(`Boolean(document.querySelector('.atlas-miniature-return'))`, 'The landscape miniature return button did not mount')
    await evaluate(`${caption}.querySelector('.map-content-parent').click()`)
    await until(`Math.abs(${panel}.getBoundingClientRect().left - ${landscapePanel.left}) < 1 &&
      !${panel}.querySelector('.atlas-ensemble').inert`, 'The landscape ensemble panel did not return')
    console.log('Passed the first-frame-gated handoff, miniature opacity, single-line ensemble labels, and panel slides in both orientations.')
  } else if (inspectorCanvasBack) {
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 768, deviceScaleFactor: 1, mobile: false })
    const origin = process.env.ATLAS_PREVIEW_URL ?? 'http://127.0.0.1:4174'
    await page.send('Page.navigate', { url: origin + '/brass/trombone/explore' })
    await until("Boolean(document.querySelector('.atlas-miniature-return'))", 'The Inspector did not settle')
    const emptyCanvas = await evaluate(`(() => {
      const canvas = document.querySelector('.instrument-explore__model-canvas canvas')
      for (const x of [990, 970, 950]) for (const y of [230, 340, 450]) {
        if (document.elementFromPoint(x, y) === canvas) return { x, y }
      }
      return null
    })()`)
    assert.ok(emptyCanvas, 'An empty part of the landscape canvas should receive pointer input')
    await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...emptyCanvas, button: 'left', clickCount: 1 })
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: emptyCanvas.x - 25, y: emptyCanvas.y, buttons: 1 })
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...emptyCanvas, buttons: 1 })
    await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...emptyCanvas, button: 'left', clickCount: 1 })
    assert.ok(await evaluate("Boolean(document.querySelector('.atlas-miniature-return'))"), 'An orbit gesture must keep the Inspector open')
    await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...emptyCanvas, button: 'left', clickCount: 1 })
    await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...emptyCanvas, button: 'left', clickCount: 1 })
    await until("location.pathname === '/brass/trombone' && !document.querySelector('.atlas-miniature-return')",
      'An empty canvas click did not return to the map')
    console.log('Passed Inspector canvas click and orbit gesture navigation.')
  } else if (inspectorHotkeys) {
    await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false })
    const origin = process.env.ATLAS_PREVIEW_URL ?? 'http://127.0.0.1:4174'
    await page.send('Page.navigate', { url: origin + '/brass/trombone/explore' })
    const key = value => evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', { key: '${value}', bubbles: true }))`)
    const guide = "document.querySelector('.inspector-calibration')"
    await until("Boolean(document.querySelector('.instrument-explore canvas') && document.querySelector('.instrument-anchor'))", 'Published Trombone did not mount')
    await until(`performance.getEntriesByType('resource').some(entry => new URL(entry.name).pathname.endsWith('/InspectorCalibration.tsx'))`, 'Inline calibrator did not load')
    await wait(250)
    await key('c')
    await until(`Boolean(${guide})`, 'C did not open inline calibration').catch(async error => {
      const state = await evaluate(`({ text: document.body.innerText })`)
      throw new Error(`${error.message}: ${JSON.stringify(state)}`)
    })
    assert.equal(await evaluate("Boolean(document.querySelector('.composition-editor'))"), false)
    const rotation = `JSON.parse(localStorage.getItem('atlas.inspector-composition-editor.v1') ?? '{}').draft?.trombone?.portrait?.model.rotation`
    const modelGuide = `document.querySelector('[data-inspector-model-outline][width]')?.outerHTML`
    const boundsBeforeDrag = await evaluate(modelGuide)
    const resolvedCaption = () => evaluate(`document.querySelector('[data-calibration-target="caption"]').getBoundingClientRect().toJSON()`)
    const captionBeforeDrag = await resolvedCaption()
    const savedBeforeDrag = await evaluate(`localStorage.getItem('atlas.inspector-composition-editor.v1')`)
    await evaluate(`(() => {
      const style = document.createElement('style')
      style.textContent = '.instrument-anchors, .instrument-rotate-hint { opacity: 0 !important }'
      document.head.append(style)
    })()`)
    await evaluate(`(async () => {
      const url = performance.getEntriesByType('resource').find(entry => new URL(entry.name).pathname.endsWith('/three.js'))?.name
      const { PerspectiveCamera } = await import(url)
      const update = PerspectiveCamera.prototype.updateMatrixWorld
      PerspectiveCamera.prototype.updateMatrixWorld = function (...args) {
        if (this.fov === 28 && this.view?.fullWidth === 390) window.calibrationCamera = {
          distance: this.position.length(), position: this.position.toArray(), orientation: this.quaternion.toArray(),
        }
        return update.apply(this, args)
      }
    })()`)
    const orbitStart = await evaluate(`(() => {
      for (const y of [465, 525, 615]) for (const x of [90, 155, 215, 260])
        if (document.elementFromPoint(x, y)?.tagName === 'CANVAS') return { x, y };
      return null;
    })()`)
    assert.ok(orbitStart, 'Orbit needs a starting point on the live canvas')
    await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...orbitStart, button: 'left', clickCount: 1 })
    const capture = async () => (await page.send('Page.captureScreenshot', { clip: { x: 0, y: 200, width: 390, height: 525, scale: 1 } })).result.data
    let previous = await capture()
    for (const [dx, dy] of [[25, 10], [45, 25], [65, 45], [90, 65]]) {
      await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: orbitStart.x + dx, y: orbitStart.y + dy, buttons: 1 })
      await wait(100)
      const next = await capture()
      assert.notEqual(previous, next, 'The orbit camera should keep moving within the held drag')
      previous = next
      assert.notEqual(await evaluate(modelGuide), boundsBeforeDrag, 'The model outline should follow live orbit')
      assert.deepEqual(await resolvedCaption(), captionBeforeDrag, 'The caption should remain stationary while orbiting')
    }
    assert.equal(await evaluate(`localStorage.getItem('atlas.inspector-composition-editor.v1')`), savedBeforeDrag)
    await wait(1400)
    const beforeRelease = await evaluate("window.calibrationCamera")
    assert.ok(beforeRelease, "Expected the live Inspector perspective camera")
    await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: orbitStart.x + 90, y: orbitStart.y + 65, button: 'left', clickCount: 1 })
    await until(`(${rotation})?.some((value, i) => value !== [0, 0, -42][i])`, 'Releasing the pointer did not save the orbital pose')
    await wait(200)
    const afterRelease = await evaluate("window.calibrationCamera")
    assert.ok(Math.abs(afterRelease.distance - beforeRelease.distance) < .00001,
      `Mouse release changed the live camera distance: ${beforeRelease.distance} to ${afterRelease.distance}`)
    assert.ok(afterRelease.position.every((value, axis) => Math.abs(value - beforeRelease.position[axis]) < afterRelease.distance * .01),
      `Mouse release moved the live camera: ${beforeRelease.position} to ${afterRelease.position}`)
    const draft = `JSON.parse(localStorage.getItem('atlas.inspector-composition-editor.v1')).draft.trombone.portrait`
    const boundsBeforeZoom = await evaluate(modelGuide)
    const wheelPoint = await evaluate(`(() => {
      for (const y of [640, 690, 540, 575]) for (const x of [25, 45, 70, 90])
        if (document.elementFromPoint(x, y)?.tagName === 'CANVAS') return { x, y };
      return null;
    })()`)
    assert.ok(wheelPoint, 'Native wheel zoom needs a point on the live canvas')
    for (let step = 0; step < 8; step++) {
      await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', ...wheelPoint, deltaX: 0, deltaY: 400 })
      await wait(60)
    }
    await until(`window.calibrationCamera.distance > ${afterRelease.distance} * 2`, 'Native wheel zoom did not change the live camera')
    await until(`(${draft}).model.scale < 1`, 'Native wheel zoom did not save the framing scale')
    assert.notEqual(await evaluate(modelGuide), boundsBeforeZoom, 'The model outline should follow live zoom')
    const captionSelector = '[data-calibration-target="caption"]'
    const captionRect = () => evaluate(`document.querySelector(${JSON.stringify(captionSelector)}).getBoundingClientRect().toJSON()`)
    const caption = await captionRect()
    const x = caption.left + caption.width / 2, y = caption.top + caption.height / 2
    assert.ok(await evaluate(`document.elementFromPoint(${x}, ${y})?.closest(${JSON.stringify(captionSelector)}) !== null`),
      'The visible caption should receive the drag')
    const outlineRect = () => evaluate(`document.querySelector('[data-caption-outline]').getBoundingClientRect().toJSON()`)
    assert.equal(await evaluate(`${guide}.querySelectorAll('rect[stroke="#ffc8a7"]').length`), 0)
    const outlineBefore = await outlineRect()
    const beforeCaption = await evaluate(`(${draft}).caption.position`)
    await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 })
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x - 12, y: y + 15, buttons: 1 })
    const moved = await captionRect()
    assert.ok(Math.abs(moved.left - caption.left + 12) < .1 && Math.abs(moved.top - caption.top - 15) < .1,
      'The actual caption should follow the pointer during the drag')
    const outlineMoved = await outlineRect()
    assert.ok(Math.abs(outlineMoved.left - outlineBefore.left + 12) < .1 &&
      Math.abs(outlineMoved.top - outlineBefore.top - 15) < .1, 'The caption outline should follow the same drag')
    assert.deepEqual(await evaluate(`(${draft}).caption.position`), beforeCaption, 'A held caption drag should not write local storage')
    await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x - 12, y: y + 15, button: 'left', clickCount: 1 })
    const releasedCaption = await captionRect()
    assert.ok(Math.abs(releasedCaption.left - moved.left) < 1 && Math.abs(releasedCaption.top - moved.top) < 1,
      'Releasing the caption should keep it at the dropped position')
    await until(`(${draft}).caption.position[1] > ${beforeCaption[1]}`, 'Releasing the caption did not save its preferred anchor')
    await key('p')
    await until(`!${guide}`, 'P did not clear the calibration guides')
    await key('p')
    await until(`Boolean(${guide})`, 'P did not restore calibration')
    const savedDraft = await evaluate(draft)
    await key('c')
    await until(`!${guide}`, 'C did not exit calibration')
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
    await until("!matchMedia('(prefers-reduced-motion: reduce)').matches", 'Chromium did not enable the return fade')
    await wait(300)
    const exitPose = await evaluate(`(() => {
      const explorer = document.querySelector('.production-orchestra-map__explorer')
      const canvas = explorer.querySelector('canvas')
      const pose = window.calibrationCamera
      window.inspectorFadeFrames = []
      const sample = () => {
        if (!canvas.isConnected) return
        const opacity = Number(getComputedStyle(explorer).opacity)
        if (opacity > 0 && opacity < 1) window.inspectorFadeFrames.push({ pose: window.calibrationCamera, opacity })
        requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample)
      document.querySelector('.atlas-miniature-return').click()
      return pose
    })()`)
    await until(`!document.querySelector('.atlas-miniature-return') && Boolean(document.querySelector('[aria-label="Explore Trombone"]'))`, 'Did not return to the map')
    const fadeFrames = await until('window.inspectorFadeFrames.length && window.inspectorFadeFrames',
      'The returning model should fade through intermediate opacity')
    for (const { pose } of fadeFrames) assert.deepEqual(pose, exitPose, 'The return fade should hold the last orbit and zoom')
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
    await evaluate(`window.calibrationCamera = undefined; document.querySelector('[aria-label="Explore Trombone"]').click()`)
    await until(`window.calibrationCamera?.distance > ${beforeRelease.distance} * 1.1 && Boolean(document.querySelector('.instrument-anchor'))`,
      'Re-entering inspection did not apply the saved camera before calibration')
    assert.equal(await evaluate(`Boolean(${guide})`), false)
    assert.deepEqual(await evaluate(draft), savedDraft)
    await key('c')
    await until(`Boolean(${guide})`, 'Could not reopen calibration after the map round trip')
    await key('r')
    assert.deepEqual(await until(`(${rotation})?.[0] === 0 && (${rotation})`, 'R did not restore the checked-in pose'), [0, 0, -42])
    await key('c')
    await until(`!${guide}`, 'C did not exit calibration')
    console.log('Passed inline Inspector calibration shortcuts, direct manipulation, local saving and clean preview.')
  } else if (inspectorPosition) {
    const { writeFile, mkdir } = await import('node:fs/promises')
    const origin = process.env.ATLAS_PREVIEW_URL ?? 'http://127.0.0.1:4174'
    const output = process.env.ATLAS_POSITION_CAPTURE
    if (output) await mkdir(output, { recursive: true })
    const storage = 'atlas.inspector-composition-editor.v1'
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `
      if (!localStorage.getItem('${storage}')) localStorage.setItem('${storage}', JSON.stringify({ draft: {
        pitchedPercussion: {
          portrait: { model: { rotation: [0,0,0], scale: .85 }, caption: { position: [.11,.75] } },
          landscape: { model: { rotation: [0,0,0], scale: .8, position: [.1,0] } }
        }
      } }));
    ` })
    await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false })
    await page.send('Page.navigate', { url: origin + '/percussion/pitched-percussion/explore' })
    const outline = "document.querySelector('[data-inspector-model-outline][width]')"
    const caption = `document.querySelector('[data-caption-mode="explore"]')`
    const draft = `JSON.parse(localStorage.getItem('${storage}')).draft.pitchedPercussion`
    const rect = selector => evaluate(`${selector}.getBoundingClientRect().toJSON()`)
    const key = value => evaluate(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: '${value}', bubbles: true }))`)
    const capture = async name => {
      if (!output) return
      const result = await page.send('Page.captureScreenshot', { format: 'png' })
      await writeFile(join(output, name + '.png'), Buffer.from(result.result.data, 'base64'))
    }
    const geometry = async () => ({ model: await rect(outline), caption: await rect(caption), draft: await evaluate(draft) })
    await until(`Boolean(document.querySelector('.atlas-miniature-return') && ${caption})`, 'Pitched Percussions Inspector did not settle')
    await until("performance.getEntriesByType('resource').some(entry => entry.name.includes('/InspectorCalibration.tsx'))", 'Calibration did not load')
    await key('c')
    await until(`Boolean(${outline})`, 'Model guide unavailable')
    await wait(250)
    const markers = () => evaluate(`Array.from(document.querySelectorAll('.instrument-anchor'), marker => {
      const box = marker.getBoundingClientRect()
      return { label: marker.getAttribute('aria-label'), x: box.x, y: box.y, visible: getComputedStyle(marker).visibility === 'visible' }
    }).filter(marker => marker.visible)`)
    const before = await geometry()
    const beforeMarkers = await markers()
    await capture('pitched-percussions-before')
    const choosePoint = () => evaluate(`(() => {
      const r = ${outline}.getBoundingClientRect()
      for (const fraction of [.45, .55, .35, .65]) for (const vx of [.35, .5, .65]) {
        const x = r.left + r.width * vx, y = r.top + r.height * fraction
        if (document.elementFromPoint(x, y)?.matches('.instrument-explore canvas, .instrument-anchor *')) return { x, y }
      }
      return null
    })()`)
    const point = await choosePoint()
    assert.ok(point)
    await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1, modifiers: 8 })
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: point.x + 12, y: point.y - 72, buttons: 1 })
    await until(`${outline}.getBoundingClientRect().top < ${before.model.top - 20}`, 'Shift-drag did not move the model before release')
    assert.deepEqual(await evaluate(draft), before.draft, 'A held drag should not write local storage')
    await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: point.x + 12, y: point.y - 72, button: 'left', clickCount: 1 })
    await until(`(${draft}).portrait.model.position?.[1] < -.05`, 'Releasing did not save the position')
    const after = await geometry()
    for (const axis of ['width', 'height']) assert.ok(Math.abs(after.model[axis] - before.model[axis]) < .02)
    assert.ok(after.model.top < before.model.top - 20)
    assert.deepEqual(after.caption, before.caption)
    assert.deepEqual(after.draft.portrait.model.rotation, before.draft.portrait.model.rotation)
    assert.equal(after.draft.portrait.model.scale, before.draft.portrait.model.scale)
    assert.deepEqual(after.draft.landscape, before.draft.landscape)
    const afterMarkers = await markers()
    const shared = beforeMarkers.filter(marker => afterMarkers.some(next => next.label === marker.label))
    assert.ok(shared.length, 'At least one hotspot should remain visible after translation')
    for (const marker of shared) {
      const next = afterMarkers.find(item => item.label === marker.label)
      assert.ok(Math.abs(next.x - marker.x - (after.model.x - before.model.x)) < 1)
      assert.ok(Math.abs(next.y - marker.y - (after.model.y - before.model.y)) < 1)
    }
    await capture('pitched-percussions-after')
    if (output) await writeFile(join(output, 'measurements.json'), JSON.stringify({ before, after }, null, 2) + '\n')

    await evaluate(`Array.from(document.querySelectorAll('.instrument-anchor')).find(marker =>
      getComputedStyle(marker).visibility === 'visible').click()`)
    await until("Boolean(document.querySelector('.production-experience[data-anatomy-focus]'))", 'A translated hotspot did not open anatomy focus')
    await key('Escape')
    await until(`!document.querySelector('.production-experience[data-anatomy-focus]') &&
      Math.abs(${outline}?.getBoundingClientRect().top - ${after.model.top}) < .1`, 'Anatomy Back did not restore the authored model position')
    await key('m')
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 })
    const touch = await choosePoint()
    assert.ok(touch)
    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [touch] })
    await page.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: touch.x, y: touch.y + 35 }] })
    await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    const moved = await until(`(${draft}).portrait.model.position?.[1] > ${after.draft.portrait.model.position[1]} && (${draft}).portrait.model.position`, 'Touch Move tool did not persist')
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: false })
    await page.send('Page.reload', {})
    await until(`Boolean(document.querySelector('.atlas-miniature-return') && ${caption})`, 'Saved model did not reopen')
    await until("performance.getEntriesByType('resource').some(entry => entry.name.includes('/InspectorCalibration.tsx'))", 'Calibration did not reload')
    assert.deepEqual(await evaluate(`(${draft}).portrait.model.position`), moved)
    await key('c')
    await until(`Boolean(${outline})`, 'Model guide unavailable after reload')
    await evaluate("document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'M', shiftKey: true, bubbles: true }))")
    await until(`(${draft}).portrait.model.position?.every(value => value === 0)`, 'Center model did not clear the position')
    const centered = await geometry()
    assert.deepEqual(centered.draft.portrait, { ...before.draft.portrait, model: { ...before.draft.portrait.model, position: [0, 0] } })
    assert.deepEqual(centered.draft.landscape, before.draft.landscape)
    console.log('Passed independent live mouse and touch translation, fixed caption and model size, persistence, and Center model.')
  } else if (artDirectionExport) {
    const { execFileSync } = await import('node:child_process')
    const downloads = await mkdtemp(join(tmpdir(), 'atlas-browser-export-'))
    try {
      await browser.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads })
      await page.send('Network.enable')
      await page.send('Network.setBlockedURLs', { urls: ['*.m4a*', '*.mp3*', '*.opus*', '*.wav*', '*.ogg*'] })
      await installAudioFixture()
      const fixture = await readFile(new URL('./fixtures/instrument-inspector.js', import.meta.url), 'utf8')
      const model = fixture.slice(fixture.indexOf('const positions'), fixture.indexOf('const fetchOriginal'))
      await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `
        ${model}
        const originalFetch = window.fetch
        window.fetch = (input, options) => {
          const path = new URL(input instanceof Request ? input.url : input, location.href).pathname
          if (path.endsWith('.glb')) return Promise.resolve(new Response(gltf, { headers: { 'Content-Type': 'model/gltf+json' } }))
          return originalFetch(input, options)
        }
        const keys = {
          'orchestra-atlas.camera-calibration.v1': { orchestra: {}, families: {}, instruments: { harp: { portrait: { content: { x: .1, y: .2 } } } } },
          'atlas.inspector-composition-editor.v1': { draft: { harp: { portrait: { model: { rotation: [2, 4, 6], scale: .8 } } } } },
          'atlas.hotspot-composition-editor.v1': { version: 1, draft: { timpani: { 'hotspot-1': { portrait: { description: { position: [.2, .5] } } } } } },
          'atlas.composition-editor.v1': { draft: { 'instrument:harp': { landscape: { illustration: { scale: 1.25 } } } } }
        }
        for (const [key, value] of Object.entries(keys)) localStorage.setItem(key, JSON.stringify(value))
        window.draftsUnchanged = () => Object.entries(keys).every(([key, value]) => localStorage.getItem(key) === JSON.stringify(value))
        window.downloads = []
        const click = HTMLAnchorElement.prototype.click
        HTMLAnchorElement.prototype.click = function () {
          if (this.download) window.downloads.push(this.download)
          click.call(this)
        }
        Object.defineProperty(navigator, 'clipboard', { value: { writeText: async text => { window.copiedComposition = JSON.parse(text) } } })
      ` })
      await page.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
      await page.send('Page.navigate', { url: (process.env.ATLAS_PREVIEW_URL ?? 'http://127.0.0.1:4174') + '/' })
      const key = (key, code, modifiers = 0) => page.send('Input.dispatchKeyEvent', {
        type: 'keyDown', key, code, modifiers, windowsVirtualKeyCode: code.charCodeAt(3),
      })
      const context = value => until(`document.querySelector('.production-experience')?.dataset.calibrationLayer === '${value}'`, `${value} calibration did not activate`)
      const readZip = async (filename, pendingEdit = false) => {
        for (let attempt = 0; attempt < 30; attempt++) {
          try { await readFile(join(downloads, filename)); break }
          catch { await wait(100) }
        }
        const json = name => JSON.parse(execFileSync('unzip', ['-p', join(downloads, filename), name], { encoding: 'utf8' }))
        const manifest = json('manifest.json')
        assert.equal(manifest.configurations.length, 4)
        const [map, inspector, hotspot, illustration] = manifest.configurations.map(file => json(file.path))
        if (pendingEdit) assert.ok(map.orchestra.landscape.camera.zoom < .68, 'The ZIP must include the unpersisted Map zoom')
        assert.equal(map.instruments.harp.portrait.content.x, .1)
        assert.equal(map.instruments.harp.portrait.content.y, .2)
        assert.equal(inspector.harp.portrait.model.scale, .8)
        assert.deepEqual(hotspot.timpani['hotspot-1'].portrait.description.position, [.2, .5])
        assert.equal(illustration['instrument:harp'].landscape.illustration.scale, 1.25)
        await rm(join(downloads, filename))
      }
      const exportFrom = async view => {
        await context(view)
        const before = await evaluate(`({ path: location.pathname, guides: document.querySelector('.production-experience').hasAttribute('data-hotspot-guides') })`)
        const count = await evaluate('window.downloads.length')
        await key('E', 'KeyE', 13) // Meta + Alt + Shift
        const filename = await until(`window.downloads[${count}]`, `No archive downloaded in ${view}`)
        assert.match(filename, /^orchestra-atlas-compositions-.*\.zip$/)
        await readZip(filename)
        await context(view)
        assert.deepEqual(await evaluate(`({ path: location.pathname, guides: document.querySelector('.production-experience').hasAttribute('data-hotspot-guides') })`), before)
        assert.equal(await evaluate('window.draftsUnchanged()'), true)
      }
      await until("document.querySelector('.conductor-invitation')?.hasAttribute('data-settled')", 'Map did not settle')
      await key('c', 'KeyC')
      await until("document.querySelector('[data-camera-readout]')?.textContent.includes('Full orchestra')", 'Camera calibration did not settle')
      await key('e', 'KeyE')
      await until('window.copiedComposition?.orchestra', 'E did not copy the current composition')
      await key('E', 'KeyE', 8)
      await until("window.downloads[0] === 'compositions.json'", 'Shift+E did not download the active layer')
      await exportFrom('map')
      const pendingDownload = await evaluate(`(() => {
        const archiveIndex = window.downloads.length
        document.querySelector('.production-orchestra-map__canvas').dispatchEvent(
          new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }))
        window.dispatchEvent(new KeyboardEvent('keydown', {
          code: 'KeyE', key: 'E', shiftKey: true, altKey: true, ctrlKey: true, cancelable: true,
        }))
        window.dispatchEvent(new KeyboardEvent('keydown', {
          code: 'KeyE', key: 'E', shiftKey: true, altKey: true, ctrlKey: true, repeat: true, cancelable: true,
        }))
        return { filename: window.downloads[archiveIndex], count: window.downloads.length - archiveIndex, unchanged: window.draftsUnchanged() }
      })()`)
      assert.equal(pendingDownload.count, 1)
      assert.equal(pendingDownload.unchanged, true, 'Export must not flush the Map draft')
      await readZip(pendingDownload.filename, true)
      await key('r', 'KeyR')
      await until("JSON.parse(localStorage.getItem('orchestra-atlas.camera-calibration.v1')).orchestra.landscape === undefined", 'Map reset did not persist')
      await key('p', 'KeyP')
      await exportFrom('map')
      await key('p', 'KeyP')
      await evaluate("document.querySelector('.conductor-invitation button').click()")
      await until("window.fixtureSources.some(source => source.buffer.id.includes('/full_orchestra/'))", 'Synthetic bed did not start')
      await evaluate("window.exportBed = window.fixtureSources.find(source => source.buffer.id.includes('/full_orchestra/')); window.fixtureClock = 3")
      await goTo('/percussion')
      await exportFrom('map')
      await goTo('/percussion/timpani')
      await exportFrom('map')
      const explore = "document.querySelector('button[aria-label=\"Explore Timpani\"]')"
      await until(`Boolean(${explore}) && !${explore}.closest('[inert]')`, 'Timpani could not be explored')
      await evaluate(`${explore}.click()`)
      await context('inspector')
      await until("Boolean(document.querySelector('[data-inspector-model-outline][width]'))", 'Inspector calibration did not settle').catch(async error => {
        const observed = await evaluate(`({
          path: location.pathname,
          inspector: document.querySelector('.atlas-explore-screen')?.innerText,
          preview: document.querySelector('.production-experience')?.hasAttribute('data-calibration-preview'),
          recovery: Boolean(document.querySelector('.atlas-explore-recovery')),
          models: performance.getEntriesByType('resource').filter(entry => entry.name.includes('.glb')).map(entry => entry.name)
        })`)
        throw Error(`${error.message}: ${JSON.stringify(observed)}`)
      })
      await exportFrom('inspector')
      await until("Boolean(document.querySelector('.instrument-anchor[aria-label=Pedal]'))", 'Pedal hotspot unavailable')
      await evaluate("document.querySelector('.instrument-anchor[aria-label=Pedal]').click()")
      await until("Boolean(document.querySelector('[data-hotspot-calibrating]'))", 'Hotspot calibration did not settle')
      await exportFrom('hotspot')
      assert.equal(await evaluate('window.fixtureSources.includes(window.exportBed) && !window.exportBed.stopped'), true)
      console.log('Chromium downloaded complete archives from all five views and preview, with existing shortcuts, drafts and playback intact.')
    } finally {
      await rm(downloads, { recursive: true, force: true })
    }
  } else if (unifiedCalibration) {
    const { mkdir, writeFile } = await import('node:fs/promises')
    const output = process.env.ATLAS_CALIBRATION_CAPTURE
    if (output) await mkdir(output, { recursive: true })
    await page.send('Network.enable')
    await page.send('Network.setBlockedURLs', { urls: ['*.m4a*', '*.mp3*', '*.opus*', '*.wav*', '*.ogg*'] })
    await installAudioFixture()
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `
      window.downloaded = {};
      Object.defineProperty(navigator, 'clipboard', { value: {
        writeText: async text => { window.copiedComposition = JSON.parse(text); }
      } });
      const click = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () {
        if (this.download && this.href.startsWith('blob:')) {
          const name = this.download;
          fetch(this.href).then(response => response.json()).then(data => { window.downloaded[name] = data; });
        } else click.call(this);
      };
      if (!sessionStorage.calibrationOpened) {
        sessionStorage.calibrationOpened = 'true';
        localStorage.setItem('atlas.inspector-composition-editor.v1', JSON.stringify({
          draft: { timpani: { landscape: { model: { rotation: [8, 12, 0], scale: .86 }, caption: { position: [.68, .25] } } } }
        }));
      }`
    })
    const size = (width, height) => page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
    const key = value => evaluate(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: '${value}', shiftKey: '${value}' === 'E', bubbles: true }))`)
    const mouse = (type, x, y, modifiers = 0, properties = {}) => page.send('Input.dispatchMouseEvent', { type, x, y, modifiers, ...properties })
    const drag = async (x, y, dx, dy, modifiers = 0) => {
      await mouse('mousePressed', x, y, modifiers, { button: 'left', clickCount: 1 })
      await mouse('mouseMoved', x + dx / 2, y + dy / 2, modifiers, { buttons: 1 })
      await mouse('mouseMoved', x + dx, y + dy, modifiers, { buttons: 1 })
      await mouse('mouseReleased', x + dx, y + dy, modifiers, { button: 'left', clickCount: 1 })
    }
    const capture = async name => {
      if (!output) return
      const result = await page.send('Page.captureScreenshot', { format: 'png' })
      await writeFile(join(output, name + '.png'), Buffer.from(result.result.data, 'base64'))
    }
    const context = value => until(`document.querySelector('.production-experience')?.dataset.calibrationLayer === '${value}'`, `${value} calibration did not activate`)
    const mapReadout = "document.querySelector('[data-camera-readout]')"
    const mapDraft = "JSON.parse(localStorage.getItem('orchestra-atlas.camera-calibration.v1') ?? '{}')"
    const inspectorDraft = "JSON.parse(localStorage.getItem('atlas.inspector-composition-editor.v1')).draft.timpani.landscape"
    const hot = "JSON.parse(localStorage.getItem('atlas.hotspot-composition-editor.v1') ?? '{}').draft?.timpani?.['hotspot-1']"
    const note = "document.querySelector('.instrument-anatomy-label')"
    const activateHotspot = async () => {
      await until("Boolean(document.querySelector('.instrument-anchor[aria-label=Pedal]'))", 'Timpani pedal missing')
      await evaluate("document.querySelector('.instrument-anchor[aria-label=Pedal]').click()")
      await context('hotspot')
      await until("Boolean(document.querySelector('[data-hotspot-calibrating]'))", 'Hotspot gestures did not attach')
    }
    await size(1440, 900)
    await page.send('Page.navigate', { url: 'http://127.0.0.1:4174/' })
    await until(`Boolean(${mapReadout}) && Boolean(document.querySelector('.production-orchestra-map__canvas canvas'))`, 'Map did not load')
    const conductor = "document.querySelector('.conductor-invitation')"
    await until(`${conductor}?.hasAttribute('data-settled')`, 'Conductor was not positioned on the overview')
    const conductorX = await evaluate(`${conductor}.style.getPropertyValue('--conductor-x')`)
    await key('c')
    await context('map')
    await until(`${mapReadout}.textContent.includes('Full orchestra')`, 'Map calibration did not settle')
    await drag(560, 480, 36, 24)
    await until(`${mapDraft}.orchestra?.landscape?.camera`, 'Orchestra draft did not persist')
    await until(`${conductor}.style.getPropertyValue('--conductor-x') !== ${JSON.stringify(conductorX)}`, 'Conductor did not follow overview calibration')
    await capture('map-calibration')
    await evaluate(`${conductor}.querySelector('button').click()`)
    await until("window.fixtureSources.some(source => source.buffer.id.includes('/full_orchestra/')) && !document.querySelector('.atlas-transport').inert", 'Synthetic orchestra bed did not start')
    await evaluate(`window.savedTransport = document.querySelector('.atlas-transport')
      document.querySelector('.atlas-tutti-switch').click()
      window.bed = window.fixtureSources.find(source => source.buffer.id.includes('/full_orchestra/')); window.fixtureClock = 3`)
    await goTo('/percussion')
    await until(`${mapReadout}.textContent.includes('/percussion ·')`, 'Family calibration did not follow navigation')
    await drag(560, 480, -28, 21)
    await until(`${mapDraft}.families?.percussion?.landscape?.camera`, 'Family draft did not persist')
    await goTo('/percussion/timpani')
    await until(`${mapReadout}.textContent.includes('/percussion/timpani')`, 'Instrument calibration did not follow navigation')
    await drag(560, 480, 20, -16)
    await until(`${mapDraft}.instruments?.timpani?.landscape?.camera`, 'Map instrument draft did not persist')
    const inspect = "document.querySelector('.production-map-caption-slot button[aria-label=\"Explore Timpani\"]')"
    await until(`Boolean(${inspect}) && !${inspect}.closest('[inert]')`, 'Explore Timpani action did not settle')
    await evaluate(`(${inspect}).click()`)
    await context('inspector')
    await until("Boolean(document.querySelector('[data-inspector-model-outline][width]'))", 'Overview calibration did not survive navigation').catch(async error => {
      const current = await evaluate(`({ path: location.pathname, text: document.querySelector('.atlas-explore-screen')?.innerText,
        guide: Boolean(document.querySelector('[data-inspector-model-outline]')),
        miniature: Boolean(document.querySelector('.atlas-miniature-return')),
        model: performance.getEntriesByType('resource').filter(entry => entry.name.includes('.glb')).map(entry => entry.name) })`)
      throw new Error(`${error.message}: ${JSON.stringify(current)}`)
    })
    await drag(710, 425, 42, 0)
    await until(`${inspectorDraft}.model.rotation[1] !== 12`, 'Overview rotation was not captured')
    await mouse('mouseWheel', 710, 425, 0, { deltaX: 0, deltaY: 210 })
    await until(`${inspectorDraft}.model.scale !== .86`, 'Overview scale was not captured')
    await drag(710, 425, 48, 16, 8)
    await until(`${inspectorDraft}.model.position?.[0] !== undefined`, 'Overview shift was not captured')
    const captionPoint = await until(`(() => {
      const title = document.querySelector('[data-calibration-target=caption] h1');
      if (!title) return;
      const rect = title.getBoundingClientRect();
      const x = rect.left + rect.width * .5, y = rect.top + rect.height * .5;
      if (title.contains(document.elementFromPoint(x,y))) return { x, y };
    })()`, 'Overview caption does not receive pointer input')
    await drag(captionPoint.x, captionPoint.y, -40, 35)
    await until(`${inspectorDraft}.caption.position[0] !== .68`, 'Overview caption was not captured')
    const overviewDraft = await evaluate(inspectorDraft)
    const modelOutline = "document.querySelector('[data-inspector-model-outline]')"
    const readModelOutline = `['x', 'y', 'width', 'height'].map(attribute => Number(${modelOutline}?.getAttribute(attribute)))`
    await wait(300)
    const overviewOutline = await evaluate(readModelOutline)
    await capture('inspector-calibration')
    await activateHotspot()
    assert.equal(await evaluate(`${hot}`), undefined)
    await drag(710, 425, 30, 12)
    await until(`${hot}?.landscape?.camera`, 'Hotspot orbit did not persist')
    const orbit = await evaluate(`${hot}.landscape.camera`)
    await mouse('mouseWheel', 710, 425, 0, { deltaX: 0, deltaY: 180 })
    await until(`JSON.stringify(${hot}.landscape.camera.position) !== ${JSON.stringify(JSON.stringify(orbit.position))}`, 'Hotspot zoom did not persist')
    const zoom = await evaluate(`${hot}.landscape.camera`)
    const direction = camera => camera.position.map((v, i) => v - camera.target[i])
    const normalized = v => { const length = Math.hypot(...v); return v.map(item => item / length) }
    const a = normalized(direction(orbit)), b = normalized(direction(zoom))
    assert.ok(a.every((v, i) => Math.abs(v - b[i]) < 1e-8), 'Zoom changed camera direction')
    await drag(710, 425, 25, -12, 1)
    await until(`JSON.stringify(${hot}.landscape.camera.target) !== ${JSON.stringify(JSON.stringify(zoom.target))}`, 'Hotspot target did not persist')
    const target = await evaluate(`${hot}.landscape.camera`)
    assert.ok(target.position.every((v, i) => Math.abs(v - zoom.position[i]) < 1e-8), 'Target drag moved camera eye')
    await drag(710, 425, 50, 20, 8)
    await until(`${hot}.landscape.position`, 'Hotspot offset did not persist')
    assert.deepEqual(await evaluate(`${hot}.landscape.camera`), target, 'Shift drag changed the canonical camera')
    const box = await evaluate(`${note}.querySelector('svg').getBoundingClientRect().toJSON()`)
    await drag(box.left + box.width / 2, box.top + box.height / 2, 90, -70)
    await until(`${hot}.landscape.description?.position`, 'Description drag did not persist')
    assert.deepEqual(await evaluate(`${hot}.landscape.camera`), target, 'Description drag changed the canonical camera')
    const savedSpotlight = await evaluate("document.querySelector('.instrument-explore__spotlight').style.background")
    await key('e')
    await until("window.copiedComposition?.timpani?.['hotspot-1']?.landscape?.camera", 'Copy did not emit the current composition')
    assert.deepEqual(await evaluate("window.copiedComposition.timpani['hotspot-1'].landscape.camera"), target)
    await capture('hotspot-landscape-calibration')
    await key('p')
    await until("!document.querySelector('[data-hotspot-calibrating]') && !document.querySelector('.inspector-calibration__status')", 'Preview did not suspend hotspot editing')
    await key('p')
    await until("Boolean(document.querySelector('[data-hotspot-calibrating]'))", 'Returning from preview did not restore editing')
    await size(390, 844)
    await until("document.querySelector('.inspector-calibration__status')?.textContent.includes('portrait') && Boolean(document.querySelector('[data-hotspot-calibrating]'))", 'Portrait hotspot context did not settle')
    const portraitNote = await evaluate(`${note}.getBoundingClientRect().toJSON()`)
    await drag(portraitNote.left + 10, portraitNote.top + 8, 0, -55)
    await until(`${hot}.portrait?.description`, 'Portrait description did not persist')
    assert.equal(await evaluate(`${hot}.portrait.camera`), undefined)
    await capture('hotspot-portrait-calibration')
    await key('E')
    await until("window.downloaded['hotspot-compositions.json']?.timpani?.['hotspot-1']?.portrait", 'Export did not include both edited orientations')
    assert.deepEqual(await evaluate("window.downloaded['hotspot-compositions.json'].timpani['hotspot-1'].landscape.camera"), target)
    await key('r')
    assert.equal(await evaluate(`${hot}.portrait`), undefined)
    assert.deepEqual(await evaluate(`${hot}.landscape.camera`), target)
    await evaluate("window.fixtureClock = 5")
    await until("Number(window.savedTransport.querySelector('input[type=range]').value) >= 4", 'Editing and exporting interrupted the transport')
    assert.ok(await evaluate(`window.savedTransport === document.querySelector('.atlas-transport') &&
      !window.bed.stopped && window.fixtureContexts.length === 1 &&
      document.querySelector('.atlas-tutti-switch').getAttribute('aria-checked') === 'true'`))
    await size(1440, 900)
    await until("document.querySelector('.inspector-calibration__status')?.textContent.includes('landscape') && Boolean(document.querySelector('[data-hotspot-calibrating]'))",
      'Landscape hotspot context did not settle before return')
    await key('Escape')
    await context('inspector')
    await until("!document.querySelector('[data-hotspot-calibrating]') && Boolean(document.querySelector('[data-inspector-model-outline][width]'))", 'Overview guides did not return')
    await until(`${readModelOutline}.every((value, i) => Math.abs(value - ${JSON.stringify(overviewOutline)}[i]) < .1)`,
      'Overview model pose did not return to the edited presentation').catch(async error => {
      throw new Error(`${error.message}. Before: ${overviewOutline}. After: ${await evaluate(readModelOutline)}`)
    })
    assert.deepEqual(await evaluate(inspectorDraft), overviewDraft, 'Hotspot work modified the overview draft')
    await activateHotspot()
    assert.deepEqual(await evaluate(`${hot}.landscape.camera`), target)
    await page.send('Page.reload')
    await until("Boolean(document.querySelector('.instrument-anchor[aria-label=Pedal]:not([inert])') && document.querySelector('.atlas-miniature-return'))", 'Reload did not restore Inspector')
    await key('c')
    await context('inspector')
    await activateHotspot()
    assert.deepEqual(await evaluate(`${hot}.landscape.camera`), target)
    await until(`document.querySelector('.instrument-explore__spotlight').style.background === ${JSON.stringify(savedSpotlight)}`,
      'Reload did not restore the projected landmark for the canonical draft')
    await key('Escape')
    await context('inspector')
    await until("!document.querySelector('.atlas-miniature-return')?.inert", 'Miniature did not return')
    await evaluate("document.querySelector('.atlas-miniature-return').click()")
    await context('map')
    await until(`${mapReadout}.textContent.includes('/percussion/timpani') && !${mapReadout}.parentElement.hidden`, 'Map calibration did not survive the return')
    await key('c')
    await until("!document.querySelector('[data-calibration-layer]')", 'C did not deactivate the unified session')
    console.log('Passed single-session Map → Inspector → hotspot workflow, gestures, profile separation, copyable export, reset and reload.')
  } else if (hotspotEditorSmoke) {
    await page.send('Network.enable')
    await page.send('Network.setBlockedURLs', { urls: ['*.m4a*', '*.mp3*', '*.opus*', '*.wav*', '*.ogg*'] })
    const key = value => evaluate(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: '${value}', bubbles: true }))`)
    const cases = [
      ['percussion/timpani', 'timpani', 'Head', 'hotspot-2', 1920, 1080],
      ['strings/violin', 'violin', 'Bow', 'hotspot-3', 1024, 768],
      ['strings/viola', 'viola', 'Bow', 'hotspot-3', 1440, 900],
      ['brass/horn', 'horn', 'Bell', 'hotspot-1', 844, 390],
      ['woodwinds/clarinet', 'clarinet', 'Keys', 'hotspot-2', 390, 740],
      ['brass/trombone', 'trombone', 'Mouthpiece', 'hotspot-2', 375, 667],
      ['strings/cello', 'cello', 'Bridge', 'hotspot-2', 430, 932],
      ['percussion/pitched-percussion', 'pitchedPercussion', 'Tone bars', 'hotspot-1', 768, 1024],
    ]
    let violinDraft
    for (const [index, [path, id, label, part, width, height]] of cases.entries()) {
      await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
      if (index === 0) await page.send('Page.navigate', { url: 'http://127.0.0.1:4174/' + path + '/explore' })
      else await goTo('/' + path + '/explore')
      const marker = `[...document.querySelectorAll('.instrument-anchor')].find(button => button.getAttribute('aria-label') === ${JSON.stringify(label)})`
      await until(`Boolean(${marker}) && Boolean(document.querySelector('.atlas-miniature-return'))`, `${path} marker not ready`)
      if (index === 0) await key('c')
      await evaluate(`(${marker}).click()`)
      await until("Boolean(document.querySelector('[data-hotspot-calibrating]'))", `${path} did not attach editor gestures`)
      const { x, y } = await until(`(() => {
        for (const [a,b] of [[.52,.44],[.64,.52],[.43,.34]]) {
          const x = innerWidth * a, y = innerHeight * b;
          if (document.elementFromPoint(x,y)?.matches('.instrument-explore__model-canvas canvas')) return { x, y };
        }
      })()`, `${path} canvas did not receive input`)
      const pointer = (type, options = {}) => page.send('Input.dispatchMouseEvent', { type, x, y, modifiers: 8, ...options })
      await pointer('mousePressed', { button: 'left', clickCount: 1 })
      await pointer('mouseMoved', { x: x + 24, y: y + 16, buttons: 1 })
      await pointer('mouseReleased', { x: x + 24, y: y + 16, button: 'left', clickCount: 1 })
      const profile = width < height ? 'portrait' : 'landscape'
      const storage = "JSON.parse(localStorage.getItem('atlas.hotspot-composition-editor.v1') ?? '{}').draft"
      await until(`${storage}?.[${JSON.stringify(id)}]?.[${JSON.stringify(part)}]?.${profile}?.position`,
        `${path} position was not persisted (${await evaluate("document.querySelector('.inspector-calibration__status')?.textContent")})`)
      if (id === 'viola') assert.equal(await evaluate(`JSON.stringify(${storage}.violin)`), violinDraft,
        'Viola edited the Violin draft for the shared model')
      if (id === 'violin') {
        violinDraft = await evaluate(`JSON.stringify(${storage}.violin)`)
        const before = await evaluate(`JSON.stringify(${storage})`)
        await pointer('mousePressed', { button: 'left', clickCount: 1 })
        await pointer('mouseMoved', { x: x + 60, y: y + 40, buttons: 1 })
        await evaluate("document.querySelector('.production-experience').dispatchEvent(new PointerEvent('pointercancel', {pointerId: 1, bubbles: true}))")
        await pointer('mouseReleased', { x: x + 60, y: y + 40, button: 'left', clickCount: 1 })
        assert.equal(await evaluate(`JSON.stringify(${storage})`), before)
      }
      await key('Escape')
      await until("document.querySelector('.production-experience').dataset.calibrationLayer === 'inspector' && !document.querySelector('.atlas-miniature-return')?.inert", `${path} did not return to overview calibration`)
      console.log(`Passed ${path} ${label} at ${width} × ${height}.`)
    }
  } else if (hotspotComposition) {
    const { mkdir, writeFile } = await import('node:fs/promises')
    const output = process.env.ATLAS_HOTSPOT_CAPTURE
    if (output) await mkdir(output, { recursive: true })
    await page.send('Network.enable')
    await page.send('Network.setBlockedURLs', { urls: ['*.m4a*', '*.mp3*', '*.opus*', '*.wav*', '*.ogg*'] })
    const size = (width, height) => page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
    await size(1280, 800)
    await page.send('Page.navigate', { url: 'http://127.0.0.1:4174/tests/fixtures/instrument-inspector.html?published=timpani' })
    const fixture = 'window.inspectorFixture'
    const geometry = `${fixture}?.stage?.getGeometry()`
    const focus = `${geometry}?.hotspot`
    const marker = "document.querySelector('.instrument-anchor[aria-label=Pedal]')"
    await until(`${geometry}?.overviewReady && Boolean(${marker})`, 'Published Timpani did not settle')
    const overview = await evaluate(geometry)
    await evaluate(`(${marker}).click()`)
    await until(`${focus}?.spotlight && ${geometry}.settled`, 'Timpani pedal did not settle')
    const original = await evaluate(geometry)
    const closeup = original.hotspot
    const near = (a, b, message) => assert.ok(Math.abs(a - b) < 1e-6, message ?? `${a} vs ${b}`)
    const samePose = (a, b) => ['position', 'target'].forEach(key => a[key].forEach((value, i) => near(value, b[key][i])))
    const preview = async (composition, profile = 'landscape') => {
      const hotspotPreview = { id: closeup.id, profile, composition }
      await evaluate(`${fixture}.render('timpani', { hotspotPreview: ${JSON.stringify(hotspotPreview)} })`)
      await until(`JSON.stringify(${focus}?.composition) === ${JSON.stringify(JSON.stringify(composition))} && ${geometry}.settled`, 'Preview did not settle')
      return evaluate(geometry)
    }
    const capture = async name => {
      if (!output) return
      const image = await page.send('Page.captureScreenshot', { format: 'png' })
      await writeFile(join(output, name + '.png'), Buffer.from(image.result.data, 'base64'))
    }
    const composition = { camera: closeup.composition.camera, position: [.1, -.08], description: { position: [.56, .64] } }
    const shifted = await preview(composition)
    samePose(shifted.hotspot.runtimeCamera, closeup.runtimeCamera)
    near(shifted.modelBounds.width, original.modelBounds.width, 'Projected model width changed with shift')
    near(shifted.modelBounds.height, original.modelBounds.height, 'Projected model height changed with shift')
    near(shifted.hotspot.spotlight.x - closeup.spotlight.x, shifted.hotspot.offset.resolved.x)
    near(shifted.hotspot.spotlight.y - closeup.spotlight.y, shifted.hotspot.offset.resolved.y)
    await capture('temporary-landscape-offset')
    const movedNote = await preview({ ...composition, description: { position: [.08, .10] } })
    assert.deepEqual(movedNote.hotspot.spotlight, shifted.hotspot.spotlight)
    assert.deepEqual(movedNote.modelBounds, shifted.modelBounds)
    assert.notEqual(movedNote.hotspot.description.bounds.top, shifted.hotspot.description.bounds.top)
    await capture('temporary-landscape-description')
    const camera = composition.camera
    const direction = camera.position.map((value, i) => value - camera.target[i])
    const distance = Math.hypot(...direction)
    const angle = .18
    const turned = [direction[0] * Math.cos(angle) + direction[2] * Math.sin(angle), direction[1],
      direction[2] * Math.cos(angle) - direction[0] * Math.sin(angle)]
    const angleOnly = { ...camera, position: camera.target.map((value, i) => value + turned[i]) }
    const angleResult = (await preview({ ...composition, camera: angleOnly })).hotspot
    near(Math.hypot(...angleResult.canonicalCamera.position.map((value, i) => value - angleResult.canonicalCamera.target[i])), distance)
    const zoomOnly = { ...camera, position: camera.target.map((value, i) => value + direction[i] * 1.15) }
    const zoomResult = (await preview({ ...composition, camera: zoomOnly })).hotspot
    near(Math.hypot(...zoomResult.canonicalCamera.position.map((value, i) => value - zoomResult.canonicalCamera.target[i])), distance * 1.15)
    near(zoomResult.spotlight.radius, angleResult.spotlight.radius)
    const targetOnly = { ...camera, target: camera.target.map((value, i) => value + (i === 0 ? distance * .04 : 0)) }
    const targetResult = (await preview({ ...composition, camera: targetOnly })).hotspot
    samePose(targetResult.canonicalCamera, targetOnly)
    assert.deepEqual(targetResult.description.bounds, shifted.hotspot.description.bounds)
    await size(430, 932)
    await until(`${focus}?.profile === 'portrait'`, 'Hotspot did not switch profiles')
    await preview({ camera: zoomOnly, position: [-.06, .12], description: { position: [.07, .83] } }, 'portrait')
    await capture('temporary-portrait')
    await size(1280, 800)
    await until(`${focus}?.profile === 'landscape'`, 'Hotspot did not restore its landscape profile')
    await until(`${geometry}.settled`, 'Renderer did not settle')
    assert.deepEqual((await evaluate(focus)).spotlight, closeup.spotlight)
    // Browser-driven idle verification after the last requested frame.
    await wait(250)
    const draws = await evaluate(`${fixture}.draws`)
    await wait(300)
    assert.equal(await evaluate(`${fixture}.draws`), draws)
    await evaluate(`${fixture}.stage.back()`)
    await until(`${geometry}?.overviewReady && !${focus} && ${geometry}.settled`, 'Overview did not recover')
    const restored = await evaluate(geometry)
    for (const key of ['left', 'top', 'width', 'height']) near(restored.modelBounds[key], overview.modelBounds[key])
    assert.deepEqual(await evaluate(`${fixture}.firstFrames`), ['timpani'])
    console.log('Passed published-model offset, description, camera controls, profile switches, idle drawing and overview restoration.')
  } else if (simplifiedHotspots) {
    const { mkdir, writeFile } = await import('node:fs/promises')
    const origin = process.env.ATLAS_PREVIEW_URL ?? 'http://127.0.0.1:4174'
    const output = process.env.ATLAS_HOTSPOT_CAPTURE
    const baseline = process.env.ATLAS_HOTSPOT_BASELINE === '1'
    if (output) await mkdir(output, { recursive: true })
    await page.send('Network.enable')
    await page.send('Network.setBlockedURLs', { urls: ['*.m4a*', '*.mp3*', '*.opus*', '*.wav*', '*.ogg*'] })
    if (!baseline) {
      await installAudioFixture(false, '/strings/cello/explore')
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
    }
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `
      window.hotspotRequests = [];
      new PerformanceObserver(list => { for (const entry of list.getEntries()) hotspotRequests.push(entry.name); })
        .observe({ type: 'resource', buffered: true });
    ` })
    const screenshotCases = [
      ['timpani-pedal','percussion/timpani','Pedal',1440,900],
      ['timpani-head','percussion/timpani','Head',390,844],
      ['violin-bow','strings/violin','Bow',1024,768],
    ]
    const additionalCases = [
      ['horn','brass/horn','Bell',1920,1080],
      ['clarinet','woodwinds/clarinet','Keys',844,390],
      ['trombone','brass/trombone','Mouthpiece',375,667],
      ['cello','strings/cello','Bridge',430,932],
      ['pitched-percussions','percussion/pitched-percussion','Tone bars',768,1024],
      ['contrabass','strings/contrabass','Bridge',1280,800],
      ['bassoon','woodwinds/bassoon','Bocal',640,480],
      ['flute','woodwinds/flute','Keys',820,1180],
      ['oboe','woodwinds/oboe','Reed',390,740],
      ['trumpet','brass/trumpet','Valves',360,640],
    ]
    const cases = baseline ? screenshotCases : [...screenshotCases, ...additionalCases]
    const requested = process.env.ATLAS_HOTSPOT_CASE
    const selectedCases = requested ? cases.filter(([name]) => requested.split(',').includes(name)) : cases
    assert.ok(selectedCases.length, `Unknown hotspot case ${requested}`)
    for (const [fixture, path, title, width, height] of selectedCases) {
      await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
      await page.send('Page.navigate', { url: origin + '/' + path + '/explore' })
      const marker = `[...document.querySelectorAll('.instrument-anchor')].find(button => button.getAttribute('aria-label')?.toLowerCase().includes('${title.toLowerCase()}'))`
      await until(`Boolean(document.querySelector('.atlas-miniature-return') && ${marker})`, `Inspector hotspot did not load for ${fixture}`)
      const transport = "document.querySelector('.atlas-transport')"
      if (fixture === 'cello') {
        await until(`Boolean(document.querySelector('.atlas-tutti-switch'))`, 'Fixture recording did not load')
        await evaluate(`window.savedTransport = ${transport}; document.querySelector('.atlas-tutti-switch').click(); ${transport}.querySelector('.playback__toggle').click()`)
        await until("window.fixtureSources.some(source => source.buffer.id.includes('/full_orchestra/'))", 'Fixture recording did not start')
        await evaluate("window.bed = window.fixtureSources.find(source => source.buffer.id.includes('/full_orchestra/')); window.fixtureClock = 3")
      }
      await evaluate(`window.focusRequestStart = window.hotspotRequests.length; (${marker}).click()`)
      await until(`document.querySelector('.instrument-anatomy-label h3')?.textContent.toLowerCase().includes('${title.toLowerCase()}') &&
        Number(getComputedStyle(document.querySelector('.instrument-explore__spotlight')).opacity) > .99`, `Anatomy close-up did not settle for ${fixture}`)
      if (output) {
        const image = await page.send('Page.captureScreenshot', { format: 'png' })
        await writeFile(join(output, fixture + '.png'), Buffer.from(image.result.data, 'base64'))
      }
      if (!baseline) {
        if (process.env.ATLAS_ASSERT_NO_EDITOR) {
          await evaluate("document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', bubbles: true }))")
          assert.equal(await evaluate("Boolean(document.querySelector('[data-calibration-layer], [data-hotspot-calibrating], .inspector-calibration__status'))"), false)
        }
        assert.equal(await evaluate("Boolean(document.querySelector('.instrument-actions, .instrument-action, .instrument-anatomy-label__icon'))"), false)
        assert.ok(await evaluate(`(() => {
          const [book, title, copy] = document.querySelector('.instrument-anatomy-copy').children;
          const [icon, heading, body] = [book, title, copy].map(element => element.getBoundingClientRect());
          return book.matches('svg[aria-hidden="true"]') && heading.left === body.left && icon.left === heading.left &&
            icon.bottom < heading.top && heading.bottom < body.top &&
            parseFloat(getComputedStyle(title).fontSize) > parseFloat(getComputedStyle(copy).fontSize);
        })()`))
        assert.ok(await evaluate("document.querySelector('.atlas-transport')?.getBoundingClientRect().height > 0"))
        assert.ok(await evaluate("document.querySelector('.atlas-miniature-return').inert"))
        assert.ok(await evaluate(`(() => {
          const caption = document.querySelector('.production-map-caption-slot .map-composition-content');
          const note = document.querySelector('.instrument-anatomy-label').getBoundingClientRect();
          return caption.inert && Number(getComputedStyle(caption).opacity) === 0 &&
            note.left >= 0 && note.top >= 0 && note.right <= innerWidth &&
            note.bottom <= document.querySelector('.atlas-transport').getBoundingClientRect().top;
        })()`))
        assert.deepEqual(await evaluate(`window.hotspotRequests.slice(window.focusRequestStart).filter(url => /\\.(mp3|wav|ogg|m4a|opus|aac|flac)(?:$|\\?)/i.test(url))`), [])
        const spotlight = "document.querySelector('.instrument-explore__spotlight')"
        const radius = `Number(${spotlight}.style.background.match(/radial-gradient\\((?:circle )?([\\d.]+)px/)?.[1])`
        assert.ok(Math.abs(await evaluate(radius) - Math.min(width, height) * .62) < 1, await evaluate(`${spotlight}.style.background`))
        if (fixture === 'timpani-pedal') {
          await page.send('Emulation.setDeviceMetricsOverride', { width: 430, height: 932, deviceScaleFactor: 1, mobile: false })
          await until(`Math.abs((${radius}) - 430 * .62) < 1`, 'Spotlight did not resize with the viewport')
          await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
          await until(`Math.abs((${radius}) - ${height} * .62) < 1`, 'Spotlight did not return to landscape')
        }
        if (fixture === 'cello') {
          assert.equal(await evaluate(`${transport} === window.savedTransport && !window.bed.stopped && window.fixtureContexts.length === 1`), true)
          await evaluate("window.fixtureClock = 5")
        }
        if (fixture === 'timpani-head') {
          const touch = { x: width / 2, y: height / 2 }
          await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [touch] })
          await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        } else if (fixture === 'violin-bow') {
          await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
          await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
        } else if (fixture !== 'timpani-pedal') {
          await evaluate("document.querySelector('.instrument-anatomy-return').click()")
        } else {
          const center = { x: width / 2, y: height / 2 }
          await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...center, button: 'left', clickCount: 1 })
          await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...center, button: 'left', clickCount: 1 })
        }
        await until("!document.querySelector('.atlas-miniature-return')?.inert && Number(getComputedStyle(document.querySelector('.instrument-explore__spotlight')).opacity) === 0", 'The overview did not return')
        assert.equal(await evaluate('location.pathname'), '/' + path + '/explore')
        assert.equal(await evaluate(`(() => {
          const arrow = document.querySelector('.map-content-parent svg').getBoundingClientRect();
          const back = document.querySelector('[data-caption-back]').getBoundingClientRect();
          return back.left - arrow.right;
        })()`), 8)
        if (fixture === 'cello') {
          assert.equal(await evaluate(`${transport} === window.savedTransport && !window.bed.stopped && window.fixtureContexts.length === 1 && document.querySelector('.atlas-tutti-switch').getAttribute('aria-checked') === 'true'`), true)
          await until(`Number(${transport}.querySelector('input[type=range]').value) >= 4`, 'Playback position did not continue')
        }
        if (fixture === 'violin-bow') assert.equal(await evaluate(`document.activeElement === (${marker})`), true)
        if (fixture === 'pitched-percussions') {
          await evaluate(`(${marker}).click()`)
          await until(`Number(getComputedStyle(${spotlight}).opacity) > 0`, 'Repeat focus did not start')
          await evaluate("document.querySelector('.instrument-anatomy-return').click()")
          await until("!document.querySelector('.atlas-miniature-return')?.inert", 'Interrupted focus did not restore the overview')
          await evaluate("document.querySelector('.atlas-miniature-return').click()")
          await until(`location.pathname === '/${path}'`, 'Miniature did not return to the map from the restored overview')
        }
        console.log(`Passed ${fixture} at ${width} × ${height}.`)
      }
    }
    if (output) console.log('Captured Timpani pedal, Timpani head and Violin bow.')
  } else if (inspectorSymmetry) {
    const { writeFile, mkdir } = await import('node:fs/promises')
    const origin = process.env.ATLAS_PREVIEW_URL ?? 'http://127.0.0.1:4174'
    const output = process.env.ATLAS_FRAMING_CAPTURE
    const baseline = process.env.ATLAS_FRAMING_BASELINE === '1'
    if (output) await mkdir(output, { recursive: true })
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `
      window.inspectorReports = [];
      window.addEventListener('message', event => {
        if (event.origin === location.origin && event.data?.type === 'atlas-inspector-frame') window.inspectorReports.push(event.data.frame);
      });
      window.addEventListener('DOMContentLoaded', () => {
        const style = document.createElement('style');
        style.textContent = '.inspector-safe-area { padding-left: 72px !important; padding-right: 16px !important; }';
        document.head.append(style);
      });
    ` })
    const landscape = [[1920,1080], [1440,900], [1280,800], [1024,768], [844,390], [640,480]]
    const portrait = [[820,1180], [768,1024], [430,932], [390,844], [390,740], [375,667], [360,640]]
    const routes = ['strings/cello', 'strings/contrabass', 'strings/violin', 'strings/viola', 'brass/trombone',
      'woodwinds/bassoon', 'woodwinds/flute', 'brass/horn', 'woodwinds/clarinet', 'other/harp', 'other/piano', 'percussion/timpani']
    const resize = (width, height) => page.send('Emulation.setDeviceMetricsOverride', {
      width, height, deviceScaleFactor: width <= 430 ? 2 : 1, mobile: false,
    })
    const results = []
    for (const [index, path] of (baseline ? routes.slice(0, 1) : routes).entries()) {
      await resize(1440, 900)
      await page.send('Page.navigate', { url: origin + '/' + path + '/explore?inspector-composition-preview' })
      await until(`location.pathname.endsWith('/${path}/explore') && window.inspectorReports?.length`, `Inspector unavailable for ${path}`)
      const sample = async (width, height) => {
        await resize(width, height)
        const report = await until(`window.inspectorReports.findLast(({ geometry }) =>
          geometry.overview?.width === ${width} && geometry.overview?.height === ${height} &&
          geometry.overviewReady)`, `Geometry unavailable for ${path} at ${width} × ${height}`)
        const { bounds, frame, playback, composition } = report.geometry.overview
        const error = [bounds.left + bounds.width / 2 - width / 2, bounds.top + bounds.height / 2 - height / 2]
        const fill = Math.max(bounds.width / frame.width, bounds.height / frame.height)
        if (!baseline) {
          assert.ok(Math.max(...error.map(Math.abs)) < .01, JSON.stringify({ path, width, height, error }))
          assert.ok(Math.abs(fill - .94 * composition.model.scale) < .003)
          const canvas = await evaluate("document.querySelector('.instrument-explore canvas').getBoundingClientRect().toJSON()")
          assert.ok(Math.abs(canvas.width - width) < 1 && Math.abs(canvas.height - height) < 1)
        }
        const result = { path, width, height, playback, bounds, frame, error, fill, scale: composition.model.scale,
          distance: report.geometry.overview.distance }
        results.push(result)
        if (output && (width === 1440 || width === 390 && height === 844) && (index === 0 || !baseline && /trombone|contrabass|flute/.test(path))) {
          await until("Boolean(document.querySelector('.atlas-miniature-return'))", 'Inspector did not settle visually')
          const capture = await page.send('Page.captureScreenshot', { format: 'png' })
          await writeFile(join(output, `${path.split('/').at(-1)}-${width}x${height}.png`), Buffer.from(capture.result.data, 'base64'))
        }
      }
      const sizes = !baseline && index === 0 ? [...landscape, ...portrait] : [[1440,900],[390,844]]
      for (const [width, height] of sizes) await sample(width, height)
      if (!baseline && index === 0) {
        for (let height = 700; height <= 900; height += 25) await sample(391, height)
      }
    }
    if (output) await writeFile(join(output, 'measurements.json'), JSON.stringify(results, null, 2) + '\n')
    console.log(`Captured ${results.length} model framing measurements.`)
  } else if (stage65Inspector) {
    const { verifyInspectorCompositionBrowser } = await import('./inspector-composition-browser.mjs')
    await verifyInspectorCompositionBrowser({ page, evaluate, until, wait })
  } else if (stageFiveInspector) {
    await page.send('Network.enable')
    await page.send('Network.setBlockedURLs', { urls: ['https://*'] })
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1000, height: 760, deviceScaleFactor: 1, mobile: false })
    await page.send('Page.navigate', { url: 'http://127.0.0.1:4174/tests/fixtures/instrument-inspector.html' })
    const fixture = 'window.inspectorFixture'
    const status = `${fixture}?.status.at(-1)?.[1]`
    await until(`${status} === 'error'`, 'Public model error callback missing')
    assert.deepEqual(await evaluate(`${fixture}.firstFrames`), [])
    await evaluate(`${fixture}.failViolin = false; ${fixture}.stage.retry()`)
    await until(`${status} === 'ready'`, 'Retry did not render a first frame')
    assert.deepEqual(await evaluate(`${fixture}.firstFrames`), ['violin'])
    assert.equal(await evaluate(`${fixture}.modelRequests.length`), 2)
    await until(`${fixture}.stage?.getGeometry().settled && ${fixture}.draws > 0`, 'Renderer did not settle')
    await wait(400) // Allow the overview's initial rotate hint to appear.
    const draws = await evaluate(`${fixture}.draws`)
    await wait(300)
    assert.equal(await evaluate(`${fixture}.draws`), draws, 'Idle Inspector kept drawing')
    const geometry = `${fixture}.stage?.getGeometry()`
    await until(`${geometry}?.hotspots.some(point => point.id === 'Anchor_Bow' && point.interactionBounds)`, 'Visible marker geometry missing')
    const bounds = await evaluate(`(() => {
      const geometry = ${geometry}
      const bow = geometry.hotspots.find(point => point.id === 'Anchor_Bow')
      const origin = document.querySelector('.instrument-explore').getBoundingClientRect()
      const target = document.querySelector('.instrument-anchor[aria-label=Bow]').getBoundingClientRect()
      return { geometry, expected: { left: target.left - origin.left, top: target.top - origin.top, width: target.width, height: target.height }, bow }
    })()`)
    assert.ok(bounds.geometry.modelBounds.width > 0)
    assert.deepEqual(bounds.bow.interactionBounds, bounds.expected)
    assert.deepEqual(bounds.bow.markerBounds, bounds.expected)
    assert.equal(bounds.expected.width, 44)
    const hidden = bounds.geometry.hotspots.find(point => point.id === 'Anchor_Chinrest')
    assert.deepEqual(hidden, { id: 'Anchor_Chinrest', visible: false, occluded: true, markerBounds: null, interactionBounds: null })
    const previousOverview = await evaluate(`${geometry}.overview`)
    const plannedTarget = bounds.geometry.overviewHotspots.find(point => point.id === 'Anchor_Bow').interactionBounds
    await evaluate(`(() => {
      const wrapper = document.querySelector('.instrument-explore__model')
      wrapper.style.transform = 'translateY(12px) scale(.8)'
      wrapper.inert = true
      ${fixture}.stage.resetOverview()
    })()`)
    await until(`${geometry}.overviewReady && ${geometry}.overview.revision > ${previousOverview.revision}`, 'Hidden destination geometry did not settle')
    const destination = await evaluate(`(() => {
      const { hotspots, overviewHotspots } = ${geometry}
      const bow = point => point.id === 'Anchor_Bow'
      return { planned: overviewHotspots.find(bow).interactionBounds, live: hotspots.find(bow).interactionBounds }
    })()`)
    assert.equal(destination.live, null)
    for (const axis of ['left', 'top', 'width', 'height']) {
      assert.ok(Math.abs(destination.planned[axis] - plannedTarget[axis]) < 0.1, 'Destination geometry follows the untransformed stage')
    }
    await evaluate(`(() => {
      const wrapper = document.querySelector('.instrument-explore__model')
      wrapper.style.transform = ''
      wrapper.inert = false
    })()`)
    const readPose = () => evaluate(`${fixture}.pose()`)
    const authored = await readPose()
    const canvas = await evaluate("document.querySelector('.instrument-explore canvas').getBoundingClientRect().toJSON()")
    const center = { x: canvas.left + canvas.width / 2, y: canvas.top + canvas.height / 2 }
    await page.send('Input.dispatchMouseEvent', { ...center, type: 'mousePressed', button: 'left', clickCount: 1 })
    const turned = { x: center.x + 82, y: center.y + 38 }
    await page.send('Input.dispatchMouseEvent', { ...turned, type: 'mouseMoved', buttons: 1 })
    await page.send('Input.dispatchMouseEvent', { ...turned, type: 'mouseReleased', button: 'left', clickCount: 1 })
    await page.send('Input.dispatchMouseEvent', { ...center, type: 'mouseWheel', deltaY: 210, deltaX: 0 })
    await wait(300)
    await until(`${geometry}.settled`, 'Interactive overview did not settle')
    const beforeFocus = await readPose()
    assert.ok(Math.abs(beforeFocus.distance - authored.distance) > .01)
    assert.ok(Math.max(...beforeFocus.orientation.map((value, i) => Math.abs(value - authored.orientation[i]))) > .01)
    await evaluate(`document.querySelector('.instrument-anchor[aria-label=Bow]').click()`)
    await until(`${geometry}?.selectedPartId === 'Anchor_Bow'`, 'Hotspot focus was not selected')
    await until(`${geometry}.hotspot?.ready`, 'Named-anchor camera did not settle')
    await evaluate(`${fixture}.stage.setHotspotOrbit(camera => { window.namedAnchorCamera = camera })`)
    const surface = await evaluate("document.querySelector('.instrument-explore canvas').getBoundingClientRect().toJSON()")
    const point = { x: surface.left + surface.width / 2, y: surface.top + surface.height / 2 }
    const spotlightPosition = "document.querySelector('.instrument-explore__spotlight').style.background"
    await page.send('Input.dispatchMouseEvent', { ...point, type: 'mousePressed', button: 'left', clickCount: 1 })
    for (const [dx, dy] of [[16, 7], [32, 15], [48, 22]]) {
      const previousSpotlight = await evaluate(spotlightPosition)
      await page.send('Input.dispatchMouseEvent', { x: point.x + dx, y: point.y + dy, type: 'mouseMoved', buttons: 1 })
      await until(`${spotlightPosition} !== ${JSON.stringify(previousSpotlight)}`, 'Hotspot spotlight did not redraw during a held orbit drag')
      assert.equal(await evaluate('Boolean(window.namedAnchorCamera)'), false, 'Orbit pose was captured before release')
    }
    await page.send('Input.dispatchMouseEvent', { x: point.x + 48, y: point.y + 22, type: 'mouseReleased', button: 'left', clickCount: 1 })
    await until("Boolean(window.namedAnchorCamera?.position.length === 3)", 'Legacy named-anchor orbit was not captured')
    assert.equal(await evaluate(`${fixture}.stage.back()`), true)
    assert.deepEqual(await evaluate(`${fixture}.selections`), ['Anchor_Bow', null])
    await until(`!document.querySelector('.instrument-anchors').inert && ${geometry}.settled`, 'Overview did not recover from interrupted focus')
    const afterFocus = await readPose()
    const errors = Object.fromEntries(Object.entries(beforeFocus).map(([field, value]) => [
      field, Array.isArray(value) ? Math.max(...value.map((element, index) => Math.abs(element - afterFocus[field][index])))
        : Math.abs(value - afterFocus[field]),
    ]))
    for (const [field, error] of Object.entries(errors)) assert.ok(error < 1e-8, `${field} restoration error: ${error}`)
    console.log('Interactive overview restoration errors', JSON.stringify(errors))
    assert.equal(await evaluate(`${fixture}.stage.back()`), false)
    await evaluate(`window.firstInspectorCanvas = document.querySelector('canvas'); window.firstModelBounds = ${geometry}.modelBounds`)
    await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: false })
    await evaluate(`${fixture}.render('violin', { width: 320, height: 740,
      headerHeight: 52, playbackHeight: 36, safeArea: { top: 54, left: 8, right: 8, bottom: 38 },
      contextualMap: { left: 47, top: 85, width: 80, height: 70 } })`)
    await until(`document.querySelector('.instrument-explore')?.clientWidth === 320 &&
      Math.abs(${geometry}?.modelBounds?.left - window.firstModelBounds.left) > 5`, 'Portrait geometry did not update')
    assert.equal(await evaluate("document.querySelector('canvas') === window.firstInspectorCanvas"), true)
    assert.equal(await evaluate("getComputedStyle(document.querySelector('.spatial-type')).paddingTop"), '54px')
    assert.deepEqual(await evaluate(`${fixture}.firstFrames`), ['violin'])
    const portrait = await readPose()
    const touchCanvas = await evaluate("document.querySelector('.instrument-explore canvas').getBoundingClientRect().toJSON()")
    const touch = { x: touchCanvas.left + touchCanvas.width / 2, y: touchCanvas.top + touchCanvas.height / 2 }
    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [touch] })
    await page.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: touch.x - 55, y: touch.y + 36 }] })
    await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await wait(300)
    await until(`${geometry}.settled`, 'Touch overview did not settle')
    const beforeResize = await readPose()
    assert.ok(Math.max(...beforeResize.orientation.map((value, i) => Math.abs(value - portrait.orientation[i]))) > .01)
    const relativeZoom = beforeResize.distance / await evaluate(`${geometry}.overview.distance`)
    await evaluate("document.querySelector('.instrument-anchor[aria-label=Bow]').click()")
    await until(`Number(document.querySelector('.instrument-explore').style.getPropertyValue('--anatomy-focus')) > 0`, 'Anatomy entry did not start')
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1000, height: 760, deviceScaleFactor: 1, mobile: false })
    await evaluate(`${fixture}.render('violin')`)
    await until("document.querySelector('.instrument-explore')?.clientWidth === 820", 'Landscape viewport did not apply')
    await evaluate(`${fixture}.stage.back()`)
    await until(`!document.querySelector('.instrument-anchors').inert && ${geometry}.settled`, 'Adaptive overview did not settle')
    const adapted = await readPose()
    assert.deepEqual(adapted.modelMatrix, beforeResize.modelMatrix)
    const orientationError = Math.max(...beforeResize.orientation.map((value, i) => Math.abs(value - adapted.orientation[i])))
    const relativeZoomError = Math.abs(adapted.distance / await evaluate(`${geometry}.overview.distance`) - relativeZoom)
    assert.ok(orientationError < 1e-8, `Adaptive orientation error: ${orientationError}`)
    assert.ok(relativeZoomError < 1e-8, `Adaptive relative zoom error: ${relativeZoomError}`)
    console.log('Adaptive overview restoration errors', JSON.stringify({ orientationError, relativeZoomError }))
    await evaluate(`document.querySelector('.instrument-performance-trigger').click()`)
    await until(`${fixture}.media.some(([, phase]) => phase === 'start')`, 'Performance intent missing')
    await evaluate(`${fixture}.stage.back()`)
    await until(`${fixture}.media.at(-1)?.[1] === 'end'`, 'Performance close did not release its intent')
    assert.deepEqual(await evaluate(`${fixture}.media`), [['performance', 'start'], ['performance', 'end']])
    await evaluate(`${fixture}.render('cello')`)
    await until(`${fixture}.releaseCello && ${status} === 'loading'`, 'Replacement request did not start')
    await evaluate(`${fixture}.render('violin')`)
    await until(`${status} === 'ready' && ${fixture}.firstFrames.length === 2`, 'Cached violin did not render')
    await evaluate(`${fixture}.releaseCello()`)
    await wait(300)
    assert.deepEqual(await evaluate(`${fixture}.firstFrames`), ['violin', 'violin'])
    assert.equal(await evaluate(`${geometry}.selectedPartId`), null)
    assert.equal(await evaluate("window.firstInspectorCanvas.isConnected"), false)
    await evaluate("document.querySelector('.instrument-performance-trigger').click()")
    await until(`${fixture}.media.at(-1)?.[1] === 'start'`, 'Remounted performance did not acquire an intent')
    await evaluate(`${fixture}.dispose()`)
    await until(`${fixture}.media.at(-1)?.[1] === 'end'`, 'Inspector disposal did not release its media intent')
    await until(`!${fixture}.stage && !document.querySelector('canvas, .instrument-explore')`, 'Inspector did not dispose')
    await evaluate(`${fixture}.render('violin')`)
    await until(`${status} === 'ready' && ${fixture}.firstFrames.length === 3`, 'Inspector did not remount')
    assert.equal(await evaluate(`${fixture}.modelRequests.length`), 3, 'Decoded cache was lost across mounts')
    assert.equal(await evaluate(`performance.getEntriesByType('resource').some(({ name }) => name.includes('/modules/orchestra-map/') || name.includes('/modules/audio-engine/'))`), false)
    console.log('Standalone Inspector passed error/retry, first frame, projection, portrait resize, media intents, stale replacement, disposal, remount, and module isolation.')
  } else if (ensembleIllumination) {
    const size = (width, height) => page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
    const panel = "document.querySelector('.production-map-ensemble')"
    const core = id => `document.querySelector('[data-ensemble-entry] [data-miniature-core="${id}"]')`
    const opacity = id => `Number(document.querySelector('[data-miniature-halo="${id}"]')?.getAttribute('fill-opacity'))`
    const mix = mode => until(`productionAudio.engine.diagnostics().focusMode === '${mode}' && !productionAudio.engine.diagnostics().preparing`, 'Mix did not commit')
      .catch(async error => { throw Error(error.message + ': ' + JSON.stringify(await evaluate(
        '({ mix: productionAudio.engine.diagnostics(), load: productionAudio.engine.loadSnapshot(), transport: productionAudio.engine.transportSnapshot() })'
      ))) })
    const tutti = "document.querySelector('.atlas-tutti-switch')"
    const pin = "document.querySelector('.production-map-content [data-caption-pin]')"
    const toggle = "document.querySelector('.playback__toggle')"
    const capture = async name => {
      const output = process.env.ATLAS_ENSEMBLE_CAPTURE
      if (!output) return
      const { mkdir, writeFile } = await import('node:fs/promises')
      await mkdir(output, { recursive: true })
      const shot = await page.send('Page.captureScreenshot', { format: 'png' })
      await writeFile(join(output, name + '.png'), Buffer.from(shot.result.data, 'base64'))
    }
    const seek = position => evaluate(`productionAudio.engine.seek(${position})`)
    const orientations = [[960, 600, 'landscape'], [430, 850, 'portrait']]
    await size(...orientations[0])
    await page.send('Page.navigate', { url: 'http://127.0.0.1:4174/tests/fixtures/production-audio.html?silent-audio&ensemble-activity' })
    await until(`Boolean(${core('cello')} && ${core('horn')})`, 'Persisted Strings and Horn miniatures missing')
    const geometry = () => evaluate(`[...document.querySelectorAll('.atlas-ensemble-miniature')].map(svg => [
      svg.getAttribute('viewBox'), ...[...svg.querySelectorAll('[data-miniature-core] circle')].map(circle =>
        ['cx', 'cy', 'r'].map(key => circle.getAttribute(key)))])`)
    const initialGeometry = await geometry()
    for (const [width, height, orientation] of orientations) {
      await size(width, height)
      await until(`${panel}.dataset.orientation === '${orientation}'`, 'Ensemble orientation did not settle')
      assert.equal(await evaluate(opacity('cello')), 0)
      await capture(orientation + '-rest')
    }
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
    await until("document.querySelector('.conductor-invitation')?.matches('[data-settled]:not([inert])')", 'Conductor was unavailable')
    const conductor = await evaluate(`(() => {
      const box = document.querySelector('.conductor-invitation button').getBoundingClientRect()
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    })()`)
    for (const type of ['mousePressed', 'mouseReleased']) {
      await page.send('Input.dispatchMouseEvent', { type, ...conductor, button: 'left', clickCount: 1 })
    }
    await mix('ensemble')
    for (const [width, height, orientation] of orientations) {
      await size(width, height)
      await until(`${panel}.dataset.orientation === '${orientation}' && ${opacity('cello')} > .82 && ${opacity('horn')} > .82`, 'Peak miniature illumination did not appear')
      assert.ok(await evaluate(`${opacity('viola')} > 0 && ${opacity('viola')} < ${opacity('cello')}`))
      assert.deepEqual(await geometry(), initialGeometry)
      assert.equal(await evaluate(`getComputedStyle(${core('cello')}.closest('svg')).overflow`), 'visible')
      await capture(orientation + '-peak')
    }
    await evaluate(`(() => {
      const button = document.querySelector('[data-ensemble-entry="/brass/horn"]')
      const box = button.getBoundingClientRect()
      const x = box.x + box.width / 2, y = box.y + box.height / 2
      const event = (type, dy) => new PointerEvent(type, { bubbles: true, isPrimary: true,
        pointerId: 55, button: 0, pointerType: 'mouse', clientX: x, clientY: y + dy })
      button.dispatchEvent(event('pointerdown', 0))
      document.dispatchEvent(event('pointermove', 26))
      const clone = document.querySelector('.atlas-ensemble-drag-preview')
      if (!clone) throw Error('Missing removal clone')
      const halo = clone.querySelector('[data-miniature-halo="horn"]')
      if (Number(halo.getAttribute('fill-opacity')) < .82) throw Error('Removal clone lost activity')
      for (const circle of halo.querySelectorAll('circle')) {
        const id = circle.getAttribute('fill').slice(5, -1)
        if (!clone.contains(document.getElementById(id))) throw Error('Removal clone gradient was not local')
      }
      document.dispatchEvent(event('pointerup', 0))
    })()`)
    await goTo('/woodwinds/flute')
    await until(`${pin} && !${pin}.closest('[inert]')`, 'Navigation to unpinned Flute did not settle')
    assert.ok(await evaluate(`${opacity('cello')} > 0 && productionAudio.read().audibleWeights.get('flute') === 0`))
    await evaluate(`${tutti}.click()`)
    await mix('orchestra')
    await goTo('/strings/cello')
    await until(`${pin} && !${pin}.closest('[inert]') && document.querySelector('.production-map-content h1')?.textContent === 'Cello'`, 'Cello pin unavailable')
    await evaluate(`${pin}.click()`)
    await until("document.querySelector('[data-ensemble-entry=\"/strings/viola\"]') && !document.querySelector('[data-ensemble-entry=\"/strings\"]')", 'Strings did not expand')
    assert.equal(await evaluate(`Boolean(${core('cello')})`), false)
    const movingViola = "document.querySelector('[data-ensemble-family-motion] [data-miniature-halo=viola]')"
    await until(`Boolean(${movingViola}) && Number(${movingViola}.getAttribute('fill-opacity')) > 0`,
      'The moving Viola seats did not inherit their illumination')
    assert.ok(await evaluate(`Number(${movingViola}.getAttribute('fill-opacity')) === ${opacity('viola')}`),
      'Moving and destination Viola seats should share one envelope')
    await evaluate(`${pin}.click()`)
    await until(`document.querySelector('[data-ensemble-entry="/strings"]') && ${opacity('cello')} > 0`, 'New Strings miniature did not synchronize')
    await evaluate(`${tutti}.click()`)
    await mix('ensemble')
    await seek(15)
    const observe = duration => evaluate(`new Promise(resolve => {
      const start = performance.now(), reads = productionAudio.reads, commits = productionAudio.commits
      let writes = 0, batches = 0
      const observer = new MutationObserver(records => {
        const count = records.filter(record => record.target.matches('[data-miniature-core], [data-miniature-halo]')).length
        if (count) { writes += count; batches++ }
      })
      observer.observe(${panel}, { subtree: true, attributes: true, attributeFilter: ['style', 'fill-opacity'] })
      setTimeout(() => {
        observer.disconnect()
        resolve({ ms: performance.now() - start, writes, batches, reads: productionAudio.reads - reads, commits: productionAudio.commits - commits })
      }, ${duration})
    })`)
    const playing = await observe(1400)
    assert.ok(playing.writes > 0 && playing.batches <= Math.ceil(playing.ms / 1000 * 30) + 2)
    await evaluate(`${toggle}.click()`)
    await until(`${opacity('cello')} === 0 && ${opacity('horn')} === 0`, 'Paused miniatures did not decay')
    const idle = await observe(700)
    assert.equal(idle.writes, 0)
    await seek(2)
    await evaluate(`${toggle}.click()`)
    await until(`${opacity('cello')} > .82`, 'Resumed miniature did not regain activity')
    await seek(89.8)
    await until(`${toggle}.getAttribute('aria-label') === 'Play' && ${opacity('cello')} === 0 && ${opacity('horn')} === 0`,
      'Completion left the miniatures illuminated')
    await seek(2)
    await evaluate(`${toggle}.click()`)
    await until(`${opacity('cello')} > .82`, 'Restarted miniature did not regain activity')
    await evaluate("document.querySelector('[aria-label=\"Remove all pinned groups\"]').click()")
    await until("!document.querySelector('.atlas-ensemble-miniature')", 'Clear left attached miniatures')
    const empty = await observe(700)
    assert.equal(empty.writes, 0)
    console.log(JSON.stringify({ playing, idle, empty }))
    await evaluate('productionAudio.unmount()')
    console.log('Passed audible SVG illumination, geometry, family independence, both orientations, cloned gradients, membership, pause, seek, resume and completion.')
  } else if (stageFourAudio) {
    const output = process.env.ATLAS_RECORDING_CAPTION_CAPTURE ?? process.env.ATLAS_AUDIBLE_CAPTURE ?? process.env.ATLAS_CONDUCTOR_CAPTURE
    const captureIntro = async name => {
      if (!output) return
      const { mkdir, writeFile } = await import('node:fs/promises')
      await mkdir(output, { recursive: true })
      const image = await page.send('Page.captureScreenshot', { format: 'png' })
      await writeFile(join(output, name + '.png'), Buffer.from(image.result.data, 'base64'))
    }
    await installAudioFixture(true)
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `
      const fixtureFetch = window.fetch
      window.fetch = (input, options) => {
        if (!new URL(input, location.href).pathname.endsWith('.glb')) return fixtureFetch(input, options)
        const triangle = new Float32Array([-.4, -.7, 0, .4, -.7, 0, 0, .7, .2])
        const data = btoa(String.fromCharCode(...new Uint8Array(triangle.buffer)))
        return Promise.resolve(Response.json({
          asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
          meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
          accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [-.4, -.7, 0], max: [.4, .7, .2] }],
          bufferViews: [{ buffer: 0, byteLength: triangle.byteLength }],
          buffers: [{ byteLength: triangle.byteLength, uri: 'data:application/octet-stream;base64,' + data }],
        }))
      }
    ` })
    await page.send('Emulation.setDeviceMetricsOverride', { width: 640, height: 480, deviceScaleFactor: 1, mobile: false })
    await page.send('Page.navigate', { url: 'http://127.0.0.1:4174/tests/fixtures/production-audio.html' })
    const footer = "document.querySelector('.production-experience .atlas-transport')"
    const work = `${footer}.querySelector('.atlas-recording-caption')`
    const workTrack = `${work}.querySelector('.atlas-recording-caption__track')`
    const toggle = `${footer}.querySelector('.playback__toggle')`
    const state = expression => evaluate(`(() => { const { engine, read } = window.productionAudio; return ${expression} })()`)
    const invitation = "document.querySelector('.conductor-invitation')"
    const play = `${invitation}.querySelector('button')`
    const invitationReady = `${invitation}?.matches('[data-overview][data-settled]:not([inert])')`
    await until(`${footer}?.textContent.includes('Recording unavailable')`, 'Production load error did not appear').catch(async error => {
      const state = await evaluate(`({ path: location.pathname, footer: ${footer}?.textContent,
        fixture: Boolean(window.productionAudio), manifest: window.fixtureFailManifest })`)
      throw new Error(`${error.message}: ${JSON.stringify(state)}`)
    })
    await until(invitationReady, 'Conductor was not available after the load error')
    assert.ok(await evaluate(`${footer}.inert && ${footer}.getAttribute('aria-hidden') === 'true' && Number(getComputedStyle(${footer}).opacity) === 0`))
    assert.equal(await evaluate(`getComputedStyle(${play}, '::before').animationName`), 'none')
    const position = `[${invitation}.style.getPropertyValue('--conductor-x'), ${invitation}.style.getPropertyValue('--conductor-y'), ${footer}.getBoundingClientRect().height]`
    const initial = await evaluate(position)
    await goTo('/strings')
    await until(`${invitation}.inert`, 'Conductor remained interactive in a family')
    await goTo('/strings/cello/explore')
    await until("Boolean(document.querySelector('.atlas-miniature-return'))", 'Inspector did not open before playback')
    assert.ok(await evaluate(`${footer}.inert && ${invitation}.inert && window.fixtureSources.length === 0`))
    await goTo('/')
    await until(invitationReady, 'Returning to the full overview did not restore the conductor')
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
    await until(`getComputedStyle(${play}, '::before').animationPlayState === 'running'`, 'Conductor ripple did not run')
    await wait(550)
    await captureIntro('before-playback')
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
    await evaluate(`window.fixtureFailManifest = false; window.fixtureHoldManifest = true; ${play}.focus(); ${play}.click(); ${play}.click()`)
    await until(`window.fixtureContinueManifest && ${invitation}.dataset.phase === 'pending'`, 'Slow Retry did not show pending playback')
    assert.ok(await evaluate(`${footer}.inert && window.fixtureSources.length === 0 && window.fixtureContexts.length === 2`))
    await goTo('/strings')
    await until(`${invitation}.inert`, 'Conductor remained interactive during navigation with a pending start')
    await goTo('/')
    await until(invitationReady, 'Pending conductor did not return after navigation')
    await evaluate('window.fixtureContinueManifest()')
    await until(`! ${footer}.inert && Boolean(${toggle})`, 'The transport did not reveal after first scheduling')
    assert.deepEqual(await evaluate(position), initial, 'First playback changed the overview projection or footer reservation')
    assert.ok(await evaluate(`${invitation}.inert && ${invitation}.dataset.phase === 'complete'`))
    await captureIntro('after-playback')
    assert.equal(await evaluate('window.fixtureContexts.filter(context => !context.closed).length'), 1)
    assert.equal(await state('read().profileStatus'), 'fallback')
    await until('Boolean(window.fixtureReleaseVisual)', 'Visual activity request did not start')
    await evaluate('window.fixtureReleaseVisual()')
    await until("window.productionAudio.lastSample?.profile === 'revised'", 'Profile replacement did not wake the idle map')
    await evaluate(`window.savedFooter = ${footer}; window.savedCanvas = document.querySelector('.production-orchestra-map__canvas canvas')
      window.savedToggle = ${toggle}; true`)
    await until("window.fixtureSources.some(source => source.buffer.id.includes('/full_orchestra/'))", 'Bed did not start')
    await evaluate(`window.bed = window.fixtureSources.find(source => source.buffer.id.includes('/full_orchestra/')); window.fixtureClock = 2`)
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
    await until("Math.abs(window.productionAudio.lastSample.position - 1.82) < .001", 'Map did not sample compensated playback time').catch(async error => {
      const observed = await state('({ transport: engine.transportSnapshot(), lastSample: window.productionAudio.lastSample?.position, scheduler: engine.diagnostics() })')
      throw new Error(`${error.message}: ${JSON.stringify(observed)}`)
    })
    const alignCaption = () => evaluate(`(() => {
      const caption = ${work}.getBoundingClientRect()
      const controls = ${footer}.querySelector('.playback').getBoundingClientRect()
      const row = ${footer}.querySelector('.atlas-transport-row').getBoundingClientRect()
      return caption.left === controls.left && caption.width === controls.width
        && row.top - caption.bottom === 3 && getComputedStyle(${work}).maskImage !== 'none'
    })()`)
    await until(`${workTrack}.getAnimations()[0]?.playState === 'running'`, 'The title did not scroll in landscape')
    assert.ok(await alignCaption(), 'The title and controls did not share the landscape width and spacing')
    assert.equal(await evaluate(`${work}.querySelector('.sr-only').textContent`),
      'Ludwig van Beethoven · Symphony No. 7 in A major, Op. 92 · II. Allegretto')
    if (process.env.ATLAS_RECORDING_CAPTION_CAPTURE) await captureIntro('work-caption-landscape')
    await evaluate("window.clearShortCaption = productionAudio.mountCaption('Trio')")
    const short = "document.querySelector('body > div[style*=\"-10000px\"] .atlas-recording-caption__track')"
    await until(`${short}?.children.length > 2`, 'Short title did not create enough repetitions')
    assert.ok(await evaluate(`(() => {
      const track = ${short}
      const [first, second] = track.children
      const step = second.getBoundingClientRect().left - first.getBoundingClientRect().left
      return track.getBoundingClientRect().width - step >= track.parentElement.clientWidth
    })()`), 'The short title leaves an unfilled track before its wrap point')
    await evaluate('clearShortCaption()')
    await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false })
    await until(`${workTrack}.getAnimations()[0]?.playState === 'running' && ${work}.getBoundingClientRect().width < 400`,
      'The musical title did not scroll after resizing to portrait')
    assert.ok(await alignCaption(), 'The title and controls did not share the portrait width and spacing')
    await evaluate(`window.workCaptionAnimation = ${workTrack}.getAnimations()[0]`)
    assert.ok(await evaluate(`(() => {
      const track = ${workTrack}
      const [first, second] = track.children
      const distance = second.getBoundingClientRect().left - first.getBoundingClientRect().left
      const duration = window.workCaptionAnimation.effect.getTiming().duration
      return track.getAttribute('aria-hidden') === 'true'
        && first.textContent === second.textContent
        && Math.abs(distance - duration * .022) < .1
        && ${footer}.getBoundingClientRect().height >= 72
    })()`), 'The recurring title or measured footer height did not match its layout')
    if (process.env.ATLAS_RECORDING_CAPTION_CAPTURE) await captureIntro('work-caption-scrolling')
    await goTo('/strings')
    await until("window.productionAudio.engine.diagnostics().stems[0] === 'strings'", 'Family focus did not reach the engine')
    await goTo('/strings/cello')
    await until("window.productionAudio.engine.diagnostics().stems[0] === 'cello'", 'Instrument focus did not reach the engine')
    const tutti = "document.querySelector('.atlas-tutti-switch')"
    const lockTransport = await state('engine.transportSnapshot()')
    await evaluate(`${tutti}.click()`)
    assert.equal(await state('engine.diagnostics().focusMode'), 'orchestra')
    await goTo('/woodwinds')
    await goTo('/woodwinds/flute')
    assert.equal(await state('engine.diagnostics().focusMode'), 'orchestra')
    assert.equal(await state('engine.transportSnapshot().epoch'), lockTransport.epoch)
    assert.equal(await state('engine.transportSnapshot().status'), lockTransport.status)
    assert.equal(await evaluate('Boolean(window.bed.stopped)'), false)
    await goTo('/strings/cello')
    await evaluate(`${tutti}.click()`)
    await until("window.productionAudio.engine.diagnostics().stems[0] === 'cello'", 'Unlock did not restore focus')
    assert.equal(await evaluate('Boolean(window.bed.stopped)'), false)

    const pin = "document.querySelector('.production-map-content [data-caption-pin]')"
    const settledPin = name => until(
      `document.querySelector('.production-map-content h1')?.textContent === '${name}' && ${pin} && !${pin}.closest('[inert]')`,
      name + ' pin is unavailable',
    )
    const mix = (stems, mode) => until(`(() => {
      const current = window.productionAudio.engine.diagnostics();
      return current.focusMode === '${mode}' && !current.preparing
        && JSON.stringify(current.stems) === '${JSON.stringify(stems)}'
        && ('${mode}' !== 'ensemble' || current.backgroundGain === 0);
    })()`, 'Listening mix did not settle at ' + stems.join(','))
    const weights = () => state('Object.fromEntries(read().audibleWeights)')
    const captureAudibleMode = async mode => {
      if (!process.env.ATLAS_AUDIBLE_CAPTURE) return
      await wait(1100)
      await captureIntro('audible-' + mode + '-cello')
    }
    const advanceMix = async () => {
      await evaluate('window.fixtureClock += 1')
      await wait(150)
    }
    await settledPin('Cello')
    await evaluate(`${pin}.click()`)
    await mix(['cello'], 'ensemble')
    const pinnedCount = await evaluate('window.productionAudio.selections')
    await goTo('/brass/horn')
    await settledPin('Horn')
    assert.equal(await evaluate('window.productionAudio.selections'), pinnedCount)
    await evaluate(`${pin}.click()`)
    await mix(['cello', 'horn'], 'ensemble')
    await goTo('/woodwinds/flute')
    await mix(['cello', 'horn'], 'ensemble')
    await advanceMix()
    const personal = await weights()
    assert.equal(personal.cello, 1)
    assert.equal(personal.horn, 1)
    assert.equal(personal.flute, 0)
    assert.equal(await evaluate('window.productionAudio.selections'), pinnedCount + 1)

    await evaluate(`${tutti}.click()`)
    await mix([], 'orchestra')
    assert.equal((await weights()).flute, 0, 'Tutti illuminated Flute before the audio handoff')
    await advanceMix()
    assert.equal((await weights()).flute, 1)
    const lockedCount = await evaluate('window.productionAudio.selections')
    await goTo('/strings/cello')
    await settledPin('Cello')
    await evaluate(`${pin}.click()`)
    assert.equal(await evaluate('window.productionAudio.selections'), lockedCount)
    assert.equal((await weights()).cello, 1, 'Membership edit changed the audible Tutti mix')
    await captureAudibleMode('tutti')
    await evaluate(`${tutti}.click()`)
    await mix(['horn'], 'ensemble')
    await advanceMix()
    assert.equal((await weights()).horn, 1)
    assert.equal((await weights()).cello, 0)
    await captureAudibleMode('personal')
    assert.equal(await state('engine.transportSnapshot().epoch'), lockTransport.epoch)
    assert.equal(await evaluate('Boolean(window.bed.stopped)'), false)

    await evaluate("document.querySelector('.production-map-content [aria-label^=Explore]').click()")
    await until("document.activeElement?.classList.contains('atlas-miniature-return')", 'Unpinned Cello Inspector did not settle')
    await mix(['horn'], 'ensemble')
    await evaluate("document.querySelector('.atlas-miniature-return').click()")
    const clear = "document.querySelector('[aria-label=\"Remove all pinned groups\"]')"
    await until(`!${clear}?.closest('[inert]') && !${clear}?.disabled`, 'Ensemble panel did not return')
    await evaluate(`${clear}.click()`)
    await mix(['cello'], 'instrument')
    await advanceMix()
    const navigation = await weights()
    assert.equal(navigation.cello, 1)
    assert.ok(navigation.flute > 0 && navigation.flute < 1)
    await captureAudibleMode('navigation')
    assert.equal(await evaluate('location.pathname'), '/strings/cello')
    assert.equal(await state('engine.transportSnapshot().epoch'), lockTransport.epoch)
    console.log('Verified personal ensemble pinning, locked membership edits, Inspector continuity, and Clear fallback.')

    const range = `${footer}.querySelector('input[type=range]')`
    const seek = value => evaluate(`(() => {
      const input = ${range};
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${value});
      input.dispatchEvent(new Event('input', { bubbles: true }));
    })()`)
    await evaluate(`${tutti}.click()`)
    await seek(20)
    await until('window.productionAudio.lastSample?.epoch === 1', 'Playing seek did not wake the map')
    await evaluate(`${toggle}.click()`)
    assert.ok(Object.values(await weights()).every(weight => weight === 0))
    assert.ok(await evaluate(`!${footer}.inert && ${invitation}.dataset.phase === 'complete'`))
    await seek(24)
    await until("window.productionAudio.lastSample?.epoch === 2 && window.productionAudio.lastSample?.position === 24 && window.productionAudio.lastSample?.status === 'paused'",
      'Paused seek did not update the map sample')
    await evaluate(`${toggle}.click()`)
    await until("window.fixtureSources.some(source => !source.stopped && source.buffer.id.includes('/full_orchestra/'))", 'Resume did not schedule the bed')
    assert.equal(await evaluate(`${tutti}.getAttribute('aria-checked')`), 'true')
    assert.equal(await state('engine.diagnostics().focusMode'), 'orchestra')
    await evaluate(`${tutti}.click()`)
    await evaluate("document.querySelector('.production-map-content [aria-label^=Explore]').click()")
    await until("document.activeElement?.classList.contains('atlas-miniature-return')", 'Explorer did not settle')
    const before = await evaluate('window.productionAudio.reads')
    await evaluate('window.fixtureClock += 1')
    await wait(180)
    assert.equal(await evaluate('window.productionAudio.reads'), before, 'Settled miniature sampled activity')
    await evaluate("document.querySelector('.atlas-miniature-return').click()")
    await until("window.productionAudio.reads > " + before, 'Returning to map did not wake its activity reader')
    assert.equal(await state('engine.transportSnapshot().status'), 'playing')
    assert.equal(await state('engine.transportSnapshot().epoch'), 2)
    assert.ok(Math.abs((await evaluate('window.productionAudio.lastSample.position')) - await state('read().position')) < .001)
    assert.ok(await evaluate(`${workTrack}.getAnimations()[0] === window.workCaptionAnimation`),
      'Listening actions or Inspector navigation restarted the musical title')
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
    await until(`${workTrack}.getAnimations().length === 0 && getComputedStyle(${workTrack}).textOverflow === 'ellipsis'`,
      'The compact title did not become static with reduced motion')

    await evaluate("dispatchEvent(new KeyboardEvent('keydown', { key: 'd' }))")
    for (const [width, height] of [[640, 480], [390, 844], [844, 390]]) {
      await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
      await until(`(() => {
        const canvas = window.savedCanvas.getBoundingClientRect();
        const path = document.querySelector('[data-playback-outline]').getAttribute('d');
        const playbackTop = Number(path?.split(' ')[1]?.split('H')[0] ?? NaN);
        return canvas.width === ${width} && canvas.height === ${height} &&
          Math.abs(playbackTop - ${footer}.getBoundingClientRect().top) < 1;
      })()`, 'Playback reservation did not align after resize')
    }
    assert.equal(await evaluate(`${footer} === window.savedFooter && ${toggle} === window.savedToggle`), true)
    assert.equal(await evaluate('window.fixtureContexts.length'), 2, 'Resize or Explore recreated the session')
    await goTo('/strings')
    await goTo('/strings/cello')
    await evaluate('history.back()')
    await until("location.pathname === '/strings' && window.productionAudio.engine.diagnostics().stems[0] === 'strings'",
      'Browser history did not restore family focus')
    await goTo('/')
    assert.equal(await state('engine.diagnostics().focusMode'), 'orchestra')

    await page.send('Emulation.setDeviceMetricsOverride', { width: 640, height: 480, deviceScaleFactor: 1, mobile: false })
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
    await evaluate("dispatchEvent(new KeyboardEvent('keydown', { key: 'm' }))")
    const monitor = "document.querySelector('.map-navigation-performance')"
    const clickMonitor = text => evaluate(`[...${monitor}.querySelectorAll('button')].find(button => button.textContent === ${JSON.stringify(text)}).click()`)
    await clickMonitor('Start recording')
    await evaluate('window.fixtureLiveAt = performance.now()')
    for (const path of ['/strings', '/strings/contrabass', '/brass', '/brass/trombone', '/brass', '/brass/horn']) {
      await goTo(path)
      await wait(1250)
      await until(`${monitor}.textContent.includes('Camera: settled') && !document.querySelector('.production-map-caption-departing')`,
        'Fixture playback navigation did not settle')
    }
    await clickMonitor('Stop recording')
    await evaluate(`(() => {
      const create = URL.createObjectURL
      URL.createObjectURL = function(file) {
        if (file.type === 'application/json') window.stageFourRecording = file.text().then(JSON.parse)
        return create.call(this, file)
      }
      HTMLAnchorElement.prototype.click = () => {}
    })()`)
    await clickMonitor('Export JSON')
    const capture = await evaluate('window.stageFourRecording')
    const start = await evaluate('({ time: performance.now(), reads: window.productionAudio.reads, commits: window.productionAudio.commits })')
    await wait(750)
    const settled = await evaluate(`({
      ms: performance.now() - ${start.time}, reads: window.productionAudio.reads - ${start.reads},
      commits: window.productionAudio.commits - ${start.commits},
    })`)
    assert.ok(settled.reads > 0, 'Settled playing map stopped sampling')
    const sampler = await evaluate(`import('/src/modules/orchestra-map/activity-visualization/activity-source.ts').then(({ createMapActivitySource }) => {
      const sample = createMapActivitySource(window.productionAudio.read)
      for (let i = 0; i < 500; i++) sample()
      const start = performance.now()
      for (let i = 0; i < 3000; i++) sample()
      return (performance.now() - start) / 3000
    })`)
    const commits = await evaluate('window.productionAudio.commits')
    console.log(JSON.stringify({ kind: 'fixture playback', samplerMsPerFrame: sampler, commits, settled,
      transitions: capture.transitions.filter(t => /contrabass|trombone|horn/.test(t.destination)).map(t => ({
        route: t.destination, result: t.result, callbacksP95: t.summary.p95Ms, renders: t.cadence.perSecond.sceneRenders,
        transforms: t.cadence.illustrationTransforms,
      })), scheduler: await state('engine.diagnostics()') }, null, 2))
    await evaluate('window.fixtureClock = 180; window.fixtureLiveAt = undefined')
    await until(`${toggle}.getAttribute('aria-label') === 'Play'`, 'Completion did not stop the transport')
    const reads = await evaluate('window.productionAudio.reads')
    await wait(450)
    assert.ok(await evaluate('window.productionAudio.reads') - reads < 15, 'Paused map continued sampling continuously')
    const applied = await evaluate('window.productionAudio.selections')
    await evaluate('window.productionAudio.unmount()')
    await goTo('/strings')
    assert.equal(await evaluate('window.productionAudio.selections'), applied, 'Unmount did not disconnect policy')
    assert.equal(await evaluate('window.fixtureContexts.every(context => context.closed)'), true)
    assert.equal(await evaluate('document.querySelectorAll("canvas").length'), 0)
    console.log('Production audio, activity, layout, policy, retry, exploration continuity and teardown passed.')
  } else if (stageThreeAudio) {
    // Serve this smoke test with VITE_MEDIA_URL empty. No recording bytes
    // are requested from external sources by either browser scenario.
    const button = name => `[...document.querySelectorAll('button')].find(button => button.textContent === ${JSON.stringify(name)})`
    await until(`Boolean(${button('Load excerpt')})`, 'Audio lab did not mount')
    assert.equal(await evaluate('document.querySelectorAll("canvas").length'), 0)
    const mediaPath = await evaluate(`import('/src/shared/utilities/media-url.ts').then(({ mediaUrl }) => mediaUrl('audio/example'))`)
    assert.equal(mediaPath, '/audio/example', 'Run audio smoke verification with local-only media')
    await evaluate(`${button('Load excerpt')}.click()`)
    const loadStatus = await until(`/^(ready|error)/.exec(document.querySelector('output').textContent)?.[1]`,
      'Native Web Audio load did not resolve')
    await until("document.querySelector('output').textContent.includes('activity revised')", 'Local revised profile did not load')
    await evaluate(`${button('Inspect activity and scheduler')}.click()`)
    assert.match(await evaluate("document.querySelector('pre').textContent"), /"profileStatus": "revised"/)
    await evaluate(`${button('Recreate session')}.click()`)
    await until("document.querySelector('output').textContent.includes('activity idle')", 'Audio lab session did not recreate')
    console.log(`Native Chrome AudioContext smoke passed with load status ${loadStatus}, revised profile and session recreation.`)

    // Exercise the real preview bridge and transport UI with an inert Web
    // Audio fixture. This checks integration without decoded recordings.
    await installAudioFixture()
    await page.send('Page.navigate', { url: 'http://127.0.0.1:4174/strings/cello?composition-preview' })
    await until("Boolean(document.querySelector('.playback__toggle[aria-label=Play]'))", 'Composition preview audio did not load')
    await evaluate("document.querySelector('.playback__toggle').click()")
    await until("window.fixtureSources.some(source => source.buffer.id.includes('/cello/'))", 'Preview did not schedule its selected stem')
    await until(`import('/src/modules/audio-engine/index.ts').then(({ listeningEngine }) =>
      listeningEngine.activity.read().profileStatus === 'revised')`, 'Preview did not acquire the revised activity profile')
    await evaluate('window.fixtureClock = 2')
    const audio = await evaluate(`import('/src/modules/audio-engine/index.ts').then(({ listeningEngine }) => {
      const frame = listeningEngine.activity.read()
      return { playing: frame.status, position: frame.position, profile: frame.profileStatus,
        stems: listeningEngine.diagnostics().stems }
    })`)
    assert.deepEqual(audio.stems, ['cello'])
    assert.equal(audio.playing, 'playing')
    assert.equal(audio.profile, 'revised')
    assert.ok(Math.abs(audio.position - 1.82) < 0.001)
    await evaluate("document.querySelector('.playback__toggle').click()")
    await until("window.fixtureSources.every(source => source.stopped)", 'Preview Pause left scheduled sources active')
    console.log('Composition preview confirmed shared controls, focus selection and latency-compensated activity with the Web Audio fixture.')
  } else if (stageTwoModule) {
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 768, deviceScaleFactor: 1, mobile: false })
    const panel = "document.querySelector('.production-map-ensemble .atlas-ensemble')"
    const pin = "document.querySelector('.production-map-content button[aria-pressed]')"
    const entry = `${panel}.querySelector('[aria-label="Explore Cello"]')`
    const selectCello = `import('/src/modules/orchestra-map/index.ts').then(({ mapSelection }) =>
      mapSelection.navigate({ level: 'instrument', familyId: 'strings', instrumentId: 'cello' }))`
    await until(`Boolean(${panel} && document.querySelector('.production-orchestra-map__canvas canvas'))`, 'Independent map did not mount')
    await evaluate(selectCello)
    await until(`${pin}?.getAttribute('aria-pressed') === 'false'`, 'Instrument pin did not initialize')
    assert.equal(await evaluate("Boolean(document.querySelector('.atlas-explore-screen, .atlas-transport, .production-map-content button[aria-label^=Explore]'))"), false)
    assert.equal(await evaluate("performance.getEntriesByType('resource').some(entry => entry.name.includes('/audio-engine/listening-engine.ts'))"),
      false, 'Standalone map imported the Audio Engine')
    await evaluate(`${pin}.click()`)
    await until(`Boolean(${entry}) && ${pin}.getAttribute('aria-pressed') === 'true'`, 'Pin did not update both views')
    await page.send('Page.reload')
    await until(`Boolean(${panel} && ${entry})`, 'Pin did not survive reload')
    await evaluate(selectCello)
    await until(`${pin}?.getAttribute('aria-pressed') === 'true'`, 'Restored pin action is out of sync')
    for (const [width, height] of [[1024, 768], [844, 390], [390, 844]]) {
      await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
      await until(`(() => {
        const panel = ${panel};
        const portrait = ${width} <= ${height};
        if (innerWidth !== ${width} || panel.parentElement.dataset.orientation !== (portrait ? 'portrait' : 'landscape')) return false
        const rect = panel.getBoundingClientRect();
        const caption = document.querySelector('.production-map-content').getBoundingClientRect();
        const canvas = document.querySelector('.production-orchestra-map__canvas').getBoundingClientRect();
        return canvas.width === ${width} && canvas.height === ${height} &&
          (portrait ? rect.bottom <= caption.top + 1 : rect.left >= caption.right - 1) &&
          rect.top >= 0 && rect.right <= ${width} + 1 &&
          Number(document.querySelector('.production-map-content').style.opacity) > .99
      })()`, 'Panel or caption escaped the protected layout')
    }
    const screenshot = await page.send('Page.captureScreenshot', { format: 'png' })
    if (process.env.ATLAS_MAP_SCREENSHOT) {
      const { writeFile } = await import('node:fs/promises')
      await writeFile(process.env.ATLAS_MAP_SCREENSHOT, Buffer.from(screenshot.result.data, 'base64'))
    }
    await evaluate(`${pin}.click()`)
    await until(`!${entry} && ${pin}.getAttribute('aria-pressed') === 'false'`, 'Removal did not update the pin action')

    // Mount a fresh consumer in an empty same-origin document so no Atlas
    // shell, preview, or Inspector is present during mount/dispose checks.
    await page.send('Page.navigate', { url: 'http://127.0.0.1:4174/tests/fixtures/production-map.html' })
    await until(`window.mapFixture?.samples > 0 && window.mapFixture.layouts.some(layout =>
      layout.viewport.width === 360 && layout.playback.top < 200) && document.querySelectorAll('canvas').length === 1`,
    'Map consumer did not sample injected activity or report embedded layout').catch(async error => {
      const fixture = await evaluate(`({ samples: window.mapFixture?.samples, layout: window.mapFixture?.layouts.at(-1),
        canvases: document.querySelectorAll('canvas').length, status: document.querySelector('[role=status]')?.textContent })`)
      throw Error(`${error.message}: ${JSON.stringify(fixture)}`)
    })
    await evaluate('window.mapFixture.root.unmount()')
    const samples = await evaluate('window.mapFixture.samples')
    await wait(150)
    assert.equal(await evaluate('document.querySelectorAll("canvas").length'), 0)
    assert.equal(await evaluate('window.mapFixture.samples'), samples)
    console.log('Standalone mounting, activity injection, disposal, ensemble sync, reload and responsive placement passed')
  } else if (stageTwoBaseline) {
    await page.send('Emulation.setDeviceMetricsOverride', { width: 640, height: 480, deviceScaleFactor: 1, mobile: false })
    const monitor = "document.querySelector('.map-navigation-performance')"
    await until(`${monitor}?.hidden`, 'Map diagnostics unavailable')
    await evaluate("for (const key of ['m', 'd']) dispatchEvent(new KeyboardEvent('keydown', { key }))")
    const clickMonitor = text => evaluate(`[...${monitor}.querySelectorAll('button')].find(button => button.textContent === ${JSON.stringify(text)}).click()`)
    await clickMonitor('Start recording')
    const frames = []
    const routes = [['/strings', 'Strings'], ['/strings/contrabass', 'Contrabass'],
      ['/brass', 'Brass'], ['/brass/trombone', 'Trombone'], ['/brass', 'Brass'], ['/brass/horn', 'Horn']]
    for (const [width, height] of [[640, 480], [390, 844], [844, 390]]) {
      await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: width === 640 ? 'no-preference' : 'reduce' }] })
      for (const [path, title] of width === 640 ? routes : [routes.at(-1)]) {
        await goTo(path)
        await wait(width === 640 ? 1250 : 350)
        await until(`innerWidth === ${width} && innerHeight === ${height}
          && document.querySelector('.production-map-content h1')?.textContent === ${JSON.stringify(title)}
          && Number(document.querySelector('.production-map-content').style.opacity) > .99
          && !document.querySelector('.production-map-caption-departing')
          && ${monitor}.textContent.includes('Camera: settled')`, 'Production frame did not settle')
        frames.push(await evaluate(`(() => {
          const svg = document.querySelector('.production-orchestra-map__guides')
          const rect = element => {
            const { x, y, width, height } = element.getBoundingClientRect()
            return [x, y, width, height]
          }
          return { path: location.pathname, viewport: [innerWidth, innerHeight],
            guides: [...svg.querySelectorAll('rect')].map(rect),
            caption: rect(document.querySelector('.production-map-content')),
            ensemble: document.querySelector('.production-map-ensemble .atlas-ensemble') ?
              rect(document.querySelector('.production-map-ensemble .atlas-ensemble')) : null }
        })()`))
      }
    }
    await clickMonitor('Stop recording')
    await evaluate(`(() => {
      const create = URL.createObjectURL
      URL.createObjectURL = function(file) {
        if (file.type === 'application/json') window.stageTwoRecording = file.text().then(JSON.parse)
        return create.call(this, file)
      }
      HTMLAnchorElement.prototype.click = () => {}
    })()`)
    await clickMonitor('Export JSON')
    const recording = await evaluate('window.stageTwoRecording')
    console.log(JSON.stringify({ frames, transitions: recording.transitions }, null, 2))
  } else if (navigationPerformance) {
    await page.send('Emulation.setDeviceMetricsOverride', { width: 640, height: 480, deviceScaleFactor: 1, mobile: false })
    const panel = "document.querySelector('.map-navigation-performance')"
    await until(`${panel}?.hidden`, 'Performance monitor did not mount')
    await evaluate("dispatchEvent(new KeyboardEvent('keydown', { key: 'm' }))")
    const click = text => evaluate(`[...${panel}.querySelectorAll('button')].find(button => button.textContent === ${JSON.stringify(text)}).click()`)
    await click('Start recording')
    await goTo('/strings')
    const artwork = "document.querySelector('.production-orchestra-artwork')"
    const image = "document.querySelector('.production-orchestra-artwork__figure img')"
    await until(`${image}?.naturalWidth`, 'Strings illustration did not decode')
    const mode = value => evaluate(`(() => {
      const field = ${panel}.querySelector('select');
      field.value = ${JSON.stringify(value)};
      field.dispatchEvent(new Event('change'));
    })()`)
    await mode('hidden')
    assert.deepEqual(await evaluate(`[getComputedStyle(${artwork}).visibility, ${image}.getBoundingClientRect().width > 0]`), ['hidden', true])
    await mode('no-box')
    assert.deepEqual(await evaluate(`[getComputedStyle(${artwork}).display, ${image}.getBoundingClientRect().width]`), ['none', 0])
    await mode('visible')
    const chooseArtworkMode = value => evaluate(`(() => {
      const field = [...${panel}.querySelectorAll('select')].find(select => [...select.options].some(option => option.value === 'r2-tinted'));
      field.value = ${JSON.stringify(value)};
      field.dispatchEvent(new Event('change'));
    })()`)
    const box = () => evaluate(`Array.from(['x', 'y', 'width', 'height'], key => ${image}.getBoundingClientRect()[key])`)
    await until(`${panel}.textContent.includes('Camera: settled') && ${image}.style.getPropertyValue('--artwork-camera')`,
      'Baseline artwork projection did not settle')
    await chooseArtworkMode('baseline')
    const baselineBox = await box()
    await chooseArtworkMode('separated')
    await until(`${image}.parentElement.style.getPropertyValue('--artwork-camera')`, 'Separated wrapper did not receive the camera transform')
    const separatedBox = await box()
    assert.ok(separatedBox.every((value, index) => Math.abs(value - baselineBox[index]) < .05),
      JSON.stringify({ baselineBox, separatedBox }))
    await chooseArtworkMode('viewport-clip')
    assert.equal(await evaluate(`getComputedStyle(${artwork}).overflow`), 'clip')
    await chooseArtworkMode('viewport-contain')
    assert.equal(await evaluate(`getComputedStyle(${artwork}).contain`), 'paint')
    await click('Restore defaults')
    assert.equal(await evaluate(`${artwork}.dataset.auditArtworkMode`), 'r2-tinted')
    const toggle = text => evaluate(`[...${panel}.querySelectorAll('label')]
      .find(label => label.textContent.trim() === ${JSON.stringify(text)}).querySelector('input').click()`)
    await toggle('Illustration masks')
    assert.equal(await evaluate(`getComputedStyle(${image}).maskImage`), 'none')
    await toggle('Caption and action visibility')
    assert.equal(await evaluate("getComputedStyle(document.querySelector('.production-map-content')).visibility"), 'hidden')
    await toggle('Idle node animation')
    await evaluate("dispatchEvent(new KeyboardEvent('keydown', { key: 'm' }))")
    await wait(350)
    await evaluate("dispatchEvent(new KeyboardEvent('keydown', { key: 'm' }))")
    await click('Restore defaults')
    assert.notEqual(await evaluate(`getComputedStyle(${image}).maskImage`), 'none')
    assert.equal(await evaluate("document.querySelector('[data-audit-no-captions]') === null"), true)
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
    await goTo('/strings/cello')
    await wait(120)
    await goTo('/strings/violin')
    await goTo('/strings')
    await wait(1400)
    await until(`${panel}.textContent.includes('Camera: settled') &&
      !document.querySelector('.production-map-caption-departing') &&
      document.querySelectorAll('.production-orchestra-artwork__figure').length === 1`, 'Rapid navigation did not settle')
    await click('Stop recording')
    await evaluate(`(() => {
      const create = URL.createObjectURL;
      const click = HTMLAnchorElement.prototype.click;
      URL.createObjectURL = function(file) {
        if (file.type === 'application/json') window.navigationAuditExport = file.text().then(JSON.parse);
        return create.call(this, file);
      };
      HTMLAnchorElement.prototype.click = function() {
        if (!this.download.startsWith('atlas-navigation-')) return click.call(this);
      };
    })()`)
    await click('Export JSON')
    const result = await evaluate('window.navigationAuditExport')
    assert.equal(result.schemaVersion, 3)
    assert.ok(result.isolationChanges.some(change => change.settings.artworkMode === 'separated'))
    assert.ok(result.frames.some(frame => frame.intervalMs > 0 && frame.animationFrameTimeMs > 0))
    assert.ok(result.frames.some(frame => frame.intervalMs > 0 && frame.mapRenderCallbacks === 0))
    assert.ok(result.frames.some(frame => frame.gsapTickerUpdates > 0))
    for (const kind of ['cameraPoseChanges', 'sceneRenders', 'webglSubmissions', 'illustrationTransforms']) {
      assert.ok(result.cadenceEvents.some(event => event.kind === kind), `Missing ${kind} telemetry`)
    }
    assert.ok(result.geometrySamples.some(sample => sample.images.some(image => image.estimatedFullDevicePixels > 0)))
    assert.ok(result.assetEvents.some(event => event.kind === 'mounted' && event.group === '/strings'))
    assert.ok(result.transitions.some(transition => transition.destination === '/strings' && transition.firstVisitInSession))
    assert.ok(result.transitions.some(transition => transition.destination === '/strings' && !transition.firstVisitInSession && transition.result === 'settled'), JSON.stringify(result.transitions))
    assert.ok(result.transitions.every(transition => transition.endMs >= transition.startMs && transition.summary))
    const animated = result.transitions.filter(transition => transition.result === 'settled' &&
      transition.cadence.durationMs > 500 && transition.cadence.gsapTickerUpdates >= 5)
    assert.ok(animated.length, 'Expected a completed animated transition')
    for (const { cadence } of animated) {
      assert.ok(cadence.sceneRenders >= cadence.gsapTickerUpdates * .8, JSON.stringify(cadence))
      assert.ok(cadence.sceneRenders <= cadence.gsapTickerUpdates + 3, JSON.stringify(cadence))
      assert.equal(cadence.sceneRenders, cadence.webglSubmissions)
    }
    assert.ok(result.isolationChanges.some(event => event.settings.illustrations === 'no-box'))
    assert.ok(result.isolationChanges.some(event => !event.settings.masks))
    console.log('Passed performance isolation, restoration, transition recording, asset events, and JSON export.')
  } else if (illustrationLoading) {
    const requestCounts = new Map()
    let releaseStrings
    const stringsGate = new Promise(resolve => { releaseStrings = resolve })
    let releaseWoodwinds
    const woodwindsGate = new Promise(resolve => { releaseWoodwinds = resolve })
    const handleArtwork = async event => {
      const { method, params } = JSON.parse(event.data)
      if (method !== 'Fetch.requestPaused') return
      const name = new URL(params.request.url).pathname.split('/').at(-1)
      requestCounts.set(name, (requestCounts.get(name) ?? 0) + 1)
      const source = name.replace(/-sm\.webp$/, '.webp')
      const body = await readFile(new URL(`../public/images/instruments/${name}`, import.meta.url))
        .catch(() => readFile(new URL(`../public/images/instruments/${source}`, import.meta.url)).catch(() => undefined))
      if (name.startsWith('strings')) await stringsGate
      if (name === 'woodwinds.webp') await woodwindsGate
      await page.send('Fetch.fulfillRequest', {
        requestId: params.requestId, responseCode: body ? 200 : 404,
        responseHeaders: [{ name: 'Content-Type', value: 'image/webp' }],
        body: body?.toString('base64'),
      })
    }
    page.socket.addEventListener('message', handleArtwork)
    try {
      await page.send('Fetch.enable', { patterns: [{ urlPattern: '*images/generated/neutral/*.webp*' }] })
      await page.send('Network.setCacheDisabled', { cacheDisabled: true })
      await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: false })
      void page.send('Page.navigate', { url: 'http://127.0.0.1:4174/' })
      await until("Boolean(document.querySelector('.production-orchestra-map__canvas canvas'))", 'Production map unavailable')
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
      await until("!matchMedia('(prefers-reduced-motion: reduce)').matches", 'Motion preference did not update')
      await evaluate(`(() => {
        const start = performance.now();
        let firstCamera;
        let mountFade = false;
        let mountOpacity;
        const artwork = document.querySelector('.production-orchestra-artwork');
        const observer = new MutationObserver(records => {
          for (const record of records) for (const item of record.addedNodes) {
            if (!(item instanceof HTMLImageElement) || !/strings(?:-sm)?\\.webp/.test(item.src)) continue;
            mountFade ||= Number(item.style.getPropertyValue('--artwork-visibility') || 1) < .1 ||
              item.getAnimations().some(animation => Number(animation.effect.getKeyframes()[0]?.opacity) === 0);
            if (mountFade) mountOpacity ??= Number(getComputedStyle(item).opacity);
          }
        });
        observer.observe(artwork, { childList: true, subtree: true });
        history.pushState(null, '', '/strings');
        window.dispatchEvent(new PopStateEvent('popstate'));
        function sample(now) {
          const title = document.querySelector('.production-orchestra-map__title');
          if (Number(title.style.opacity || 1) < .98) firstCamera ??= now - start;
          const img = [...document.querySelectorAll('.production-orchestra-artwork__figure img')]
            .find(img => /strings(?:-sm)?\\.webp/.test(img.src) && img.complete && img.naturalWidth);
          const layer = img?.closest('.production-orchestra-artwork__figure');
          const opacity = layer && !layer.hidden ? Number(layer.style.opacity || 1) * Number(getComputedStyle(img).opacity) : 0;
          if (layer && !layer.hidden && img.complete) window.coldIllustration = {
            firstCamera, firstArtwork: now - start, opacity, mountOpacity,
            fade: mountFade || img.getAnimations().some(animation => Number(animation.effect.getKeyframes()[0]?.opacity) === 0)
          };
          else if (now - start > 20000) window.coldIllustration = { firstCamera, failed: true };
          else requestAnimationFrame(sample);
          if (window.coldIllustration) observer.disconnect();
        }
        requestAnimationFrame(sample);
      })()`)
      await until(`document.querySelector('.production-orchestra-map__title').hidden && location.pathname === '/strings'`,
        'Camera did not finish while artwork was held')
      releaseStrings()
      const cold = await until('window.coldIllustration', 'Cold artwork never showed')
      console.log('Cold slow artwork sample', JSON.stringify(cold))
      assert.ok(!cold.failed && cold.firstCamera <= cold.firstArtwork, 'Map navigation did not advance while the image was still loading')
      if (process.argv.includes('--measure-baseline')) assert.equal(cold.fade, false)
      else assert.equal(cold.fade, true, 'The late image was mounted without its readiness fade')
      await until(`[...document.querySelectorAll('.production-orchestra-artwork__figure')].some(layer =>
        !layer.hidden && (layer.querySelector('img')?.style.getPropertyValue('--artwork-visibility') || layer.style.opacity) === '1' && layer.querySelector('img[src*="strings"]')?.complete)`,
      'Strings artwork did not settle')
      const requestsBeforeReturn = [...requestCounts].filter(([name]) => name.startsWith('strings')).reduce((n, [, count]) => n + count, 0)
      await evaluate(`(() => {
        const artwork = document.querySelector('.production-orchestra-artwork');
        const record = () => {
          const figures = [...artwork.children];
          window.illustrationLayerPeak = Math.max(window.illustrationLayerPeak ?? 0, figures.length);
          window.illustrationVariantPeak = Math.max(window.illustrationVariantPeak ?? 0,
            ...figures.map(figure => figure.querySelectorAll('img').length));
        };
        record();
        new MutationObserver(record).observe(artwork, { childList: true, subtree: true });
      })()`)
      await goTo('/strings/violin')
      await goTo('/woodwinds')
      await goTo('/strings')
      await until(`[...document.querySelectorAll('.production-orchestra-artwork__figure')].filter(layer => !layer.hidden)
        .every(layer => layer.querySelector('img[src*="strings"]')) &&
        [...document.querySelectorAll('.production-orchestra-artwork__figure')].some(layer =>
        !layer.hidden && (layer.querySelector('img')?.style.getPropertyValue('--artwork-visibility') || layer.style.opacity) === '1' && layer.querySelector('img[src*="strings"]')?.complete)`,
      'A stale illustration appeared after switching groups')
      assert.equal([...requestCounts].filter(([name]) => name.startsWith('strings')).reduce((n, [, count]) => n + count, 0),
        requestsBeforeReturn, 'Returning to Strings repeated its image request')
      if (!process.argv.includes('--measure-baseline')) {
        await page.send('Emulation.setDeviceMetricsOverride', { width: 1000, height: 640, deviceScaleFactor: 3, mobile: false })
        await until('innerWidth === 1000 && devicePixelRatio === 3', 'High-DPI landscape viewport unavailable')
        await goTo('/woodwinds')
        const artworkBounds = variant => `(() => {
          const layer = [...document.querySelectorAll('.production-orchestra-artwork__figure')]
            .find(layer => !layer.hidden && (layer.querySelector('img')?.style.getPropertyValue('--artwork-visibility') || layer.style.opacity) === '1' && layer.querySelector('img[src$="/${variant}.webp"]'));
          const image = layer?.querySelector('img[src$="/${variant}.webp"]');
          if (!image?.complete || !image.naturalWidth) return null;
          const { x, y, width, height } = image.getBoundingClientRect();
          return [x, y, width, height];
        })()`
        const preview = await until(artworkBounds('woodwinds-sm'), 'Decoded small version was not used during a slow original request')
        releaseWoodwinds()
        const upgraded = await until(artworkBounds('woodwinds'), 'Original did not replace the small version')
        assert.ok(upgraded.every((value, i) => Math.abs(value - preview[i]) < .2), 'A variant upgrade moved or resized the illustration')
        await until("!document.querySelector('.production-orchestra-artwork__figure img[src$=\"/woodwinds-sm.webp\"]')",
          'The old presentation image remained mounted after the upgrade')
        await evaluate("window.dispatchEvent(new KeyboardEvent('keydown', { key: 'i' }))")
        await until("document.querySelector('.map-illustration-debug:not([hidden])')?.textContent.includes('render-ready')",
          'The diagnostic panel did not show the ready asset')
        assert.ok(await evaluate('window.illustrationLayerPeak <= 2'), 'Interrupted navigation kept extra artwork groups mounted')
        assert.equal(await evaluate('window.illustrationVariantPeak'), 1, 'Two artwork variants were mounted in a single group')
      } else releaseWoodwinds()
    } finally {
      releaseStrings()
      releaseWoodwinds()
      page.socket.removeEventListener('message', handleArtwork)
      await page.send('Fetch.disable')
    }
    console.log('Passed slow artwork entry, immediate navigation, rapid retargeting, and decoded reuse.')
  } else if (hitRegions) {
    const overlay = "document.querySelector('.map-hit-debug')"
    const pointer = (type, point, extra = {}) => page.send('Input.dispatchMouseEvent', { type, ...point, ...extra })
    const click = async point => {
      await pointer('mousePressed', point, { button: 'left', clickCount: 1 })
      await pointer('mouseReleased', point, { button: 'left', clickCount: 1 })
    }
    const press = key => evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', { key: '${key}' }))`)
    const action = text => until(`${overlay}.querySelector('.map-hit-debug__action').textContent === '${text}'`,
      `Expected hit feedback "${text}"`)
    const titlePoint = id => until(`(() => {
      const label = ${overlay}.querySelector('[data-region="${id}"] text');
      return label && { x: Number(label.getAttribute('x')), y: Number(label.getAttribute('y')) };
    })()`, `Region ${id} unavailable`)
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1000, height: 640, deviceScaleFactor: 1, mobile: false })
    await until(`Boolean(${overlay}) && innerWidth === 1000`, 'Hit overlay unavailable')
    assert.ok(await evaluate(`${overlay}.hidden`))
    await press('h')
    await until(`${overlay}.querySelectorAll('[data-region]').length === 5`, 'Orchestra should expose five families')
    const mismatch = await evaluate(`(async () => {
      const { orchestraSceneConfig } = await import('/src/modules/orchestra-map/config.ts');
      const { createOrchestraPositions } = await import('/src/modules/orchestra-map/rendering/seating.ts');
      const { createGroupHitRegions, resolveGroupHit } = await import('/src/modules/orchestra-map/navigation/group-hit-regions.ts');
      const navigation = { level: 'orchestra' };
      const regions = createGroupHitRegions(orchestraSceneConfig, createOrchestraPositions(orchestraSceneConfig)).get('orchestra');
      const paths = [...${overlay}.querySelectorAll('[data-region]')].map(el => [el.dataset.region, el.querySelector('path')]);
      for (let x = -7.093; x < 7; x += .193) {
        for (let y = .037; y < 7; y += .179) {
          const point = new DOMPoint(x, y);
          const matches = paths.filter(([, path]) => path.isPointInFill(point));
          const expected = resolveGroupHit(regions, navigation, point).winner?.id;
          if (matches.length <= 1 && matches[0]?.[0] === expected) continue;
          // SVG arc flattening can move a boundary by a small fraction of a screen pixel.
          const nearby = new Set([expected, ...[[-.001, 0], [.001, 0], [0, -.001], [0, .001]].map(([dx, dy]) =>
            resolveGroupHit(regions, navigation, { x: x + dx, y: y + dy }).winner?.id)]);
          if (nearby.size === 1 || matches.some(([id]) => !nearby.has(id)) || (!matches.length && !nearby.has(undefined))) {
            return { x, y, expected, actual: matches.map(([id]) => id) };
          }
        }
      }
      return null;
    })()`)
    assert.equal(mismatch, null, `The SVG must show the actual resolved geometry: ${JSON.stringify(mismatch)}`)
    await press('d')
    await press('u')
    await press('h')
    assert.ok(await evaluate(`${overlay}.hidden &&
      !document.querySelector('.production-orchestra-map__guides').hasAttribute('data-hidden') &&
      !document.querySelector('.map-debug-ui').hasAttribute('data-hidden')`))
    await press('h')
    await press('d')
    await press('u')
    await goTo('/strings')
    await titlePoint('violin')
    const violin = await evaluate(`(async () => {
      const { orchestraSceneConfig } = await import('/src/modules/orchestra-map/config.ts');
      const { createOrchestraPositions } = await import('/src/modules/orchestra-map/rendering/seating.ts');
      const nodes = createOrchestraPositions(orchestraSceneConfig).filter(node => node.visible !== false && node.instrument === 'violin');
      const pairs = nodes.flatMap((a, i) => nodes.slice(i + 1).map(b => ({ a, b,
        distance: Math.hypot(a.position[0] - b.position[0], a.position[1] - b.position[1]) })));
      const { a, b } = pairs.sort((a, b) => a.distance - b.distance)[0];
      const point = new DOMPoint((a.position[0] + b.position[0]) / 2, (a.position[1] + b.position[1]) / 2);
      const { x, y } = point.matrixTransform(${overlay}.querySelector('[data-region="violin"] path').getScreenCTM());
      return { x, y };
    })()`)
    await pointer('mouseMoved', violin)
    await action('Navigate to Violin')
    assert.equal(await evaluate(`${overlay}.querySelectorAll('[data-winner]').length`), 1)
    assert.equal(await evaluate(`${overlay}.querySelector('[data-winner]').dataset.region`), 'violin')
    await pointer('mousePressed', violin, { button: 'left', clickCount: 1 })
    await pointer('mouseMoved', { x: violin.x + 30, y: violin.y }, { buttons: 1 })
    await pointer('mouseMoved', violin, { buttons: 1 })
    await pointer('mouseReleased', violin, { button: 'left', clickCount: 1 })
    assert.equal(await evaluate('location.pathname'), '/strings', 'A drag must not navigate even when it returns to its origin')
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
    await until("!matchMedia('(prefers-reduced-motion: reduce)').matches", 'Motion preference did not update')
    const changeTimeline = operation => evaluate(`(async () => {
      const url = performance.getEntriesByType('resource').find(entry => new URL(entry.name).pathname.endsWith('/gsap.js'))?.name;
      const { gsap } = await import(url);
      ${operation}
    })()`)
    await changeTimeline('gsap.globalTimeline.pause()')
    const violinPath = `${overlay}.querySelector('[data-region="violin"] path').getAttribute('transform')`
    let midTravel
    try {
      await click(violin)
      await until("location.pathname === '/strings/violin'", 'Violin gap click did not enter the instrument view')
      // The production scene submits navigation frames on the GSAP tick.
      // The test owns that tick while the global timeline is paused.
      await changeTimeline('gsap.globalTimeline.time(gsap.globalTimeline.time() + .001)')
      await until(`${overlay}.querySelector('[data-region="violin"][data-protected]')`,
        'Violin hit region did not become protected on the first travel frame')
      const start = await evaluate(violinPath)
      await changeTimeline('gsap.globalTimeline.time(gsap.globalTimeline.time() + .43)')
      midTravel = await until(`${violinPath} !== ${JSON.stringify(start)} && ${violinPath}`,
        'Hit region did not move with the camera during travel')
    } finally {
      await changeTimeline('gsap.globalTimeline.resume()')
    }
    await until(`document.querySelector('.production-map-content').style.opacity === '1' &&
      ${violinPath} !== ${JSON.stringify(midTravel)}`,
      'Hit region did not reach its settled position')
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
    await until("matchMedia('(prefers-reduced-motion: reduce)').matches", 'Reduced motion preference did not update')
    const protectedPoint = await titlePoint('violin')
    await pointer('mouseMoved', protectedPoint)
    await action('No action')
    await click(protectedPoint)
    assert.equal(await evaluate('location.pathname'), '/strings/violin')

    await press('c')
    await until("!document.querySelector('.map-camera-calibration').hidden", 'Calibration unavailable')
    const path = violinPath
    const beforeZoom = await evaluate(path)
    await pointer('mouseWheel', protectedPoint, { deltaX: 0, deltaY: 100 })
    await until(`${path} !== ${JSON.stringify(beforeZoom)}`, 'Hit boundaries did not follow calibration zoom')
    const beforePan = await evaluate(path)
    const panStart = { x: 8, y: 450 }
    await pointer('mousePressed', panStart, { button: 'left', clickCount: 1 })
    await pointer('mouseMoved', { x: 28, y: 450 }, { buttons: 1 })
    await pointer('mouseMoved', { x: 60, y: 460 }, { buttons: 1 })
    await pointer('mouseReleased', { x: 60, y: 460 }, { button: 'left', clickCount: 1 })
    await until(`${path} !== ${JSON.stringify(beforePan)}`, 'Hit boundaries did not follow calibration pan')
    assert.equal(await evaluate('location.pathname'), '/strings/violin')
    await press('c')
    await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false })
    await until(`${overlay}.querySelector('svg').getAttribute('viewBox') === '0 0 390 844'`, 'Hit overlay did not resize')
    const empty = { x: 8, y: 450 }
    await pointer('mouseMoved', empty)
    await action('Back to Strings')
    await click(empty)
    await until("location.pathname === '/strings'", 'An empty canvas click did not go back to Strings')
    await pointer('mouseMoved', empty)
    await action('Back to Orchestra')
    const touch = (type, touchPoints) => page.send('Input.dispatchTouchEvent', { type, touchPoints })
    await touch('touchStart', [{ ...empty, id: 1 }])
    await touch('touchStart', [{ ...empty, id: 1 }, { x: 70, y: 450, id: 2 }])
    await touch('touchMove', [{ ...empty, id: 1 }, { x: 100, y: 450, id: 2 }])
    await touch('touchEnd', [])
    assert.equal(await evaluate('location.pathname'), '/strings', 'A two-finger gesture must not navigate')
    await touch('touchStart', [{ ...empty, id: 1 }])
    await touch('touchEnd', [])
    await until("location.pathname === '/'", 'An empty canvas tap did not go back to Orchestra')
    console.log('Passed group navigation and H overlay feedback, display, gestures, calibration, and responsive alignment.')
  } else if (captionEntry) {
    await until("Boolean(document.querySelector('.production-orchestra-map__canvas canvas'))", 'Production map unavailable')
    for (const [width, height] of [[1000, 640], [390, 844]]) {
      await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
      await goTo('/woodwinds')
      await until(`innerWidth === ${width} && document.querySelector('.production-map-content h1')?.textContent === 'Woodwinds'`,
        'Woodwinds caption unavailable')
      await evaluate('document.fonts.ready.then(() => true)')
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
      await until("!matchMedia('(prefers-reduced-motion: reduce)').matches", 'Motion preference did not update')
      for (const [path, title] of [['/woodwinds/oboe', 'Oboe'], ['/woodwinds', 'Woodwinds']]) {
        const samples = await evaluate(`(async () => {
          const url = performance.getEntriesByType('resource').find(entry => new URL(entry.name).pathname.endsWith('/gsap.js'))?.name;
          const { gsap } = await import(url);
          const timeline = gsap.globalTimeline;
          const host = document.querySelector('.production-map-content');
          const samples = [];
          timeline.pause();
          try {
            history.pushState(null, '', '${path}');
            window.dispatchEvent(new PopStateEvent('popstate'));
            for (let step = 0; step < 24; step++) {
              timeline.time(timeline.time() + .04);
              await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
              const { x, y } = host.getBoundingClientRect();
              const departing = document.querySelector('.production-map-caption-departing');
              samples.push({ title: host.querySelector('h1')?.textContent, x, y, opacity: Number(host.style.opacity),
                outgoing: Number(departing?.style.opacity ?? 0) });
            }
          } finally {
            timeline.resume();
          }
          return samples;
        })()`)
        const final = samples.at(-1)
        const visible = samples.filter(sample => sample.opacity > .01)
        assert.equal(final.title, title)
        assert.equal(final.opacity, 1)
        assert.ok(visible.every(sample => sample.title === title && Math.hypot(sample.x - final.x, sample.y - final.y) < 1),
          `${title} appeared away from its destination at ${width}×${height}`)
        assert.ok(samples.every((sample, index) => !index || sample.opacity >= samples[index - 1].opacity),
          `${title} blinked during its fade-in at ${width}×${height}`)
        assert.ok(samples.every(sample => Math.abs(sample.opacity + sample.outgoing - 1) < .001),
          `${title} did not fade in with the zoom at ${width}×${height}`)
      }
    }
    console.log('Passed Oboe and Woodwinds caption entry in landscape and portrait.')
  } else if (artworkMotion) {
    const artworkRequests = new Map()
    await page.send('Network.enable')
    page.socket.addEventListener('message', event => {
      const { method, params } = JSON.parse(event.data)
      if (method === 'Network.requestWillBeSent' && params.request.url.includes('/images/instruments/')) {
        artworkRequests.set(params.requestId, new URL(params.request.url).pathname)
      }
      if (method === 'Network.responseReceived' && artworkRequests.has(params.requestId)) {
        artworkRequests.set(params.requestId, artworkRequests.get(params.requestId) + ' HTTP ' + params.response.status)
      }
      if (method === 'Network.loadingFailed' && artworkRequests.has(params.requestId)) {
        artworkRequests.set(params.requestId, artworkRequests.get(params.requestId) + ' ' + params.errorText)
      }
    })
    await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 360, deviceScaleFactor: 1, mobile: false })
    await until("Boolean(document.querySelector('.production-orchestra-map__canvas canvas'))", 'Production map unavailable')
    await evaluate(`(async () => {
      const moduleUrl = performance.getEntriesByType('resource').find(entry => new URL(entry.name).pathname.endsWith('/three.js'))?.name;
      const { BufferGeometry } = await import(moduleUrl);
      const getAttribute = BufferGeometry.prototype.getAttribute;
      const orbLights = new Set();
      BufferGeometry.prototype.getAttribute = function (name) {
        const attribute = getAttribute.call(this, name);
        if (name === 'orbLight' && attribute) orbLights.add(attribute);
        return attribute;
      };
      window.orbOpacity = () => [...orbLights].flatMap(attribute =>
        Array.from({ length: attribute.count }, (_, i) => attribute.getW(i)));
    })()`)
    const title = "document.querySelector('.production-orchestra-map__title')"
    const titleAnimation = `getComputedStyle(${title}.querySelector('.map-identity-ink')).animationName`
    assert.ok(await evaluate(`${title}.getBoundingClientRect().left < innerWidth / 5 &&
      parseFloat(getComputedStyle(${title}).fontSize) >= 32`))
    await page.send('Emulation.setDeviceMetricsOverride', { width: 375, height: 667, deviceScaleFactor: 1, mobile: false })
    await until(`innerWidth === 375 && Math.abs(${title}.getBoundingClientRect().left +
      ${title}.getBoundingClientRect().width / 2 - innerWidth / 2) < 1`, 'The portrait title was not centered')
    await until(`(async () => {
      const { frameMap } = await import('/src/modules/orchestra-map/composition/framing.ts');
      const { createOrchestraPositions } = await import('/src/modules/orchestra-map/rendering/seating.ts');
      const { orchestraSceneConfig } = await import('/src/modules/orchestra-map/config.ts');
      const { groupBounds, nodesForTarget } = await import('/src/modules/orchestra-map/composition/composition.ts');
      const nodes = createOrchestraPositions({ ...orchestraSceneConfig, showConductor: false });
      const { camera } = orchestraSceneConfig;
      const navigation = { level: 'orchestra' };
      const selected = nodesForTarget(nodes, navigation);
      const frame = frameMap(innerWidth, innerHeight, camera.fov, camera.desktopOccupancy, nodes, groupBounds(selected),
        navigation, undefined, groupBounds(selected, 1.35));
      const rect = ${title}.getBoundingClientRect();
      const ensembleBottom = frame.ensemble.y + frame.ensemble.height;
      return rect.top >= ensembleBottom - 1 && rect.bottom <= frame.bounds.y + 1 &&
        Math.abs(rect.top - ensembleBottom - (frame.bounds.y - rect.bottom)) < 1;
    })()`, 'The portrait title did not split the gap above the constellation evenly')
    await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 360, deviceScaleFactor: 1, mobile: false })
    await until('innerWidth === 390 && innerHeight === 360', 'Landscape viewport unavailable')
    assert.equal(await evaluate(titleAnimation), 'none')
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
    await until(`${titleAnimation} === 'identity-city-lights'`, 'The legacy title animation did not start')
    await evaluate(`(async () => {
      const moduleUrl = performance.getEntriesByType('resource').find(entry => new URL(entry.name).pathname.endsWith('/gsap.js'))?.name;
      const { gsap } = await import(moduleUrl);
      const timeline = gsap.globalTimeline;
      timeline.pause();
      history.pushState(null, '', '/strings');
      window.dispatchEvent(new PopStateEvent('popstate'));
      timeline.time(timeline.time() + .43);
    })()`)
    await until(`! ${title}.hidden && Number(${title}.style.opacity) > .1 && Number(${title}.style.opacity) < .9`,
      'The title did not fade during the zoom')
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
    await until(`${title}.hidden && ${titleAnimation} === 'none'`, 'Reduced motion did not settle the title out of view')
    await evaluate(`(async () => {
      const moduleUrl = performance.getEntriesByType('resource').find(entry => new URL(entry.name).pathname.endsWith('/gsap.js'))?.name;
      const { gsap } = await import(moduleUrl);
      gsap.globalTimeline.resume();
    })()`)
    const artworkSelector = '.production-orchestra-artwork__figure:not([hidden])'
    await goTo('/strings')
    try {
      await until(`Boolean(document.querySelector('${artworkSelector} img[src*="/strings"]'))`, 'Strings illustration unavailable')
    } catch (error) {
      await evaluate("window.dispatchEvent(new KeyboardEvent('keydown', { key: 'i' }))")
      error.message += ': ' + JSON.stringify([...artworkRequests.values()]) + ' ' + JSON.stringify(await evaluate(`({
        path: location.pathname, diagnostic: document.querySelector('.map-illustration-debug')?.textContent,
        layers: [...document.querySelectorAll('.production-orchestra-artwork__figure')].map(layer => ({
          hidden: layer.hidden, opacity: layer.style.opacity, image: layer.querySelector('img')?.src.split('/').at(-1),
        })),
      })`))
      throw error
    }
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
    await until("!matchMedia('(prefers-reduced-motion: reduce)').matches", 'Motion preference did not update')
    const blend = await evaluate(`(async () => {
      const moduleUrl = performance.getEntriesByType('resource').find(entry => new URL(entry.name).pathname.endsWith('/gsap.js'))?.name;
      const { gsap } = await import(moduleUrl);
      return new Promise(resolve => {
        const strings = document.querySelector('${artworkSelector}');
        const stringsImage = strings.querySelector('img');
        const startTransform = stringsImage.style.getPropertyValue('--artwork-camera');
        const captionStart = document.querySelector('.production-map-content').style.transform;
        const deadline = performance.now() + 8000;
        // Hold the real map timeline halfway through travel for software WebGL.
        const timeline = gsap.globalTimeline;
        timeline.pause();
        history.pushState(null, '', '/strings/violin');
        window.dispatchEvent(new PopStateEvent('popstate'));
        timeline.time(timeline.time() + .43);
        function sample() {
          const violin = [...document.querySelectorAll('${artworkSelector}')].find(figure => figure !== strings);
          const outgoing = Number(stringsImage.style.getPropertyValue('--artwork-visibility'));
          const incoming = Number(violin?.querySelector('img')?.style.getPropertyValue('--artwork-visibility'));
          if (!strings.hidden && incoming > .1 && incoming < .9) {
            timeline.resume();
            const layer = document.querySelector('.production-orchestra-map > .production-orchestra-artwork');
            const layerStyle = layer && getComputedStyle(layer);
            const dedicatedLayer = layer?.getAttribute('aria-hidden') === 'true' &&
              layerStyle.isolation === 'isolate' && layerStyle.pointerEvents === 'none' &&
              [...document.querySelectorAll('.production-orchestra-artwork__figure')].every(figure => figure.parentElement === layer) &&
              layer.nextElementSibling?.matches('.production-orchestra-map__canvas') &&
              layer.nextElementSibling.nextElementSibling?.matches('.production-map-content');
            const departing = document.querySelector('.production-map-caption-departing');
            const caption = document.querySelector('.production-map-content');
            const captionRect = caption.getBoundingClientRect();
            const heading = caption.querySelector('h1');
            const departingHeading = departing?.querySelector('h1');
            const captionBlend = {
              outgoing: Number(departing?.style.opacity),
              incoming: Number(caption?.style.opacity),
              inert: departing?.inert && departing?.getAttribute('aria-hidden') === 'true',
              fixed: departing?.style.transform === captionStart,
              destination: { x: captionRect.x, y: captionRect.y },
              tracking: parseFloat(getComputedStyle(heading, '::after').letterSpacing),
              restingTracking: parseFloat(getComputedStyle(heading).letterSpacing),
              fontSize: parseFloat(getComputedStyle(heading).fontSize),
              outgoingTracking: departingHeading && parseFloat(getComputedStyle(departingHeading, '::after').letterSpacing),
              outgoingResting: departingHeading && (parseFloat(getComputedStyle(departingHeading).letterSpacing) || 0),
            };
            resolve({ outgoing, incoming, dedicatedLayer, stringsMoved: stringsImage.style.getPropertyValue('--artwork-camera') !== startTransform,
              captionBlend,
              fadingNodes: window.orbOpacity().some(opacity => opacity > .1 && opacity < .9) });
          } else if (performance.now() >= deadline) {
            timeline.resume();
            resolve(null);
          } else requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      });
    })()`)
    assert.ok(blend?.stringsMoved && blend.outgoing > .1 && blend.outgoing < .9, `Strings and Violin did not crossfade while zooming: ${JSON.stringify(blend)}`)
    assert.ok(Math.abs(blend.outgoing + blend.incoming - 1) < .001)
    assert.ok(blend.fadingNodes, 'Inactive nodes must fade during the zoom')
    assert.ok(blend.dedicatedLayer, 'Map illustrations must share an isolated DOM layer behind the canvas')
    assert.ok(blend.captionBlend.inert, 'The departing caption must be decorative and non-interactive')
    assert.ok(blend.captionBlend.fixed, 'The departing caption must stay at its starting position')
    assert.ok(Math.abs(blend.captionBlend.outgoing - blend.outgoing) < .001, 'The departing caption must follow zoom progress')
    assert.ok(blend.captionBlend.outgoingTracking > blend.captionBlend.outgoingResting,
      'The family title must widen as it fades out toward the instrument')
    assert.ok(Math.abs(blend.captionBlend.incoming - blend.incoming) < .001,
      'The incoming caption must fade in with zoom progress')
    const { tracking, restingTracking, fontSize, incoming: captionOpacity } = blend.captionBlend
    assert.ok(tracking > restingTracking && Math.abs(tracking - restingTracking - fontSize * .06 * (1 - captionOpacity)) < .01,
      'The incoming title must contract its letter spacing with its fade')
    await until(`!document.querySelector('.production-map-caption-departing') &&
      document.querySelector('.production-map-content').style.opacity === '1' &&
      document.querySelector('.production-map-content h1')?.textContent === 'Violin'`,
    'The destination caption did not settle at full opacity')
    assert.equal(await evaluate(`(() => {
      const heading = document.querySelector('.production-map-content h1');
      return getComputedStyle(heading, '::after').letterSpacing === getComputedStyle(heading).letterSpacing;
    })()`), true, 'The title must settle at its normal letter spacing')
    const captionDestination = await evaluate(`(() => {
      const { x, y } = document.querySelector('.production-map-content').getBoundingClientRect();
      return { x, y };
    })()`)
    assert.ok(Math.hypot(captionDestination.x - blend.captionBlend.destination.x,
      captionDestination.y - blend.captionBlend.destination.y) < 1,
    'The incoming caption must stay at its destination throughout travel')
    await until(`(() => {
      const figures = document.querySelectorAll('${artworkSelector}');
      return figures.length === 1 && figures[0].querySelector('img')?.style.getPropertyValue('--artwork-visibility') === '1' &&
        figures[0].querySelector('img')?.src.split('/').at(-1).startsWith('violin');
    })()`, 'The outgoing illustration did not clear after zooming')
    const violinOpacity = await until(`(() => {
      const opacity = window.orbOpacity();
      return opacity.some(value => value === 0) && opacity.some(value => value > .99) &&
        opacity.every(value => value === 0 || value > .99) && opacity;
    })()`, 'Inactive nodes did not fade out completely')
    for (const active of [true, false]) {
      await evaluate("window.dispatchEvent(new KeyboardEvent('keydown', { key: 'c' }))")
      await until(`document.querySelector('.map-camera-calibration').hidden === ${!active}`, 'Calibration did not toggle')
      assert.deepEqual(await evaluate('window.orbOpacity()'), violinOpacity)
    }
    const captionLayer = '.production-orchestra-map > .production-map-content'
    await until(`(() => {
      const layer = document.querySelector('${captionLayer}');
      const caption = layer?.querySelector('.map-composition-content');
      return caption?.querySelector('h1')?.textContent === 'Violin' &&
        caption.querySelector('button.map-content-parent')?.getAttribute('aria-label') === 'Strings' &&
        caption.querySelector('button[aria-label="Pin Violin to Personal Ensemble"]') &&
        caption.querySelector('button[aria-label="Explore Violin"]') &&
        layer.previousElementSibling?.matches('.production-orchestra-map__canvas') &&
        getComputedStyle(layer).isolation === 'isolate' && Number(getComputedStyle(layer).zIndex) > 0;
    })()`, 'The caption and its buttons did not share the interactive layer above the canvas')
    await evaluate(`(async () => {
      const url = performance.getEntriesByType('resource').find(entry => new URL(entry.name).pathname.endsWith('/gsap.js'))?.name;
      const { gsap } = await import(url);
      gsap.globalTimeline.pause();
      document.querySelector('${captionLayer} button.map-content-parent').click();
      gsap.globalTimeline.time(gsap.globalTimeline.time() + .43);
    })()`)
    try {
      await until(`(() => {
        const departing = document.querySelector('.production-map-caption-departing');
        const title = departing?.querySelector('h1');
        const parentTitle = document.querySelector('${captionLayer} h1');
        if (!title || !parentTitle || Number(departing.style.opacity) >= 1) return false;
        const expanded = parseFloat(getComputedStyle(title, '::after').letterSpacing);
        const resting = parseFloat(getComputedStyle(title).letterSpacing) || 0;
        const parentTracking = parseFloat(getComputedStyle(parentTitle, '::after').letterSpacing) || 0;
        const parentResting = parseFloat(getComputedStyle(parentTitle).letterSpacing) || 0;
        return expanded > resting && parentTracking > parentResting;
      })()`, 'Zooming out must widen the departing title and tighten the returning family title')
    } finally {
      await evaluate(`(async () => {
        const url = performance.getEntriesByType('resource').find(entry => new URL(entry.name).pathname.endsWith('/gsap.js'))?.name;
        const { gsap } = await import(url);
        gsap.globalTimeline.resume();
      })()`)
    }
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
    await until("matchMedia('(prefers-reduced-motion: reduce)').matches", 'Reduced motion preference did not update')
    await goTo('/strings/violin')
    await until(`document.querySelector('${captionLayer} h1')?.textContent === 'Violin'`, 'Violin caption did not return')
    await evaluate(`document.querySelector('${captionLayer} button.map-content-parent').click()`)
    assert.equal(await evaluate('location.pathname'), '/strings')
    assert.ok(await evaluate(`(() => {
      const figures = document.querySelectorAll('${artworkSelector}');
      return figures.length === 1 && figures[0].querySelector('img')?.style.getPropertyValue('--artwork-visibility') === '1' &&
        figures[0].querySelector('img')?.src.split('/').at(-1).startsWith('strings');
    })()`), 'Reduced motion did not switch illustrations immediately')
    await goTo('/')
    await until(`!${title}.hidden && Number(${title}.style.opacity) === 1`, 'The full-orchestra title did not return')
    await until('window.orbOpacity().length > 0 && window.orbOpacity().every(value => value > .99)',
      'Returning to the orchestra did not restore all nodes')
    console.log('Passed map DOM layers, caption Back, illustration crossfade, and inactive node visibility.')
  } else if (exploreTransition) {
    await page.send('Network.enable')
    await page.send('Network.setBlockedURLs', { urls: ['*://*/audio/*', '*://*/assets/audio/*', '*://*/videos/*', '*://www.youtube-nocookie.com/*'] })
    await page.send('Page.navigate', { url: 'http://127.0.0.1:4174/' })
    await until("Boolean(document.querySelector('.production-orchestra-map__canvas canvas'))", 'Production map unavailable')
    await page.send('Emulation.setDeviceMetricsOverride', { width: 720, height: 520, deviceScaleFactor: 0.75, mobile: false })
    await goTo('/strings/violin')
    const explore = `document.querySelector('button[aria-label="Explore Violin"]')`
    const back = "document.querySelector('.atlas-miniature-return')"
    const canvas = "document.querySelector('.production-orchestra-map__canvas')"
    const scale = `(${canvas}.getBoundingClientRect().width / ${canvas}.clientWidth)`
    await until(`Boolean(${explore})`, 'Explore action unavailable')
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
    const start = await evaluate(`(() => {
      window.mapCanvas = ${canvas}.firstElementChild
      ${explore}.click()
      return { scale: ${scale}, path: location.pathname }
    })()`)
    assert.deepEqual(start, { scale: 1, path: '/strings/violin/explore' })
    await until(`document.activeElement === ${back} && ${scale} < 0.4`, 'Miniature did not settle or focus Explore')
    const crop = await evaluate(`(() => {
      const canvas = ${canvas}, rect = canvas.getBoundingClientRect()
      const [top, right = top, , left = right] = getComputedStyle(canvas).clipPath.slice(6, -1).split(' ').map(parseFloat)
      return [rect.left + left * ${scale}, rect.top + top * ${scale}]
    })()`)
    assert.ok(crop[0] >= 15 && crop[0] <= 17 && crop[1] >= 47 && crop[1] <= 49, `Unexpected miniature position ${crop}`)
    const landscapeClip = await evaluate(`getComputedStyle(${canvas}).clipPath`)
    await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false })
    await until(`${canvas}.clientWidth === 390 && ${scale} < 0.6 && ${canvas}.inert
      && getComputedStyle(${canvas}).clipPath !== ${JSON.stringify(landscapeClip)}`, 'Portrait miniature unavailable')
    await evaluate(`${back}.click()`)
    await until(`!${back} && document.activeElement === ${explore} && ${scale} === 1`, 'Return did not restore the map and focus')
    assert.equal(await evaluate(`${canvas}.firstElementChild === window.mapCanvas`), true)

    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
    await evaluate(`${explore}.click()`)
    await until(`document.activeElement === ${back} && ${scale} < 0.6`, 'Reduced-motion Explore did not settle')
    await evaluate('history.back()')
    await until(`!${back} && ${scale} === 1 && location.pathname === '/strings/violin'`, 'Browser Back did not restore the map')
    await page.send('Page.navigate', { url: 'http://127.0.0.1:4174/strings/violin/explore' })
    await until(`Boolean(${back}) && document.activeElement === ${back} && ${scale} < 0.6`, 'Deep link did not open on the miniature')
    console.log('Standalone Explore travel, portrait resize, return, reduced motion and deep link passed')
  } else if (phaseOne) {
    await until("Boolean(document.querySelector('.production-orchestra-map__canvas canvas'))", 'Production map unavailable')
    await evaluate("window.dispatchEvent(new KeyboardEvent('keydown', { key: 'd' }))")
    await until("document.querySelector('.production-orchestra-map__guides').dataset.focus", 'Debug frame unavailable')
    const overlays = () => evaluate(`['.production-orchestra-map__guides', '.map-debug-ui']
      .map(selector => !document.querySelector(selector).hasAttribute('data-hidden'))`)
    const press = key => evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', { key: '${key}' }))`)
    assert.deepEqual(await overlays(), [true, false])
    await press('u')
    assert.deepEqual(await overlays(), [true, true])
    await press('d')
    assert.deepEqual(await overlays(), [false, true])
    await press('d')

    await evaluate(`window.phaseOneFrame = () => {
      const canvas = document.querySelector('.production-orchestra-map__canvas canvas').getBoundingClientRect();
      const svg = document.querySelector('.production-orchestra-map__guides');
      const [viewport, virtual, safe, selection] = [...svg.querySelectorAll('rect')].map(rect =>
        ['x', 'y', 'width', 'height'].map(attribute => Number(rect.getAttribute(attribute))));
      return { canvas: [canvas.x, canvas.y, canvas.width, canvas.height], viewport, virtual, safe, selection,
        focus: svg.dataset.focus, headings: [...document.querySelectorAll('.production-orchestra-map h1')].map(heading => (heading.querySelector('.map-identity-ink') ?? heading).textContent),
        controls: document.querySelector('.production-orchestra-map').querySelectorAll('button, img, footer, aside').length };
    }`)
    for (const [width, height] of [[2520, 1080], [1920, 1080], [1440, 900], [1024, 768], [390, 844]]) {
      await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
      const sample = await until(`window.phaseOneFrame().viewport[2] === ${width - 1} && window.phaseOneFrame()`, 'Resize did not update debug bounds')
      const availableHeight = height - 52.8
      const ensembleHeight = Math.min(availableHeight * .27, Math.max(66, availableHeight * .12))
      const expectedWidth = width <= height ? Math.min(width, (availableHeight - ensembleHeight) * .7) : Math.min(width, availableHeight * 2.39)
      const expectedHeight = width <= height ? expectedWidth / .7 : Math.min(availableHeight, Math.max(width / 2.39, availableHeight * .88))
      assert.deepEqual(sample.canvas, [0, 0, width, height])
      assert.ok(Math.abs(sample.virtual[2] - expectedWidth) < .01 && Math.abs(sample.virtual[3] - expectedHeight) < .01)
      const placeholders = await evaluate(`[...document.querySelectorAll('[data-placeholder]')].map(element => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return [x, y, width, height];
      })`)
      const [[ex, ey, ew], [px, py, pw, ph]] = placeholders
      const [vx, vy, vw, vh] = sample.virtual
      assert.ok(Math.abs(px) < .03 && Math.abs(pw - width) < .03 && Math.abs(py + ph - height) < .03 &&
        (width <= height ? Math.abs(vy - ey - ensembleHeight - (py - vy - vh)) < .03 : Math.abs(vy - (py - vy - vh)) < .03))
      assert.ok(width <= height ? Math.abs(ey) < .03 : Math.abs(ex + ew - vx - vw) < .03)
      assert.equal(sample.controls, 0)
      assert.deepEqual(sample.headings, ['Orchestra Atlas'])
      const [x, y, w, h] = sample.selection
      const [sx, sy, sw, sh] = sample.safe
      assert.ok(Math.abs(sx + sw / 2 - width / 2) < .1)
      assert.ok(x >= sx - .1 && y >= sy - .1 && x + w <= sx + sw + .1 && y + h <= sy + sh + .1)
    }
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 768, deviceScaleFactor: 1, mobile: false })
    await until('window.phaseOneFrame().viewport[2] === 1023', 'Tablet frame unavailable')
    const pickHorn = () => evaluate(`(async () => {
      const { createOrchestraPositions } = await import('/src/modules/orchestra-map/rendering/seating.ts');
      const { orchestraSceneConfig } = await import('/src/modules/orchestra-map/config.ts');
      const { groupBounds, nodesForTarget } = await import('/src/modules/orchestra-map/composition/composition.ts');
      const nodes = createOrchestraPositions({ ...orchestraSceneConfig, showConductor: false });
      const { focus, selection } = window.phaseOneFrame();
      const target = focus === '/' ? { level: 'orchestra' } : { level: 'family', familyId: 'brass' };
      const world = groupBounds(nodesForTarget(nodes, target));
      const [sx, sy, sw] = selection;
      const scale = sw / (world.right - world.left);
      const { position: [x, y] } = nodes.find(node => node.instrument === 'horn' && node.visible !== false);
      return { x: sx + (x - world.left) * scale, y: sy + (world.top - y) * scale };
    })()`)
    for (const path of ['/brass', '/brass/horn']) {
      const point = await pickHorn()
      await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 })
      await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 })
      await until(`location.pathname === '${path}'`, `Picking did not reach ${path}`)
    }
    const settled = await evaluate('window.phaseOneFrame().selection')
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
    await evaluate("window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))")
    await until("location.pathname === '/brass'", 'Development parent navigation failed')
    await evaluate("history.pushState(null, '', '/brass/horn'); window.dispatchEvent(new PopStateEvent('popstate'))")
    await wait(1100)
    const returned = await evaluate('window.phaseOneFrame().selection')
    returned.forEach((value, i) => assert.ok(Math.abs(value - settled[i]) < .02))
    let landscapeArtwork
    for (const [width, height] of [[1024, 768], [2560, 1080], [390, 844], [1024, 768]]) {
      await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
      const sample = await until(`(() => {
        const { selection, viewport, focus } = window.phaseOneFrame();
        const img = document.querySelector('.production-orchestra-artwork__figure:not([hidden]) img');
        if (viewport[2] !== ${width - 1} || focus !== 'horn' || !img?.complete || !img.naturalWidth) return null;
        const [x, y, w] = selection;
        const rect = img.getBoundingClientRect();
        const imageTransform = new DOMMatrix(getComputedStyle(img).transform);
        return { box: [(rect.x - x) / w, (rect.y - y) / w, rect.width / w, rect.height / w],
          rotation: Math.atan2(imageTransform.b, imageTransform.a) * 180 / Math.PI,
          cached: document.querySelectorAll('.production-orchestra-artwork__figure').length };
      })()`, 'The authored Horn illustration did not load')
      if (width > height) {
        landscapeArtwork ??= sample
        sample.box.forEach((value, i) => assert.ok(Math.abs(value - landscapeArtwork.box[i]) < .001))
        assert.ok(Math.abs(sample.rotation + 25) < .01)
      } else {
        assert.ok(Math.abs(sample.rotation + 27) < .01)
        const { result } = await page.send('Page.captureScreenshot', { format: 'png' })
        const { data, info } = await sharp(Buffer.from(result.data, 'base64')).raw().toBuffer({ resolveWithObject: true })
        let greenPixels = 0
        for (let y = 250; y < 650; y++) {
          const pixel = (y * info.width + 1) * info.channels
          if (data[pixel] === 0x75 && data[pixel + 1] === 0xdf && data[pixel + 2] === 0x9c) greenPixels++
        }
        assert.ok(greenPixels > 20, 'The green safe-area guide must remain visible along the portrait viewport edge')
      }
    }
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
    const beforeCalibration = await until(`(() => {
      const frame = window.phaseOneFrame();
      return frame.selection.every((value, i) => Math.abs(value - ${JSON.stringify(settled)}[i]) < .02) && frame;
    })()`, 'The landscape camera did not settle before calibration')
    await press('c')
    await until("!document.querySelector('.map-camera-calibration').hidden", 'Calibration did not open')
    const point = { x: 100, y: 380 }
    await until(`document.elementFromPoint(${point.x}, ${point.y}) instanceof HTMLCanvasElement &&
      document.querySelector('.production-orchestra-map__canvas').hasAttribute('data-calibrating')`, 'Calibration canvas unavailable')
    const authoredCalibration = await evaluate('window.phaseOneFrame()')
    await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 })
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: point.x + 12, y: point.y + 4, button: 'left', buttons: 1 })
    await until(`window.phaseOneFrame().selection[0] > ${authoredCalibration.selection[0] + 10}`, 'The drag did not start')
    await evaluate(`document.querySelector('.production-orchestra-map__canvas canvas')
      .dispatchEvent(new PointerEvent('lostpointercapture', { bubbles: true, pointerId: 1 }))`)
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: point.x + 24, y: point.y + 6, button: 'left', buttons: 1 })
    await until(`window.phaseOneFrame().selection[0] > ${authoredCalibration.selection[0] + 22}`, 'The same drag did not continue')
    await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: point.x + 24, y: point.y + 6, button: 'left', clickCount: 1 })
    await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', ...point, deltaX: 0, deltaY: 100 })
    await wait(400)
    assert.equal(await evaluate('location.pathname'), '/brass/horn')
    const calibrated = await evaluate('window.phaseOneFrame()')
    assert.ok(calibrated.selection[2] < authoredCalibration.selection[2])
    assert.deepEqual(calibrated.safe, beforeCalibration.safe)
    assert.deepEqual(calibrated.virtual, beforeCalibration.virtual)
    await press('e')
    const json = await until("document.querySelector('.map-camera-calibration textarea').value", 'No camera export was generated')
    assert.ok(['x', 'y', 'zoom'].every(key => key in JSON.parse(json).instruments.horn.landscape.camera))
    assert.ok(JSON.parse(json).instruments.horn.landscape.illustration)
    const contentPoint = await until(`(() => {
      const block = document.querySelector('.map-composition-content');
      if (!block) return null;
      const rect = block.getBoundingClientRect();
      return { x: Math.max(12, Math.min(innerWidth - 12, rect.x + rect.width / 2)), y: Math.max(12, Math.min(innerHeight - 12, rect.y + rect.height / 2)) };
    })()`, 'Content block did not mount')
    const cameraBeforeBlockDrag = await evaluate('window.phaseOneFrame().selection')
    await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...contentPoint, button: 'left', clickCount: 1 })
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: contentPoint.x + 14, y: contentPoint.y + 6, button: 'left', buttons: 1 })
    await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: contentPoint.x + 14, y: contentPoint.y + 6, button: 'left', clickCount: 1 })
    const contentOverride = await until(`JSON.parse(localStorage.getItem('orchestra-atlas.camera-calibration.v1') ?? '{}').instruments?.horn?.landscape?.content`, 'Content position did not autosave')
    assert.ok(Number.isFinite(contentOverride.x) && Number.isFinite(contentOverride.y))
    assert.deepEqual(await evaluate('window.phaseOneFrame().selection'), cameraBeforeBlockDrag)
    await press('e')
    await until(`JSON.parse(document.querySelector('.map-camera-calibration textarea').value)
      .instruments.horn.landscape.content.x === ${contentOverride.x}`, 'Content override was not exported')
    await evaluate('document.activeElement?.blur()')
    await evaluate('document.activeElement?.blur()')
    await press('Escape')
    await until("location.pathname === '/brass' && window.phaseOneFrame().focus === 'brass'", 'Calibration did not navigate to the parent')
    await wait(1000)
    const hornPoint = await pickHorn()
    await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...hornPoint, button: 'left', clickCount: 1 })
    await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...hornPoint, button: 'left', clickCount: 1 })
    await until("location.pathname === '/brass/horn'", 'Clicking during calibration did not select Horn')
    await until(`window.phaseOneFrame().selection.every((value, i) =>
      Math.abs(value - ${JSON.stringify(calibrated.selection)}[i]) < .02)`, 'Revisiting did not restore the adjustment')
    await press('c')
    const persisted = await evaluate("JSON.parse(localStorage.getItem('orchestra-atlas.camera-calibration.v1')).instruments.horn.landscape.camera")
    const { x, y, zoom, maxZoom } = JSON.parse(json).instruments.horn.landscape.camera
    assert.deepEqual(persisted, { x, y, zoom })
    assert.equal(maxZoom, 4.5)
    const responsiveSelection = await until(`(() => {
      const block = document.querySelector('.production-map-content');
      return block && getComputedStyle(block).visibility === 'visible' && window.phaseOneFrame().selection;
    })()`, 'The normal caption did not return after calibration')
    await page.send('Page.reload')
    await until("!window.phaseOneFrame && Boolean(document.querySelector('.production-orchestra-map__canvas canvas'))", 'Reload did not restore the map')
    await press('d')
    await until("document.querySelector('.production-orchestra-map__guides').dataset.focus === 'horn'", 'Reloaded map guides unavailable')
    const selection = `[...document.querySelectorAll('.production-orchestra-map__guides rect')].at(3)`
    const matchesSelection = (bounds, message) => until(`(() => {
      const rect = ${selection};
      return rect && ['x', 'y', 'width', 'height'].every((name, i) =>
        Math.abs(Number(rect.getAttribute(name)) - ${JSON.stringify(bounds)}[i]) < .02);
    })()`, message)
    await matchesSelection(responsiveSelection, 'Reloaded map did not restore the responsive pose')
    await press('c')
    await until("!document.querySelector('.map-camera-calibration').hidden && document.querySelector('[data-camera-readout]').textContent.includes('modified')", 'Calibration did not reopen')
    await matchesSelection(calibrated.selection, 'Reopening calibration did not restore the manual pose')
    assert.deepEqual(await evaluate("JSON.parse(localStorage.getItem('orchestra-atlas.camera-calibration.v1')).instruments.horn.landscape.content"), contentOverride)
    await press('r')
    await matchesSelection(authoredCalibration.selection, 'Reset did not restore the authored pose')
    await press('c')
    await matchesSelection(beforeCalibration.selection, 'The map did not restore the original responsive pose')
    assert.ok(await evaluate("document.querySelector('.map-camera-calibration').hidden"))
    const pin = "document.querySelector('.map-content-actions button[aria-pressed]')"
    await until(`Boolean(${pin})`, 'Instrument pin action unavailable')
    await evaluate(`${pin}.click()`)
    await until(`${pin}.getAttribute('aria-pressed') === 'true'`, 'Instrument pin action did not update membership')
    await evaluate(`document.querySelector('.map-content-actions button[aria-label^="Explore"]').click()`)
    await until("location.pathname === '/brass/horn/explore' && Boolean(document.querySelector('.atlas-miniature-return'))", 'Explore action did not open the inspector')
    await evaluate("document.querySelector('.atlas-miniature-return').click()")
    await until("location.pathname === '/brass/horn'", 'Explore did not restore the map selection')
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
    let shared
    for (const [path, name] of [['/brass/horn', 'Horn'], ['/strings/cello', 'Cello'],
      ['/strings/viola', 'Viola'], ['/woodwinds/clarinet', 'Clarinet'], ['/strings', 'Strings']]) {
      await goTo(path)
      await wait(250)
      const sizes = await contentSizing(name)
      shared ??= sizes
      const titleScale = name === 'Strings' ? .9 : 1
      assert.ok(Math.abs(sizes[0] - shared[0] * titleScale) < .02)
      assert.ok(Math.abs(sizes[1] - shared[1]) < .02)
    }
    console.log('Passed production framing, authored illustrations, picking, and camera calibration.')

  } else {
  await evaluate(`new Promise(resolve => {
    if (document.querySelector('.orchestra-prototype__canvas')) resolve(true);
    else window.addEventListener('message', event => { if (event.data.type === 'atlas-ready') resolve(true) });
  })`)
  await evaluate(`window.addEventListener('message', event => {
    if (event.data.type === 'atlas-frame' && event.data.frame.diagnostics) window.compositionFrame = event.data.frame;
  }); true`)
  const targets = [
    ['brass', 'horn'], ['woodwinds', 'clarinet'], ['strings', 'viola'],
    ['strings', 'doubleBass'], ['percussion', 'timpani'], ['brass'], ['strings'],
    ['brass', 'horn', true],
  ]
  const { aspectRatio: ratio, maxLetterbox } = await evaluate("import('/src/modules/orchestra-map/composition/cinematic-viewport.ts').then(module => module.landscapeFramingDefaults)")
  const frameHeight = (width, height) => Math.min(height, Math.max(width / ratio, height * (1 - 2 * maxLetterbox / 100)))
  const sizes = [[1024, 768], [1440, 900], [1920, 1080], [2520, 1080], [2560, 720]]
  const defaultTitleSizes = new Map()
  const actionDiameters = new Map()
  for (const [familyId, instrumentId, authored] of targets) {
    const target = instrumentId ? { level: 'instrument', familyId, instrumentId } : { level: 'family', familyId }
    const path = '/' + [familyId, instrumentId === 'doubleBass' ? 'contrabass' : instrumentId].filter(Boolean).join('/')
    await evaluate(`window.postMessage({ type: 'atlas-navigate', path: ${JSON.stringify(path)} }, location.origin)`)
    if (authored) await evaluate(`window.postMessage({ type: 'atlas-drafts', profile: 'auto', drafts: {
      'instrument:horn': { landscape: {
        illustration: { groupX: -.25, rotation: 28, originX: .2, originY: .7, scale: .8 },
        gradient: { mode: 'custom', angle: 42, softness: .6 },
        title: { x: .1, y: -.2, width: .8, scale: 1.15 },
        illustrationMask: { enabled: true, targetPoint: 'top-left', width: .85, height: .4, rotation: 12 },
        typographyMask: { enabled: true, autoSize: true },
      } },
    } }, location.origin)`)
    let baseline
    for (const [width, height] of sizes) {
      await evaluate('window.compositionFrame = null')
      await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
      const expectedWidth = Math.min(width, height * ratio)
      const expectedHeight = frameHeight(width, height)
      let sample
      for (let attempt = 0; attempt < 75 && !sample; attempt++) {
        await wait(100)
        sample = await evaluate(`(async () => {
          const frame = window.compositionFrame;
          const canvas = document.querySelector('.orchestra-prototype__canvas')?.getBoundingClientRect();
          if (!frame?.diagnostics.illustration || !canvas ||
              Math.abs(canvas.width - ${expectedWidth}) > .03 || Math.abs(canvas.height - ${expectedHeight}) > .03 ||
              document.fonts.status !== 'loaded') return null;
          const inside = element => {
            const rect = element?.getBoundingClientRect();
            return rect && rect.left >= canvas.left - 1 && rect.right <= canvas.right + 1 &&
              rect.top >= canvas.top - 1 && rect.bottom <= canvas.bottom + 1;
          };
          const centered = Math.abs(canvas.left + canvas.width / 2 - ${width} / 2) < .03 &&
            Math.abs(canvas.top + canvas.height / 2 - ${height} / 2) < .03;
          const render = document.querySelector('.orchestra-prototype__canvas canvas').getBoundingClientRect();
          const fillsViewport = Math.abs(render.left) < .03 && Math.abs(render.top) < .03 &&
            Math.abs(render.width - ${width}) < .03 && Math.abs(render.height - ${height}) < .03;
          const noScroll = document.documentElement.scrollWidth === ${width} && document.documentElement.scrollHeight === ${height};
          const layer = document.querySelector('.map-context:not(.map-context--outgoing) .map-identity-content');
          const image = layer?.querySelector('img');
          if (!image?.complete || !image.naturalWidth || !layer.querySelector('h1')) return null;
          const { camera, ...geometry } = frame.diagnostics;
          if (geometry.masks.length !== ${authored ? 2 : 0}) return null;
          const layerMatrix = new DOMMatrix(getComputedStyle(layer).transform);
          if (document.querySelector('.map-context--outgoing') ||
              Math.abs(layerMatrix.a - camera.scale * geometry.unit / 400) > .00001) return null;
          const normalize = element => {
            const rect = element.getBoundingClientRect();
            return [(rect.x - canvas.x - frame.bounds.x) / frame.bounds.width,
              (rect.y - canvas.y - frame.bounds.y) / frame.bounds.width,
              rect.width / frame.bounds.width, rect.height / frame.bounds.width];
          };
          const { nodesForTarget } = await import('/src/modules/orchestra-map/composition/composition.ts');
          const { createOrchestraPositions } = await import('/src/modules/orchestra-map/rendering/seating.ts');
          const { orchestraSceneConfig } = await import('/src/modules/orchestra-map/config.ts');
          const bounds = image.getBoundingClientRect();
          const matrix = new DOMMatrix(getComputedStyle(image).transform);
          const scale = layerMatrix.a;
          const axes = new DOMMatrix([matrix.a * scale, matrix.b * scale, matrix.c * scale, matrix.d * scale, 0, 0]).inverse();
          const overlap = nodesForTarget(createOrchestraPositions(orchestraSceneConfig), ${JSON.stringify(target)}).filter(node => {
            const point = axes.transformPoint({
              x: node.position[0] * camera.scale + camera.translation.x + canvas.x - bounds.x - bounds.width / 2,
              y: -node.position[1] * camera.scale + camera.translation.y + canvas.y - bounds.y - bounds.height / 2,
            });
            const radius = node.radius * camera.scale * Math.hypot(axes.a, axes.b);
            return Math.hypot(Math.max(0, Math.abs(point.x) - image.offsetWidth / 2),
              Math.max(0, Math.abs(point.y) - image.offsetHeight / 2)) <= radius;
          }).map(node => node.id);
          const eyebrow = layer.querySelector('.contextual-back');
          const title = layer.querySelector('h1');
          const stack = title.closest('.map-identity-stack');
          const fontScale = scale * Number(getComputedStyle(stack).scale);
          const essential = frame.combined;
          const safe = JSON.parse(document.querySelector('[data-editor-layout]').dataset.editorLayout).safe;
          const essentialsInside = essential.x >= safe.x - 1 && essential.y >= safe.y - 1 &&
            essential.x + essential.width <= safe.x + safe.width + 1 &&
            essential.y + essential.height <= safe.y + safe.height + 1;
          return { centered, noScroll, essentialsInside, fillsViewport, interpolation: geometry.interpolation,
            controlsInside: inside(document.querySelector('.atlas-ensemble')) && inside(document.querySelector('.atlas-transport')),
            group: geometry.group, illustration: geometry.illustration, overlap, image: normalize(image),
            titleSize: parseFloat(getComputedStyle(title).fontSize) * fontScale,
            titleFits: Number(title.style.getPropertyValue('--map-title-fit')),
            actionDiameter: layer.querySelector('.map-instrument-actions .explore-action-surface')?.getBoundingClientRect().width,
            actionTarget: layer.querySelector('.map-instrument-actions button')?.getBoundingClientRect().width,
            eyebrowHeight: eyebrow.getBoundingClientRect().height };
        })()`)
      }
      if (!sample) {
        const state = await evaluate(`(() => {
          const image = document.querySelector('.map-context:not(.map-context--outgoing) img');
          const stage = document.querySelector('.orchestra-prototype__canvas');
          const layer = image?.closest('.map-identity-content');
          return { frame: window.compositionFrame, width: stage?.clientWidth, height: stage?.clientHeight,
            image: image?.naturalWidth, visibility: image && getComputedStyle(image).visibility,
            transform: layer && getComputedStyle(layer).transform,
            outgoing: !!document.querySelector('.map-context--outgoing') };
        })()`)
        throw Error(`No settled composition for ${instrumentId ?? familyId} at ${width} × ${height}: ${JSON.stringify(state)}`)
      }
      assert.ok(sample.centered && sample.noScroll && sample.controlsInside)
      assert.ok(sample.essentialsInside, `${instrumentId ?? familyId} essentials at ${width} × ${height} should stay in the safe area`)
      assert.ok(sample.fillsViewport)
      assert.equal(sample.interpolation, 1)
      assert.ok(sample.eyebrowHeight >= 43.9)
      assert.ok(sample.titleFits > 0 && sample.titleFits <= 1)
      const key = `${width} × ${height}`
      if (sample.actionDiameter !== undefined) {
        const expected = actionDiameters.get(key) ?? sample.actionDiameter
        assert.ok(Math.abs(sample.actionDiameter - expected) < .1)
        assert.ok(sample.actionTarget >= 43.9)
        actionDiameters.set(key, sample.actionDiameter)
      }
      if (!authored && sample.titleFits === 1) {
        const expected = defaultTitleSizes.get(key) ?? sample.titleSize
        assert.ok(Math.abs(sample.titleSize - expected) < .001)
        defaultTitleSizes.set(key, sample.titleSize)
      }
      if (baseline) {
        assert.deepEqual(sample.group, baseline.group)
        assert.deepEqual(sample.illustration, baseline.illustration)
        assert.deepEqual(sample.overlap, baseline.overlap)
        sample.image.forEach((value, i) => assert.ok(Math.abs(value - baseline.image[i]) < 0.0001,
          `${instrumentId ?? familyId} image at ${width} × ${height}: ${sample.image} vs ${baseline.image}`))
      }
      baseline = sample
    }
    console.log(`${instrumentId ?? familyId}${authored ? ' with authored text, gradient and masks' : ''}: invariant at all ${sizes.length} landscape sizes (${baseline.overlap.length} nodes intersect the illustration box)`)
  }

  await page.send('Emulation.setDeviceMetricsOverride', { width: 440, height: 320, deviceScaleFactor: 1, mobile: false })
  await evaluate("window.postMessage({ type: 'atlas-navigate', path: '/percussion/unpitched-percussion' }, location.origin)")
  let longTitle
  for (let attempt = 0; attempt < 75 && !longTitle; attempt++) {
    await wait(100)
    longTitle = await evaluate(`(() => {
      const title = document.querySelector('.map-context:not(.map-context--outgoing) h1');
      const fit = Number(title?.style.getPropertyValue('--map-title-fit'));
      return title?.textContent.includes('Unpitched') && fit > 0 && fit < 1;
    })()`)
  }
  assert.ok(longTitle, 'The long title should shrink to its measured text slot')
  await evaluate("window.postMessage({ type: 'atlas-navigate', path: '/brass/horn' }, location.origin)")

  for (const [width, height, portrait] of [[844, 390, false], [568, 320, false], [390, 844, true], [768, 1024, true]]) {
    await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: false })
    let result
    for (let attempt = 0; attempt < 75 && !result; attempt++) {
      await wait(100)
      result = await evaluate(`(() => {
      const canvas = document.querySelector('.atlas-experience');
      const bounds = canvas.getBoundingClientRect();
      const layout = JSON.parse(document.querySelector('[data-editor-layout]').dataset.editorLayout);
      if (Math.abs(layout.stage.width - bounds.width) > .03 || Math.abs(layout.stage.height - bounds.height) > .03 ||
        Math.abs(bounds.height - ${portrait ? height : frameHeight(width, height)}) > .03 ||
        document.querySelector('.map-context--outgoing') || location.pathname !== '/brass/horn') return null;
      const controls = [...canvas.querySelectorAll('.atlas-transport, .atlas-transport button, .atlas-ensemble, .map-context:not(.map-context--outgoing) .contextual-back, .map-context:not(.map-context--outgoing) .map-instrument-actions button')];
      const clipped = controls.flatMap(control => {
        if (!control.getClientRects().length) return [];
        const rect = control.getBoundingClientRect();
        return rect.left < bounds.left - 1 || rect.top < bounds.top - 1 ||
          rect.right > bounds.right + 1 || rect.bottom > bounds.bottom + 1 ?
          [control.getAttribute('aria-label') || control.className] : [];
      });
      return { w: bounds.width, h: bounds.height, clipped, orientation: canvas.dataset.orientation };
    })()`)
    }
    assert.ok(result)
    assert.equal(result.orientation, portrait ? 'portrait' : 'landscape')
    assert.ok(Math.abs(result.w - Math.min(width, portrait ? width : height * ratio)) < .03)
    assert.ok(Math.abs(result.h - (portrait ? height : frameHeight(width, height))) < .03)
    console.log(`${width} × ${height} control containment: ${result.clipped.join(', ') || 'all inside canvas'}`)
    assert.deepEqual(result.clipped, [])
  }


  for (const [width, height, touch] of [[844, 390, false], [2560, 720, true]]) {
    await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: touch })
    await evaluate(`window.compositionFrame = null; window.postMessage({ type: 'atlas-navigate', path: '/brass' }, location.origin)`)
    let point
    for (let attempt = 0; attempt < 75 && !point; attempt++) {
      await wait(100)
      point = await evaluate(`(async () => {
        const canvas = document.querySelector('.orchestra-prototype__canvas canvas');
        const diagnostics = window.compositionFrame?.diagnostics;
        if (!canvas || !diagnostics || location.pathname !== '/brass' ||
            document.querySelector('.map-context--outgoing') || document.querySelector('.map-labels')?.inert) return null;
        const { createOrchestraPositions } = await import('/src/modules/orchestra-map/rendering/seating.ts');
        const { orchestraSceneConfig } = await import('/src/modules/orchestra-map/config.ts');
        const { groupBounds, nodesForTarget } = await import('/src/modules/orchestra-map/composition/composition.ts');
        const nodes = createOrchestraPositions(orchestraSceneConfig);
        const brassBounds = groupBounds(nodesForTarget(nodes, { level: 'family', familyId: 'brass' }));
        if (JSON.stringify(diagnostics.group) !== JSON.stringify(brassBounds)) return null;
        const rect = canvas.parentElement.getBoundingClientRect();
        if (Math.abs(rect.height - ${frameHeight(width, height)}) > .03) return null;
        const layer = document.querySelector('.map-context:not(.map-context--outgoing) .map-identity-content');
        const matrix = new DOMMatrix(getComputedStyle(layer).transform);
        const { scale, translation } = diagnostics.camera;
        if (Math.abs(matrix.a - scale * diagnostics.unit / 400) > .00001) return null;
        return nodes.filter(node => node.instrument === 'horn' && node.visible !== false)
          .map(({ position: [x, y] }) => ({ x: rect.left + x * scale + translation.x, y: rect.top - y * scale + translation.y }))
          .find(({ x, y }) => document.elementFromPoint(x, y) === canvas) ?? null;
      })()`)
    }
    assert.ok(point, 'Expected a visible Horn node inside the framed canvas')
    if (touch) {
      await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
      await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    } else {
      await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 })
      await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 })
    }
    let path
    for (let attempt = 0; attempt < 30 && path !== '/brass/horn'; attempt++) {
      await wait(100)
      path = await evaluate('location.pathname')
    }
    assert.equal(path, '/brass/horn', `${touch ? 'Touch' : 'Pointer'} should select the projected Horn node`)
  }
  await page.send('Emulation.setTouchEmulationEnabled', { enabled: false })

  let instrumentActions
  for (let attempt = 0; attempt < 75 && !instrumentActions; attempt++) {
    await wait(100)
    instrumentActions = await evaluate(`(() => {
      const actions = document.querySelector('.map-context:not(.map-context--outgoing) [data-map-actions]');
      return actions && !actions.inert && actions.querySelectorAll('button').length;
    })()`)
  }
  assert.equal(instrumentActions, 2)
  const pin = async () => evaluate(`(() => {
    const button = document.querySelector('.map-context:not(.map-context--outgoing) [data-map-actions] [aria-pressed]');
    button.click();
    return location.pathname;
  })()`)
  const pinned = () => evaluate("document.querySelector('.map-context:not(.map-context--outgoing) [data-map-actions] [aria-pressed]').getAttribute('aria-pressed') === 'true'")
  if (await pinned()) { await pin(); await wait(100) }
  const camera = await evaluate('window.compositionFrame.position')
  assert.equal(await pin(), '/brass/horn')
  await wait(100)
  assert.ok(await pinned())
  assert.deepEqual(await evaluate('window.compositionFrame.position'), camera)
  await evaluate("document.querySelector('.map-context:not(.map-context--outgoing) [data-explore-instrument]').click()")
  let hasView
  for (let attempt = 0; attempt < 75 && !hasView; attempt++) {
    await wait(100)
    hasView = await evaluate("location.pathname === '/brass/horn/explore' && !!document.querySelector('.atlas-explore-screen .instrument-explore')")
  }
  assert.ok(hasView, 'The map action opens the dedicated instrument viewer')
  await evaluate("document.querySelector('.atlas-explore-back').click()")
  await wait(100)
  assert.equal(await evaluate('location.pathname'), '/brass/horn')
  assert.ok(await pinned(), 'Returning from exploration preserves ensemble membership')
  await pin()
  await wait(100)
  assert.equal(await pinned(), false)

  await page.send('Page.navigate', { url: 'http://127.0.0.1:4174/?composition-editor' })
  let editor
  for (let attempt = 0; attempt < 75 && !editor; attempt++) {
    await wait(100)
    editor = await evaluate(`(() => {
      const iframe = document.querySelector('.composition-preview-frame iframe');
      const canvas = iframe?.contentDocument?.querySelector('.atlas-experience');
      return canvas && [iframe.clientWidth, iframe.clientHeight, canvas.offsetWidth, canvas.offsetHeight];
    })()`)
  }
  assert.ok(editor)
  assert.ok(Math.abs(editor[3] - frameHeight(editor[0], editor[1])) < 1)
  await evaluate("document.querySelector('.composition-editor-toggle').click()")
  assert.deepEqual(await evaluate(`(() => {
    const iframe = document.querySelector('.composition-preview-frame iframe');
    const canvas = iframe.contentDocument.querySelector('.atlas-experience');
    return [iframe.clientWidth, iframe.clientHeight, canvas.offsetWidth, canvas.offsetHeight];
  })()`), editor)
  await evaluate("document.querySelector('.composition-editor-toggle').click()")
  let editorVisible
  for (let attempt = 0; attempt < 30 && !editorVisible; attempt++) {
    await wait(100)
    editorVisible = await evaluate("Boolean(document.querySelector('.composition-editor'))")
  }
  assert.ok(editorVisible)
  await evaluate(`[...document.querySelectorAll('.composition-editor label')].find(label =>
    label.textContent.includes('Virtual cinematic frame')).querySelector('input').click()`)
  let overlay
  for (let attempt = 0; attempt < 30 && !overlay; attempt++) {
    await wait(100)
    overlay = await evaluate("Boolean(document.querySelector('[data-virtual-frame]'))")
  }
  assert.ok(overlay)
  await evaluate(`[...document.querySelectorAll('.composition-editor label')].find(label =>
    label.textContent.includes('Adaptive framing')).querySelector('input').click()`)
  let fixedAspect
  for (let attempt = 0; attempt < 30 && !fixedAspect; attempt++) {
    await wait(100)
    fixedAspect = await evaluate(`(() => {
      const iframe = document.querySelector('.composition-preview-frame iframe');
      const canvas = iframe.contentDocument.querySelector('.atlas-experience');
      return Math.abs(canvas.offsetWidth / canvas.offsetHeight - ${ratio}) < .01;
    })()`)
  }
  assert.ok(fixedAspect, 'Disabling adaptive framing should restore the preferred ratio')
  await evaluate(`[...document.querySelectorAll('.composition-editor label')].find(label =>
    label.textContent.includes('Free-aspect preview')).querySelector('input').click()`)
  let freeAspect
  for (let attempt = 0; attempt < 30 && !freeAspect; attempt++) {
    await wait(100)
    freeAspect = await evaluate(`(() => {
      const iframe = document.querySelector('.composition-preview-frame iframe');
      const canvas = iframe.contentDocument.querySelector('.atlas-experience');
      return canvas.offsetWidth === iframe.clientWidth && canvas.offsetHeight === iframe.clientHeight;
    })()`)
  }
  assert.ok(freeAspect, 'Free-aspect preview should fill the simulated device viewport')

  }
} finally {
  if (browser && targetId) await browser.send('Target.closeTarget', { targetId }).catch(() => {})
  page?.socket.close()
  if (browser && child) {
    browser.socket.send(JSON.stringify({ id: 99999, method: 'Browser.close' }))
    await wait(400)
  }
  browser?.socket.close()
  if (child && child.exitCode === null) {
    child.kill('SIGTERM')
    await wait(300)
  }
  if (directory) await rm(directory, { recursive: true, force: true }).catch(() => {})
}
