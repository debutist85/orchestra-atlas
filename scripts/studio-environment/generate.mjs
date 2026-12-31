import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { brotliCompressSync, deflateSync, gzipSync } from 'node:zlib'

const formatsOnly = process.argv.includes('--formats')
const size = Number(process.argv.find(argument => argument.startsWith('--size='))?.split('=')[1] ?? 256)
if (![64, 128, 256].includes(size)) throw Error('Use --size=64, --size=128, or --size=256')
const positional = process.argv.slice(2).filter(argument => !argument.startsWith('--'))
const output = positional[0] ?? 'reports/3d/studio/experiment-2-studio'
const url = positional[1] ?? 'http://127.0.0.1:4178/scripts/studio-environment/generate.html'
const profile = await mkdtemp(join(tmpdir(), 'atlas-studio-bake-'))
const chrome = process.env.CHROME_BIN ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const browser = spawn(chrome, ['--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' })
const closed = once(browser, 'close')
let socket
try {
  let port
  for (let i = 0; i < 80 && !port; i++) {
    port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '')).split('\n')[0]
    if (!port) await wait(100)
  }
  if (!port) throw Error('Chrome did not expose CDP')
  const [page] = await fetch('http://127.0.0.1:' + port + '/json/list').then(response => response.json())
  socket = new WebSocket(page.webSocketDebuggerUrl)
  await once(socket, 'open')
  const requests = new Map()
  let serial = 0
  socket.addEventListener('message', ({ data }) => {
    const reply = JSON.parse(data)
    requests.get(reply.id)?.(reply)
  })
  async function send(method, params) {
    const id = ++serial
    let timer
    const reply = await new Promise((resolve, reject) => {
      requests.set(id, resolve)
      timer = setTimeout(() => reject(Error('CDP timeout: ' + method)), 20000)
      socket.send(JSON.stringify({ id, method, params }))
    }).finally(() => { clearTimeout(timer); requests.delete(id) })
    if (reply.error) throw Error(reply.error.message)
    return reply.result
  }
  const evaluate = async expression => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (result.exceptionDetails) throw Error(result.result.description)
    return result.result.value
  }
  await send('Page.navigate', { url })
  for (let i = 0; i < 100 && !await evaluate('typeof window.generateStudio === "function"'); i++) await wait(100)
  if (formatsOnly) {
    const rows = await evaluate('window.compareStudioFormats()')
    await writeFile(join(output, 'browser-formats.json'), JSON.stringify(rows, null, 2) + '\n')
    console.log(rows)
  } else {
    const metadata = await evaluate(`window.generateStudio(${size})`)
    if (!metadata.renderer || /swiftshader|software|llvmpipe/i.test(metadata.renderer)) throw Error('Bake requires hardware WebGL')
    const parts = []
    for (let offset = 0; offset < metadata.bytes; offset += 16384) {
      const data = await evaluate(`btoa(String.fromCharCode(...window.studioAtlas.subarray(${offset},${offset+16384})))`)
      parts.push(Buffer.from(data, 'base64'))
    }
    const raw = Buffer.concat(parts)
    if (metadata.cubeFaceSize !== size || metadata.width !== 3 * Math.max(size, 112) || raw.length !== metadata.width * metadata.height * 8) throw Error('Unexpected raw atlas size')
    await mkdir(output, { recursive: true })
    const formats = { raw, gzip: gzipSync(raw, { level: 9 }), deflate: deflateSync(raw, { level: 9 }), brotli: brotliCompressSync(raw) }
    const sha256 = value => createHash('sha256').update(value).digest('hex')
    await writeFile(join(output, 'studio-r186.rgba16f'), raw)
    await writeFile(join(output, 'studio-r186.rgba16f.gz'), formats.gzip)
    await writeFile(join(output, 'studio-r186.rgba16f.deflate'), formats.deflate)
    await writeFile(join(output, 'studio-r186.rgba16f.br'), formats.brotli)
    await writeFile(join(output, 'studio-metadata.json'), JSON.stringify({ ...metadata,
      formats: Object.fromEntries(Object.entries(formats).map(([name, value]) => [name, { size: value.length, sha256: sha256(value) }])) }, null, 2) + '\n')
    console.log(metadata)
  }
} finally {
  socket?.close()
  browser.kill()
  await closed
  await rm(profile, { recursive: true, force: true })
}
