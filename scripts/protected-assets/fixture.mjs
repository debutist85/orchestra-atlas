import { randomBytes } from 'node:crypto'
import { Readable } from 'node:stream'
import { writeFile } from 'node:fs/promises'
import { encryptHorn, readPinnedHorn } from './encrypt.mjs'
import { deliver } from './worker.mjs'
import { objectKey, prefix, publicPath, sha256 } from './horn.mjs'

export async function makeFixture(variant, origin, allowedOrigin = origin) {
  if (!['a', 'b', 'c'].includes(variant)) throw new Error('Expected asset-delivery variant a, b or c')
  const horn = await readPinnedHorn()
  const key = randomBytes(32)
  const cipher = variant === 'c' ? await encryptHorn(horn, key) : undefined
  if (cipher && process.env.ATLAS_ASSET_DELIVERY_MANIFEST) {
    await writeFile(process.env.ATLAS_ASSET_DELIVERY_MANIFEST, JSON.stringify(cipher.manifest, null, 2) + '\n')
  }
  const bytes = cipher?.encrypted ?? horn
  const hash = cipher?.manifest.ciphertext.sha256 ?? sha256
  const env = {
    ALLOWED_ORIGIN: allowedOrigin,
    ATLAS_TOKEN_SECRET: randomBytes(32).toString('base64'),
    ATLAS_HORN_KEY: key.toString('base64'),
    PROTECTED_ASSETS: {
      async get(name) {
        if (name !== objectKey[variant]) return null
        return { body: bytes, size: bytes.length, httpEtag: '"' + hash + '"' }
      },
    },
  }
  return async (request, response, next) => {
    const url = new URL(request.url, origin)
    if (url.pathname === publicPath) {
      if (variant !== 'a' || request.method !== 'GET') return response.writeHead(404).end()
      response.writeHead(200, {
        'Content-Type': 'model/gltf-binary', 'Content-Length': horn.length,
        'Cache-Control': 'public, max-age=300, must-revalidate', ETag: '"' + sha256 + '"',
      }).end(horn)
      return
    }
    if (!url.pathname.startsWith(prefix)) return next()
    try {
      if (!url.pathname.startsWith(prefix + variant + '/')) return response.writeHead(404).end()
      const result = await deliver(new Request(url, { method: request.method, headers: request.headers }), env)
      response.writeHead(result.status, Object.fromEntries(result.headers))
      if (result.body) Readable.fromWeb(result.body).pipe(response)
      else response.end()
    } catch (error) {
      next(error)
    }
  }
}
