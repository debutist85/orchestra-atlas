import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { sha256 } from '../lib/gltf-inventory.mjs'
import { deliver } from './worker.mjs'

const manifest = 'reports/3d/publication/stage-7.2-publication-readiness/publication-v2.json'
const publication = async () => JSON.parse(await readFile(manifest, 'utf8'))
const verified = async (path, pin) => {
  const bytes = await readFile(path)
  assert.equal(bytes.length, pin.bytes)
  assert.equal(sha256(bytes), pin.sha256)
  return bytes
}

export async function makePublicCollectionFixture() {
  const { assets } = await publication()
  const files = new Map()
  for (const asset of assets.filter(row => row.delivery === 'public')) {
    files.set('/__media/' + asset.route, {
      bytes: await verified(asset.file, asset.plaintext), type: 'model/gltf-binary', etag: asset.plaintext.sha256,
    })
  }
  return (request, response, next) => {
    const file = files.get(request.url)
    if (!file) return next()
    response.writeHead(200, {
      'Content-Type': file.type, 'Content-Length': file.bytes.length, 'Cache-Control': 'no-store', ETag: '"' + file.etag + '"',
    }).end(request.method === 'HEAD' ? undefined : file.bytes)
  }
}

export async function makeProtectedCollectionFixture(directory, origin) {
  const { assets } = await publication()
  const objects = new Map()
  const secrets = JSON.parse(await readFile(join(directory, 'worker-secrets-v2.json'), 'utf8'))
  for (const row of assets.filter(row => row.packageFile)) {
    objects.set(row.objectKey, { bytes: await verified(join(directory, row.packageFile), row.ciphertext), sha: row.ciphertext.sha256 })
  }
  const reads = []
  const env = {
    ...secrets, ALLOWED_ORIGIN: origin, ASSET_VARIANT: 'c',
    ATLAS_TOKEN_SECRET: randomBytes(32).toString('base64'),
    PROTECTED_ASSETS: { async get(key) {
      reads.push(key)
      const object = objects.get(key)
      if (!object) return null
      return { body: object.bytes, size: object.bytes.length, httpEtag: '"' + object.sha + '"' }
    } },
  }
  return {
    reads,
    fetch: (request, now) => deliver(request, env, now),
    middleware: async (request, response) => {
      try {
        const url = new URL(request.url, 'http://' + request.headers.host)
        const result = await deliver(new Request(url, { method: request.method, headers: request.headers }), env)
        response.writeHead(result.status, Object.fromEntries(result.headers))
        if (result.body) Readable.fromWeb(result.body).pipe(response)
        else response.end()
      } catch {
        if (!response.headersSent) response.writeHead(500).end()
        else response.destroy()
      }
    },
  }
}
