import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { acquireProtectedModel } from '../../src/lib/model-inspector/experimental-asset-delivery.ts'
import { encryptHorn, readPinnedHorn } from './encrypt.mjs'
import { objectKey, prefix, sha256, version } from './horn.mjs'
import { deliver } from './worker.mjs'

const input = await readPinnedHorn()
const key = randomBytes(32)
const { encrypted, manifest } = await encryptHorn(input, key)
const repeat = await encryptHorn(input, key)
assert.notEqual(manifest.ciphertext.sha256, repeat.manifest.ciphertext.sha256)
assert.notEqual(encrypted.subarray(0, 4).toString(), 'glTF')

const testOrigin = 'https://test.atlas.invalid'
const workerOrigin = 'https://worker.atlas.invalid'
let reads = 0
const env = {
  ALLOWED_ORIGIN: testOrigin,
  ATLAS_TOKEN_SECRET: randomBytes(32).toString('base64'),
  ATLAS_HORN_KEY: key.toString('base64'),
  PROTECTED_ASSETS: { async get(name) {
    reads++
    const bytes = new Map([[objectKey.b, input], [objectKey.c, encrypted]]).get(name)
    assert(bytes, 'Worker must never query unlisted object keys')
    return { body: bytes, size: bytes.length, httpEtag: '"fixture"' }
  } },
}
const now = 1_800_000_000
const identity = variant => workerOrigin + prefix + variant + '/' + version + '.meshopt.glb'
const session = variant => workerOrigin + prefix + variant + '/session'
const request = (url, method, headers = {}, time = now, bindings = env) =>
  deliver(new Request(url, { method, headers: { Origin: testOrigin, ...headers } }), bindings, time)

assert.equal((await request(session('b'), 'POST', {}, now, { ...env, ASSET_VARIANT: 'c' })).status, 404)
assert.equal((await request(identity('b'), 'GET')).status, 401)
assert.equal((await request(identity('b'), 'DELETE')).status, 405)
assert.equal((await request(workerOrigin + prefix + 'b/assets/archive/source.blend', 'GET')).status, 404)
assert.equal((await request(identity('b') + '?key=archive', 'GET')).status, 404)
assert.equal((await request(session('b'), 'POST', { Origin: 'https://unrelated.invalid' })).status, 403)
assert.equal((await request(session('b'), 'POST', {}, now, {
  ...env, ASSET_RATE_LIMIT: { limit: async () => ({ success: false }) },
})).status, 429)
const options = await request(identity('b'), 'OPTIONS', {
  'Access-Control-Request-Method': 'GET', 'Access-Control-Request-Headers': 'authorization',
})
assert.equal(options.status, 204)
assert.equal(options.headers.get('Access-Control-Allow-Origin'), testOrigin)
assert.equal(options.headers.get('Access-Control-Allow-Headers'), 'Authorization')
const { token, key: unexpectedKey } = await (await request(session('b'), 'POST')).json()
assert.equal(unexpectedKey, undefined)
const auth = value => ({ Authorization: 'Bearer ' + value })
assert.equal((await request(identity('b'), 'GET', auth(token), now + 120)).status, 401)
assert.equal((await request(identity('c'), 'GET', auth(token))).status, 401)
const lastCharacter = token.at(-1)
assert.equal((await request(identity('b'), 'GET', auth(token.slice(0, -1) + (lastCharacter === 'A' ? 'E' : 'A')))).status, 401)
assert.equal(reads, 0)
assert.equal((await request(session('c'), 'POST', {}, now, { ...env, ATLAS_HORN_KEY: '' })).status, 503)

globalThis.window = { location: new URL(testOrigin) }
let failure
let refreshed = 0
const fetchBefore = globalThis.fetch
try {
  globalThis.fetch = async (url, options) => {
    const headers = { ...options.headers }
    if (failure === 'expired' && options.method !== 'POST' && !refreshed++) return new Response(null, { status: 401 })
    if (failure === 'session' && options.method === 'POST') return new Response(null, { status: 503 })
    const response = await request(String(url), options.method ?? 'GET', headers)
    if (failure === 'key' && options.method === 'POST') {
      const sessionBody = await response.json()
      return Response.json({ ...sessionBody, key: undefined })
    }
    if (failure === 'ciphertext' && options.method !== 'POST') {
      const bytes = new Uint8Array(await response.arrayBuffer())
      bytes[bytes.length - 1] ^= 1
      return new Response(bytes)
    }
    return response
  }
  for (const variant of ['b', 'c']) {
    failure = 'expired'
    refreshed = 0
    const bytes = await acquireProtectedModel(identity(variant), new URL(prefix + variant + '/', workerOrigin).href)
    assert.equal(refreshed, 2)
    assert.equal(createHash('sha256').update(Buffer.from(bytes)).digest('hex'), sha256)
  }
  const encryptedModel = () => acquireProtectedModel(identity('c'), new URL(prefix + 'c/', workerOrigin).href)
  failure = 'ciphertext'
  await assert.rejects(encryptedModel(), { name: 'OperationError' })
  failure = 'session'
  await assert.rejects(encryptedModel(), /session failed: 503/)
  failure = 'key'
  await assert.rejects(encryptedModel(), /Missing instrument key/)
  failure = undefined
  assert.deepEqual(Buffer.from(await encryptedModel()), input)
} finally {
  globalThis.fetch = fetchBefore
  delete globalThis.window
}
console.log('Passed pinned round-trip, IV uniqueness, origin, methods, preflight, path allowlist, token expiry/scope/integrity, optional limiter, bounded refresh, ciphertext integrity, session/key failures and retry.')
