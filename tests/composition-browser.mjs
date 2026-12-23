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
const phaseOne = process.argv.includes('--phase-one')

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
  const created = await browser.send('Target.createTarget', { url: phaseOne ? 'http://127.0.0.1:4174/' : 'http://127.0.0.1:4174/?composition-preview' })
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

  if (phaseOne) {
    const until = async (expression, message) => {
      for (let attempt = 0; attempt < 75; attempt++) {
        const value = await evaluate(expression)
        if (value) return value
        await wait(100)
      }
      throw Error(message)
    }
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
        focus: svg.dataset.focus, controls: document.querySelector('.production-orchestra-map').querySelectorAll('button, h1, img, footer, aside').length };
    }`)
    for (const [width, height] of [[2520, 1080], [1920, 1080], [1440, 900], [1024, 768], [390, 844]]) {
      await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
      const sample = await until(`window.phaseOneFrame().viewport[2] === ${width - 1} && window.phaseOneFrame()`, 'Resize did not update debug bounds')
      const availableHeight = height - 52.8
      const expectedWidth = width <= height ? width : Math.min(width, availableHeight * 2.39)
      const expectedHeight = width <= height ? availableHeight : Math.min(availableHeight, Math.max(width / 2.39, availableHeight * .88))
      assert.deepEqual(sample.canvas, [0, 0, width, height])
      assert.ok(Math.abs(sample.virtual[2] - expectedWidth) < .01 && Math.abs(sample.virtual[3] - expectedHeight) < .01)
      const placeholders = await evaluate(`[...document.querySelectorAll('[data-placeholder]')].map(element => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return [x, y, width, height];
      })`)
      const [[ex, ey, ew], [px, py, pw, ph]] = placeholders
      const [vx, vy, vw, vh] = sample.virtual
      assert.ok(Math.abs(px) < .03 && Math.abs(pw - width) < .03 && Math.abs(py + ph - height) < .03 && Math.abs(py - vy - vh) < .03)
      assert.ok(width <= height ? Math.abs(ey - vy) < .03 : Math.abs(ex + ew - vx - vw) < .03)
      assert.equal(sample.controls, 0)
      const [x, y, w, h] = sample.selection
      const [sx, sy, sw, sh] = sample.safe
      assert.ok(Math.abs(sx + sw / 2 - width / 2) < .1)
      assert.ok(x >= sx - .1 && y >= sy - .1 && x + w <= sx + sw + .1 && y + h <= sy + sh + .1)
    }
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 768, deviceScaleFactor: 1, mobile: false })
    await until('window.phaseOneFrame().viewport[2] === 1023', 'Tablet frame unavailable')
    const pickHorn = () => evaluate(`(async () => {
      const { createOrchestraPositions } = await import('/src/features/orchestra-map/three/seating.ts');
      const { orchestraSceneConfig } = await import('/src/features/orchestra-map/config.ts');
      const { groupBounds, nodesForTarget } = await import('/src/features/orchestra-map/utils/composition.ts');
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
      }
    }
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
    const beforeCalibration = await evaluate('window.phaseOneFrame()')
    await press('c')
    await until("!document.querySelector('.map-camera-calibration').hidden", 'Calibration did not open')
    const point = { x: 512, y: 380 }
    await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 })
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 520, y: 384, button: 'left', buttons: 1 })
    await until(`window.phaseOneFrame().selection[0] > ${beforeCalibration.selection[0] + 7}`, 'The drag did not start')
    await evaluate(`document.querySelector('.production-orchestra-map__canvas canvas')
      .dispatchEvent(new PointerEvent('lostpointercapture', { bubbles: true, pointerId: 1 }))`)
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 532, y: 386, button: 'left', buttons: 1 })
    await until(`window.phaseOneFrame().selection[0] > ${beforeCalibration.selection[0] + 19}`, 'The same drag did not continue')
    await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 532, y: 386, button: 'left', clickCount: 1 })
    await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', ...point, deltaX: 0, deltaY: 100 })
    await wait(400)
    assert.equal(await evaluate('location.pathname'), '/brass/horn')
    const calibrated = await evaluate('window.phaseOneFrame()')
    assert.ok(calibrated.selection[2] < beforeCalibration.selection[2])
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
    await page.send('Page.reload')
    await until("Boolean(document.querySelector('.production-orchestra-map__canvas canvas'))", 'Reload did not restore the map')
    await press('d')
    const selection = `[...document.querySelectorAll('.production-orchestra-map__guides rect')].at(3)`
    await until(`(() => {
      const rect = ${selection};
      return ['x', 'y', 'width', 'height'].every((name, i) =>
        Math.abs(Number(rect.getAttribute(name)) - ${JSON.stringify(calibrated.selection)}[i]) < .02);
    })()`, 'Reloaded map did not use the saved configuration')
    await press('c')
    await until("!document.querySelector('.map-camera-calibration').hidden && document.querySelector('[data-camera-readout]').textContent.includes('modified')", 'Calibration did not reopen')
    assert.deepEqual(await evaluate("JSON.parse(localStorage.getItem('orchestra-atlas.camera-calibration.v1')).instruments.horn.landscape.content"), contentOverride)
    await press('r')
    await until(`['x', 'y', 'width', 'height'].every((name, i) =>
      Math.abs(Number(${selection}.getAttribute(name)) - ${JSON.stringify(beforeCalibration.selection)}[i]) < .02)`,
    'Reset did not restore the authored pose')
    await press('c')
    assert.ok(await evaluate("document.querySelector('.map-camera-calibration').hidden"))
    const pin = "document.querySelector('.map-content-actions button[aria-pressed]')"
    await until(`Boolean(${pin})`, 'Instrument pin action unavailable')
    await evaluate(`${pin}.click()`)
    await until(`${pin}.getAttribute('aria-pressed') === 'true'`, 'Instrument pin action did not update membership')
    await evaluate(`document.querySelector('.map-content-actions button[aria-label^="Explore"]').click()`)
    await until("location.pathname === '/brass/horn/explore' && Boolean(document.querySelector('.atlas-explore-back'))", 'Explore action did not open the inspector')
    await evaluate("document.querySelector('.atlas-explore-back').click()")
    await until("location.pathname === '/brass/horn'", 'Explore did not restore the map selection')
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
    const goTo = path => evaluate(`history.pushState(null, '', '${path}'); window.dispatchEvent(new PopStateEvent('popstate'))`)
    const contentSizing = title => until(`(() => {
      const section = document.querySelector('.map-composition-content');
      const heading = section?.querySelector('h1');
      if (heading?.textContent !== ${JSON.stringify(title)}) return null;
      return [parseFloat(getComputedStyle(heading).fontSize),
        section.querySelector('.circular-action').getBoundingClientRect().width];
    })()`, `Content sizing unavailable for ${title}`)
    let shared
    for (const [path, name] of [['/brass/horn', 'Horn'], ['/strings/cello', 'Cello'],
      ['/strings/viola', 'Viola'], ['/woodwinds/clarinet', 'Clarinet'], ['/strings', 'Strings']]) {
      await goTo(path)
      await wait(250)
      const sizes = await contentSizing(name)
      shared ??= sizes
      sizes.forEach((value, i) => assert.ok(Math.abs(value - shared[i]) < .02))
    }
    await page.send('Emulation.setDeviceMetricsOverride', { width: 360, height: 320, deviceScaleFactor: 1, mobile: false })
    await until("Number(document.querySelector('.production-orchestra-map__guides rect').getAttribute('width')) === 359", 'Narrow title viewport unavailable')
    await goTo('/brass/horn')
    const short = await contentSizing('Horn')
    await goTo('/percussion/unpitched-percussion')
    const long = await contentSizing('Unpitched percussions')
    assert.ok(long[0] < short[0] && long[0] >= 20, `Expected title reduction: short ${short}, long ${long}`)
    assert.equal(long[1], short[1])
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
  const { aspectRatio: ratio, maxLetterbox } = await evaluate("import('/src/features/atlas-composition/cinematic-viewport.ts').then(module => module.landscapeFramingDefaults)")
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
        const { createOrchestraPositions } = await import('/src/features/orchestra-map/three/seating.ts');
        const { orchestraSceneConfig } = await import('/src/features/orchestra-map/config.ts');
        const { groupBounds, nodesForTarget } = await import('/src/features/orchestra-map/utils/composition.ts');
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
