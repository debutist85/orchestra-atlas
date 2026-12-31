import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const files = 'reports/3d/toolchain/3d-optimization/derivatives/meshopt-flute'
const origin = 'http://127.0.0.1:4176'
const manifest = JSON.parse(await readFile(join(files, 'manifest.json')))
const routes = new Map()
const variants = {
  original: { filename: manifest.source, identity: manifest, suffix: 'flute.glb' },
  ...Object.fromEntries(Object.entries(manifest.candidates).map(([name, identity]) =>
    [name, { filename: join(files, name + '.glb'), identity, suffix: 'flute-' + name + '.meshopt.glb' }])),
}
for (const [name, { filename, identity, suffix }] of Object.entries(variants)) {
  const payload = await readFile(filename)
  assert.equal(payload.length, identity.bytes)
  assert.equal(createHash('sha256').update(payload).digest('hex'), identity.sha256)
  const route = '/__media/3d/flute/' + suffix
  const etag = '"' + identity.sha256 + '"'
  routes.set(route, { payload, etag })
  if (process.argv[2] === 'pins') {
    const path = 'reports/3d/meshopt/experiment-5.1-meshopt/pins-' + name + '.json'
    await writeFile(path, JSON.stringify({ targets: { 'woodwinds/flute': {
      instrument: 'flute', bytes: payload.length, sha256: identity.sha256, etag, url: origin + route,
    } } }, null, 2) + '\n')
  }
}

export function meshoptFixture(request, response, next) {
  const file = routes.get(request.url?.split('?')[0])
  if (!file) return next()
  response.writeHead(200, {
    'Content-Type': 'model/gltf-binary', 'Content-Length': file.payload.length,
    'Cache-Control': 'no-store', ETag: file.etag,
  }).end(request.method === 'HEAD' ? undefined : file.payload)
}
