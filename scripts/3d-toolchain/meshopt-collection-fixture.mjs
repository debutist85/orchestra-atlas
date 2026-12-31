import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'

const { assets, variants } = JSON.parse(await readFile('reports/3d/meshopt/experiment-5.3-meshopt/collection.json'))
const routes = new Map()
async function add(assetPath, file, bytes, sha256) {
  const payload = await readFile(file)
  assert.equal(payload.length, bytes)
  assert.equal(createHash('sha256').update(payload).digest('hex'), sha256)
  routes.set('/__media/' + assetPath, { payload, etag: '"' + sha256 + '"' })
}
for (const asset of assets) {
  await add(asset.path, asset.local, asset.sourceBytes, asset.sourceSha256)
  if (asset.derivative) await add(variants[asset.path], asset.derivative.file, asset.derivative.bytes, asset.derivative.sha256)
}
export function collectionFixture(request, response, next) {
  const file = routes.get(request.url?.split('?')[0])
  if (!file) return next()
  response.writeHead(200, {
    'Content-Type': 'model/gltf-binary', 'Content-Length': file.payload.length,
    'Cache-Control': 'no-store', ETag: file.etag,
  }).end(request.method === 'HEAD' ? undefined : file.payload)
}
