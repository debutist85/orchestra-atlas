// Run npm run dev -- --host 127.0.0.1 --port 4174 before this browser regression.
// The regression reuses an automation browser when available and closes its own page. Set
// CHROME_BIN when Chrome is not installed at the default macOS path.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds))
let child, directory, browser, page, targetId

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
    socket.addEventListener('message', event => {
      const message = JSON.parse(event.data)
      pending.get(message.id)?.(message)
      pending.delete(message.id)
    })
  })
}

try {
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
  const created = await browser.send('Target.createTarget', { url: 'http://127.0.0.1:4174/?composition-preview' })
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
    const { result } = await page.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description)
    return result.result.value
  }
  await page.send('Page.enable')
  await page.send('Page.bringToFront')
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })

  await evaluate(`new Promise(resolve => {
    if (document.querySelector('.orchestra-prototype__canvas')) resolve(true);
    else window.addEventListener('message', event => { if (event.data.type === 'atlas-ready') resolve(true) });
  })`)
  await evaluate(`window.addEventListener('message', event => {
    if (event.data.type === 'atlas-frame' && event.data.frame.diagnostics) window.compositionFrame = event.data.frame;
  }); true`)
  const targets = [
    ['brass', 'horn'], ['woodwinds', 'clarinet'], ['strings', 'viola'],
    ['strings', 'doubleBass'], ['percussion', 'timpani'], ['brass'],
    ['brass', 'horn', true],
  ]
  const sizes = [[1024, 768], [1440, 900], [1920, 1080], [2560, 1080], [3440, 1440]]
  let defaultTitleRatio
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
      let sample
      for (let attempt = 0; attempt < 75 && !sample; attempt++) {
        await wait(100)
        sample = await evaluate(`(async () => {
          const frame = window.compositionFrame;
          const canvas = document.querySelector('.orchestra-prototype__canvas')?.getBoundingClientRect();
          if (!frame?.diagnostics.illustration || canvas?.width !== ${width} || canvas.height !== ${height} || document.fonts.status !== 'loaded') return null;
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
          const { nodesForTarget } = await import('/src/features/orchestra-map/utils/composition.ts');
          const { createOrchestraPositions } = await import('/src/features/orchestra-map/three/seating.ts');
          const { orchestraSceneConfig } = await import('/src/features/orchestra-map/config.ts');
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
          return { group: geometry.group, illustration: geometry.illustration, overlap, image: normalize(image),
            titleRatio: parseFloat(getComputedStyle(title).fontSize) * fontScale * Number(getComputedStyle(title).scale)
              / Math.max(frame.bounds.width, frame.bounds.height),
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
      if (!authored) {
        defaultTitleRatio ??= sample.titleRatio
        assert.ok(Math.abs(sample.titleRatio - defaultTitleRatio) < 0.0001)
      }
      if (baseline) {
        assert.deepEqual(sample.group, baseline.group)
        assert.deepEqual(sample.illustration, baseline.illustration)
        assert.deepEqual(sample.overlap, baseline.overlap)
        assert.ok(Math.abs(sample.eyebrowHeight - baseline.eyebrowHeight) < 0.01)
        assert.ok(Math.abs(sample.titleRatio - baseline.titleRatio) < 0.0001)
        sample.image.forEach((value, i) => assert.ok(Math.abs(value - baseline.image[i]) < 0.0001,
          `${instrumentId ?? familyId} image at ${width} × ${height}: ${sample.image} vs ${baseline.image}`))
      }
      baseline = sample
    }
    console.log(`${instrumentId ?? familyId}${authored ? ' with authored text, gradient and masks' : ''}: invariant at all ${sizes.length} landscape sizes (${baseline.overlap.length} nodes intersect the illustration box)`)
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
