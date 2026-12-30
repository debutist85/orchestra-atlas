import assert from 'node:assert/strict'
import { createHash, webcrypto } from 'node:crypto'
import { prefix, sha256, size, version } from './horn.mjs'

const worker = 'https://orchestra-atlas-protected.debutist85.workers.dev'
const origin = 'https://orchestra-atlas.vercel.app'
const endpoint = worker + prefix + 'c/'
const asset = endpoint + version + '.meshopt.glb'

function probe(url, { method = 'GET', headers = {} } = {}) {
  return fetch(url, { method, headers: { Origin: origin, ...headers }, redirect: 'error',
    signal: AbortSignal.timeout(15_000) })
}

assert.equal((await probe(worker + prefix + 'b/session', { method: 'POST' })).status, 404)
assert.equal((await probe(asset)).status, 401)
assert.equal((await probe(asset + '?key=archive')).status, 404)
assert.equal((await probe(asset, { headers: { Origin: 'https://invalid.example' } })).status, 403)

const preflight = await probe(asset, { method: 'OPTIONS', headers: {
  'Access-Control-Request-Method': 'GET', 'Access-Control-Request-Headers': 'authorization',
} })
assert.equal(preflight.status, 204)
assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), origin)

const session = await probe(endpoint + 'session', { method: 'POST' })
assert.equal(session.status, 200)
assert.match(session.headers.get('Cache-Control') ?? '', /no-store/)
const { token, key } = await session.json()
assert.equal(typeof token, 'string')
assert.equal(typeof key, 'string')
const response = await probe(asset, { headers: { Authorization: 'Bearer ' + token } })
assert.equal(response.status, 200)
assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin)
assert.match(response.headers.get('Cache-Control') ?? '', /no-store/)
assert.equal(response.headers.get('Content-Type'), 'application/octet-stream')
const envelope = Buffer.from(await response.arrayBuffer())
assert.equal(envelope.length, size + 32)
assert.equal(envelope.subarray(0, 4).toString(), 'OA55')
const cryptoKey = await webcrypto.subtle.importKey('raw', Buffer.from(key, 'base64'), 'AES-GCM', false, ['decrypt'])
const plaintext = await webcrypto.subtle.decrypt({
  name: 'AES-GCM', iv: envelope.subarray(4, 16), additionalData: envelope.subarray(0, 16),
}, cryptoKey, envelope.subarray(16))
assert.equal(createHash('sha256').update(Buffer.from(plaintext)).digest('hex'), sha256)
console.log('Live Worker authorization, CORS preflight, private cache policy and exact Horn plaintext verified.')
