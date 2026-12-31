import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { parseContainer, sha256 } from '../lib/gltf-inventory.mjs'
import { finalTextureTrial, imageBytes, output as trialOutput, pixels, readJson } from './texture-consolidate.mjs'

const origins = { baseline: 'http://127.0.0.1:4176', candidate: 'http://127.0.0.1:4177' }
const debranding = process.env.ATLAS_DEBRANDING_VISUAL === '1'
const output = debranding ? 'reports/3d/debranding/instrument-debranding' : trialOutput
const targets = debranding ? {
  trombone: ['brass/trombone', ['Bell', 'Mouthpiece', 'Slide braces']],
  piano: ['other/piano', ['Keyboard', 'Pedals']],
} : finalTextureTrial ? {
  tuba: ['brass/tuba', ['Bell', 'Mouthpiece', 'Valves']],
  'snare-drum': ['percussion/unpitched-percussion', ['Snare strainer', 'Batter head']],
  timpani: ['percussion/timpani', ['Pedal', 'Head']],
} : { bassoon: ['woodwinds/bassoon', ['Bocal', 'Keys']], trombone: ['brass/trombone', ['Bell', 'Mouthpiece', 'Slide braces']] }
const probe = await readFile(new URL('./texture-consolidation-browser.js', import.meta.url), 'utf8')
const rows = debranding ? [] : await readJson(output + '/manifest.json')
const trombone = rows.find(row => row.id === 'trombone')
const indices = trombone?.parameters.pairs.map(row => trombone.imageMap[row.ormImage])
let expected
if (trombone) {
  const packed = parseContainer(await readFile(trombone.candidate), 'glb')
  expected = await Promise.all(indices.map(async index => [index, sha256((await pixels(imageBytes(packed, index))).data)]))
  await writeFile(output + '/packed-browser-pins.json', JSON.stringify(expected) + '\n')
}
await mkdir(output + '/chromium', { recursive: true })
const profile = await mkdtemp(join(tmpdir(), 'atlas-texture-visual-'))
const browser = spawn(process.env.CHROME_BIN ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' })
let socket
try {
  let port
  for (let i = 0; i < 80 && !port; i++) {
    await sleep(100)
    port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '')).split('\n')[0]
  }
  assert(port, 'Chromium did not start')
  const [page] = await fetch('http://127.0.0.1:' + port + '/json/list').then(response => response.json())
  socket = new WebSocket(page.webSocketDebuggerUrl)
  await once(socket, 'open')
  const pending = new Map()
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data)
    pending.get(message.id)?.(message)
  })
  let sequence = 0
  async function send(method, params = {}) {
    const id = ++sequence
    let timer
    const reply = await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(Error(method + ' timeout')), 15000)
      pending.set(id, resolve)
      socket.send(JSON.stringify({ id, method, params }))
    }).finally(() => { pending.delete(id); clearTimeout(timer) })
    if (reply.error) throw Error(reply.error.message)
    return reply.result
  }
  async function evaluate(expression) {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? expression)
    return r.result.value
  }
  await send('Page.enable')
  await send('Page.bringToFront')
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false })
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  const results = []
  for (const [id, [route, hotspots]] of Object.entries(targets)) {
    for (const [variant, origin] of Object.entries(origins)) {
      const previous = await evaluate('performance.timeOrigin')
      await send('Page.navigate', { url: origin + '/' + route + (debranding ? '?debranding-view' : '') })
      let ready
      for (let i = 0; i < 80 && !ready; i++) {
        await sleep(100)
        ready = await evaluate(`performance.timeOrigin !== ${previous} && !!window.atlasModelBenchmark`).catch(() => false)
      }
      assert(ready, 'Browser instrumentation unavailable')
      await evaluate(probe)
      const result = await evaluate('atlasTextureReview.enter()')
      const capture = async view => {
        const { data } = await send('Page.captureScreenshot', { format: 'png' })
        await writeFile(`${output}/chromium/${id}-${variant}-${view}.png`, Buffer.from(data, 'base64'))
      }
      await capture('overview')
      for (const name of hotspots) {
        await evaluate(`atlasTextureReview.hotspot(${JSON.stringify(name)})`)
        await capture(name.toLowerCase().replaceAll(' ', '-'))
        for (const type of ['keyDown', 'keyUp']) {
          await send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
        }
        await evaluate('atlasTextureReview.waitOverview()')
      }
      // OrbitControls has no positive minimum distance. Use a fixed ~3×
      // close-up that retains visible surfaces without crossing the model.
      await evaluate('atlasTextureReview.wheel(-2100); atlasTextureReview.settle(950)')
      await capture('close-zoom')
      await evaluate('atlasTextureReview.rotate(38); atlasTextureReview.settle(1550)')
      await capture('rotated-close-zoom')
      if (id === 'timpani') {
        await evaluate('atlasTextureReview.rotate(0, -85); atlasTextureReview.settle(1550)')
        await capture('underside')
      }
      if (debranding && await evaluate('!!window.atlasDebrandingView')) {
        for (const part of id === 'trombone' ? ['badge'] : ['keyboard', 'side']) {
          for (const [view, angle] of [['face', 0], ['angled', 0.26]]) {
            const facing = part === 'badge' ? angle : Math.PI + angle
            await evaluate(`atlasDebrandingView(${JSON.stringify(part)}, ${facing}); atlasTextureReview.settle(450)`)
            await capture(`brand-${part}-${view}`)
          }
        }
      }
      let channels
      if (variant === 'candidate' && id === 'trombone' && trombone) {
        channels = await evaluate(`atlasTextureReview.packedHashes(${JSON.stringify(trombone.route)}, ${JSON.stringify(indices)})`)
        assert.deepEqual(channels, expected, 'Browser decoded packed channels differ')
      }
      results.push({ id, variant, model: result.trial.modelUrl, hotspots, channels, disposed: await evaluate('atlasTextureReview.exit()') })
      console.log(id, variant, 'captured')
    }
  }
  await writeFile(output + '/chromium-visual.json', JSON.stringify(results, null, 2) + '\n')
} finally {
  socket?.close()
  const ended = once(browser, 'close')
  browser.kill()
  await ended
  await rm(profile, { recursive: true, force: true })
}
