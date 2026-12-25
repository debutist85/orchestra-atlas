import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'

/** Run via composition-browser.mjs --stage-65-inspector against published-model dev preview. */
export async function verifyInspectorCompositionBrowser({ page, evaluate, until, wait }) {
  const origin = process.env.ATLAS_PREVIEW_URL ?? 'http://127.0.0.1:4174'
  const output = process.env.ATLAS_INSPECTOR_CAPTURES
  const samples = []
  const paths = process.env.ATLAS_INSPECTOR_PRIORITY_ONLY ? ['strings/violin', 'brass/trombone'] : ['strings/violin', 'strings/contrabass', 'woodwinds/clarinet', 'woodwinds/flute',
    'woodwinds/bassoon', 'brass/trombone', 'brass/horn', 'percussion/timpani', 'other/harp', 'other/piano']
  const resize = (width, height, dpr = 1) => page.send('Emulation.setDeviceMetricsOverride', {
    width, height, deviceScaleFactor: dpr, mobile: false,
  })
  let activePath = ''
  const navigate = async path => {
    activePath = path.split('?')[0]
    await page.send('Page.navigate', { url: origin + path })
    await until(`location.pathname === ${JSON.stringify(activePath)} && document.readyState !== 'loading'`, `Navigation did not settle for ${activePath}`)
  }
  const capture = async name => {
    if (!output) return
    const response = await page.send('Page.captureScreenshot', { format: 'png' })
    await writeFile(output + '/' + name + '.png', Buffer.from(response.result.data, 'base64'))
  }
  if (output) await mkdir(output, { recursive: true })
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.compositionFrames = [];
    window.modelFetches = [];
    const fetchResource = window.fetch;
    window.fetch = (input, init) => {
      const url = new URL(input instanceof Request ? input.url : input, location.href);
      if (url.pathname.endsWith('.glb')) modelFetches.push(url.pathname);
      return fetchResource(input, init);
    };
    addEventListener('message', event => {
      if (event.origin === location.origin && event.data?.type === 'atlas-inspector-frame') window.compositionFrames.push(event.data.frame);
    });
  ` })
  const frame = (width, height) => until(`location.pathname === ${JSON.stringify(activePath)} && window.compositionFrames?.findLast(frame =>
    frame.geometry.overview?.width === ${width} && frame.geometry.overview?.height === ${height})`,
  `Settled geometry missing for ${width} × ${height}`)
  function verifyGeometry(report, width, height) {
    const { geometry, caption, captionFrame } = report
    const overview = geometry.overview
    const { frame, bounds, playback } = overview
    assert.ok(geometry.overviewReady && geometry.firstFrame)
    assert.equal(overview.profile, width < height ? 'portrait' : 'landscape')
    assert.ok(Math.abs(frame.top * 2 + frame.height - height) < .01)
    assert.ok(Math.abs(frame.left * 2 + frame.width - width) < .01)
    assert.ok(frame.top >= playback - .01)
    for (const [start, extent] of [['left', 'width'], ['top', 'height']]) {
      assert.ok(Math.abs(bounds[start] + bounds[extent] / 2 - frame[start] - frame[extent] / 2) < 0.01)
      assert.ok(bounds[extent] <= frame[extent] * .94 + .01)
    }
    if (overview.composition.caption) {
      const [x, y] = overview.composition.caption.position
      assert.ok(Math.abs(caption.left - (captionFrame.left + captionFrame.width * x)) < .01)
      assert.ok(Math.abs(caption.top - (captionFrame.top + captionFrame.height * y)) < .01)
    }
    return { preparationMs: overview.preparationMs, fitMs: overview.fitMs, rot: overview.composition.model.rotation,
      occupancy: [bounds.width / frame.width, bounds.height / frame.height].map(n => Math.round(n * 100)) }
  }
  for (const path of paths) {
    const id = path.split('/').at(-1)
    for (const [width, height] of [[1440, 900], [390, 844]]) {
      await resize(width, height)
      await navigate('/' + path + '/explore?inspector-composition-preview')
      const report = await frame(width, height)
      const requests = await evaluate('window.modelFetches')
      assert.ok(requests.some(path => path.includes('/__media/3d/')), `Expected a published model request, got ${JSON.stringify(requests)}`)
      samples.push({ id, width, height, ...verifyGeometry(report, width, height) })
      if (output) {
        await wait(250)
        await capture(id + '-' + width)
      }
    }
  }

  if (output) await writeFile(output + '/measurements.json', JSON.stringify(samples, null, 2) + '\n')

  await resize(1440, 900)
  await navigate('/brass/trombone/explore?inspector-composition-preview')
  await frame(1440, 900)
  await evaluate(`window.inspectorCanvas65 = document.querySelector('.instrument-explore canvas');
    window.playback65 = document.querySelector('.atlas-transport'); void 0`)
  for (const [width, height, dpr] of [[1024, 768, 1], [844, 390, 1], [390, 844, 2], [390, 740, 2], [320, 568, 2]]) {
    await resize(width, height, dpr)
    const report = await frame(width, height)
    samples.push({ id: 'trombone', width, height, ...verifyGeometry(report, width, height) })
    assert.deepEqual(await evaluate(`[window.inspectorCanvas65 === document.querySelector('.instrument-explore canvas'),
      inspectorCanvas65.clientWidth, inspectorCanvas65.clientHeight, window.playback65 === document.querySelector('.atlas-transport')]`), [true, width, height, true])
  }
  const captionRect = `document.querySelector('[data-caption-mode="explore"]').getBoundingClientRect().toJSON()`
  const originalCaption = await evaluate(captionRect)
  const before = await evaluate('window.compositionFrames.at(-1).geometry.overview.revision')
  await evaluate(`document.querySelector('button[aria-label="Read about Trombone"]').click()`)
  await until(`Boolean(document.querySelector('[role="dialog"]'))`, 'Information overlay did not open')
  assert.deepEqual(await evaluate(captionRect), originalCaption)
  assert.equal(await evaluate('window.compositionFrames.at(-1).geometry.overview.revision'), before)
  assert.equal(await evaluate("window.inspectorCanvas65 === document.querySelector('.instrument-explore canvas')"), true)
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape' })
  await until(`!document.querySelector('[role="dialog"]')`, 'Information overlay did not close')
  for (const [type, x, y, extra] of [
    ['mousePressed', 285, 290, { button: 'left', clickCount: 1 }],
    ['mouseMoved', 186, 316, { buttons: 1 }],
    ['mouseMoved', 120, 330, { buttons: 1 }],
    ['mouseReleased', 120, 330, { button: 'left', clickCount: 1 }],
    ['mouseWheel', 285, 290, { deltaX: 0, deltaY: -120 }],
  ]) await page.send('Input.dispatchMouseEvent', { type, x, y, ...extra })
  await wait(650)
  assert.deepEqual(await evaluate(captionRect), originalCaption)
  assert.equal(await evaluate('window.compositionFrames.at(-1).geometry.overview.revision'), before)

  await resize(1550, 970)
  await navigate('/?composition-editor=inspector')
  const editor = '.composition-editor'
  const iframe = `document.querySelector('.composition-preview-frame iframe')`
  const button = name => evaluate(`[...document.querySelectorAll('${editor} button')].find(button => button.textContent === ${JSON.stringify(name)}).click()`)
  const select = (name, value) => evaluate(`(() => {
    const input = [...document.querySelectorAll('${editor} select')].find(input => input.closest('label').textContent.startsWith(${JSON.stringify(name)}));
    input.value = ${JSON.stringify(value)};
    input.dispatchEvent(new Event('change', { bubbles: true }));
  })()`)
  await until(`document.querySelector('${editor}')?.textContent.includes('Camera distance')`, 'Inspector editor diagnostics did not load')
  await select('Instrument', await evaluate(`[...document.querySelectorAll('${editor} select option')].find(option => option.textContent === 'Trombone').value`))
  await until(`${iframe}?.contentWindow.location.pathname.includes('trombone') && document.querySelector('${editor}')?.textContent.includes('Camera distance')`, 'Editor did not switch instrument')
  await select('Edit profile', 'portrait')
  await until(`window.compositionFrames?.some(item => item.geometry.overview.width === 390)`, 'Editor did not switch portrait profile')
  await evaluate(`window.calibrationCanvas = ${iframe}.contentDocument.querySelector('.instrument-explore canvas'); void 0`)
  const beforeEdit = await evaluate('window.compositionFrames.at(-1).geometry.overview')
  const center = await evaluate(`${iframe}.getBoundingClientRect().toJSON()`)
  const position = { x: center.left + center.width / 2, y: center.top + center.height / 2 }
  await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...position, button: 'left', clickCount: 1 })
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: position.x + 22, y: position.y + 18, buttons: 1 })
  await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: position.x + 22, y: position.y + 18, button: 'left', clickCount: 1 })
  await until(`JSON.parse(localStorage.getItem('atlas.inspector-composition-editor.v1')).draft.trombone.portrait.model.rotation.some((angle, axis) => angle !== ${JSON.stringify(beforeEdit.composition.model.rotation)}[axis])`, 'Preview drag did not save the authored pose')
  assert.equal(await evaluate('window.compositionFrames.at(-1).geometry.overview.revision'), beforeEdit.revision)
  assert.equal(await evaluate(`window.calibrationCanvas === ${iframe}.contentDocument.querySelector('.instrument-explore canvas')`), true)
  const beforeCaption = await evaluate('window.compositionFrames.at(-1)')
  await select('Preview drag', 'caption')
  const target = await until(`document.querySelector('.composition-inspector-drag')?.getBoundingClientRect().toJSON()`, 'Caption drag surface did not mount')
  const caption = { x: target.left + target.width / 2, y: target.top + target.height / 2 }
  await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...caption, button: 'left', clickCount: 1 })
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: caption.x + 16, y: caption.y + 24, buttons: 1 })
  await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: caption.x + 16, y: caption.y + 24, button: 'left', clickCount: 1 })
  await until(`window.compositionFrames.at(-1).caption.top !== ${beforeCaption.caption.top}`, 'Caption drag did not update the Inspector position')
  await until(`(() => {
    const preview = ${iframe}
    const caption = preview.contentDocument.querySelector('[data-caption-mode="explore"]')
    return caption && preview.contentWindow.getComputedStyle(caption).outlineStyle === 'solid'
      && !document.querySelector('.composition-preview-guides [data-caption-outline]')
  })()`, 'The caption outline should be attached to the preview caption')
  assert.equal(await evaluate('window.compositionFrames.at(-1).geometry.overview.revision'), beforeCaption.geometry.overview.revision)
  const beforePosition = await evaluate('window.compositionFrames.at(-1)')
  await evaluate(`(() => {
    const input = [...document.querySelectorAll('${editor} label')].find(label => label.textContent.startsWith('Model Y offset')).querySelector('input')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '-0.08')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })()`)
  await until(`window.compositionFrames.at(-1).geometry.overview.composition.model.position?.[1] === -.08`, 'Numeric model position did not apply')
  const afterPosition = await evaluate('window.compositionFrames.at(-1)')
  for (const extent of ['width', 'height']) {
    assert.equal(afterPosition.geometry.overview.bounds[extent], beforePosition.geometry.overview.bounds[extent])
  }
  for (const edge of ['left', 'top', 'width', 'height']) {
    assert.ok(Math.abs(afterPosition.caption[edge] - beforePosition.caption[edge]) < .02)
  }
  assert.deepEqual(afterPosition.geometry.overview.composition.model.rotation, beforePosition.geometry.overview.composition.model.rotation)
  assert.equal(afterPosition.geometry.overview.composition.model.scale, beforePosition.geometry.overview.composition.model.scale)
  assert.equal(afterPosition.geometry.overview.revision, beforePosition.geometry.overview.revision)
  await capture('editor-trombone-positioned')
  await capture('editor-trombone')
  const nav = await evaluate(`localStorage.getItem('atlas.composition-editor.v1')`)
  await button('Save Settings')
  const saved = await evaluate(`JSON.parse(localStorage.getItem('atlas.inspector-composition-editor.v1')).saved.trombone.portrait`)
  assert.notDeepEqual(saved.model.rotation, [0, 0, -42])
  assert.notDeepEqual(saved.caption.position, [.43, .17])
  assert.equal(await evaluate(`localStorage.getItem('atlas.composition-editor.v1')`), nav)
  await select('Preview drag', 'explore')
  const revision = await evaluate('window.compositionFrames.at(-1).geometry.overview.revision')
  await button('Return to authored overview')
  await until(`window.compositionFrames.at(-1).geometry.overview.revision > ${revision}`, 'Editor reset did not restore the authored overview')
  await button('Reset to default')
  await until(`window.compositionFrames.at(-1).geometry.overview.composition.model.rotation.every(angle => angle === 0)`, 'Editor did not reset to baseline')
  await button('Reset to saved')
  await until(`JSON.stringify(window.compositionFrames.at(-1).geometry.overview.composition) === ${JSON.stringify(JSON.stringify(saved))}`, 'Editor did not restore the saved draft')
  await navigate('/?composition-editor=inspector')
  await until(`document.querySelector('${editor}')?.textContent.includes('Camera distance')`, 'Inspector editor did not reload')
  await select('Instrument', await evaluate(`[...document.querySelectorAll('${editor} select option')].find(option => option.textContent === 'Trombone').value`))
  await select('Edit profile', 'portrait')
  await until(`JSON.stringify(window.compositionFrames.at(-1)?.geometry.overview.composition) === ${JSON.stringify(JSON.stringify(saved))}`, 'Saved Inspector composition did not survive reload')
  if (output) await writeFile(output + '/measurements.json', JSON.stringify(samples, null, 2) + '\n')
  console.log(JSON.stringify(samples))
  console.log('Published model overview, responsive framing, caption stability, preview editing and independent persistence passed.')
}
