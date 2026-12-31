import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { acquireProtectedModel } from '../../src/lib/model-inspector/experimental-asset-delivery.ts'
import { sha256 } from '../lib/gltf-inventory.mjs'
import { makeProtectedCollectionFixture } from './final-fixture.mjs'

const directory = process.argv[2]
assert(directory, 'Supply the private package directory')
const origin = 'http://127.0.0.1:4176', worker = 'http://127.0.0.1:4177/'
const now = 1_800_000_000
const publicationPath = 'reports/3d/publication/stage-7.2-publication-readiness/publication-v2.json'
const priorPath = 'reports/3d/publication/stage-7.1-final-asset-packaging/publication-v1.json'
const { assets } = JSON.parse(await readFile(publicationPath))
const prior = JSON.parse(await readFile(priorPath))
const routes = JSON.parse(await readFile(new URL('./collection-routes-v2.json', import.meta.url)))
const allowlist = JSON.parse(await readFile(new URL('./collection-allowlist-v2.json', import.meta.url)))
assert.deepEqual(routes, Object.fromEntries(assets.map(row => [
  row.cataloguePath, { delivery: row.delivery, path: row.route },
])))
assert.deepEqual(allowlist, Object.fromEntries(assets.filter(row => row.packageFile).map(row => [
  row.id, { object: row.objectKey, bytes: row.ciphertext.bytes },
])))
assert.equal(assets.filter(row => row.delivery === 'public').length, 6)
assert.equal(assets.filter(row => row.delivery === 'protected').length, 10)
assert.equal(assets.flatMap(row => row.identities).length, 17)
assert(assets.some(row => row.identities.join(',') === 'violin,viola'))
const piano = assets.find(row => row.identities.includes('piano'))
assert(piano.attributionFile && !piano.packageFile && piano.delivery === 'public')
const previousTrombone = prior.assets.find(row => row.identities.includes('trombone'))
assert(!Object.hasOwn(allowlist, previousTrombone.id))
for (const row of assets.filter(asset => !asset.identities.some(id => ['piano', 'trombone'].includes(id)))) {
  const historical = prior.assets.find(priorAsset => priorAsset.cataloguePath === row.cataloguePath)
  const { attributionFile, ...entry } = row
  const { attributionFile: priorNotice, ...priorEntry } = historical
  assert.deepEqual(entry, priorEntry)
  if (attributionFile) {
    const notice = await readFile(join(dirname(publicationPath), basename(attributionFile)))
    const previousNotice = await readFile(join(dirname(priorPath), basename(priorNotice)))
    assert(notice.equals(previousNotice))
  }
}
const fixture = await makeProtectedCollectionFixture(directory, origin)
const route = row => new URL(row.route, worker).href
const session = row => new URL('session', route(row)).href
const request = (url, method = 'GET', headers = {}, time = now) =>
  fixture.fetch(new Request(url, { method, headers: { Origin: origin, ...headers } }), time)
assert.equal((await request(route(previousTrombone))).status, 404)
const bassoon = assets.find(row => row.identities.includes('bassoon'))
const clarinet = assets.find(row => row.identities.includes('clarinet'))
const auth = token => ({ Authorization: 'Bearer ' + token })
assert.equal((await request(route(bassoon))).status, 401)
assert.equal((await request(route(bassoon), 'PUT')).status, 405)
assert.equal((await request(route(bassoon) + '?object=archive')).status, 404)
assert.equal((await request(worker + '__assets/unknown/c/model.glb')).status, 404)
assert.equal((await request(session(bassoon), 'POST', { Origin: 'https://other.invalid' })).status, 403)
const preflight = await request(route(bassoon), 'OPTIONS', { 'Access-Control-Request-Method': 'GET' })
assert.equal(preflight.status, 204)
assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), origin)
const started = await request(session(bassoon), 'POST')
assert.equal(started.status, 200)
assert.match(started.headers.get('Cache-Control'), /no-store/)
const { token } = await started.json()
assert.equal((await request(route(clarinet), 'GET', auth(token))).status, 401)
assert.equal((await request(route(bassoon), 'GET', auth(token), now + 120)).status, 401)
assert.deepEqual(fixture.reads, [])

const nativeFetch = globalThis.fetch
globalThis.window = { location: new URL(origin) }
let failure, refreshes
try {
  globalThis.fetch = async (url, options) => {
    if (failure === 'expired' && options.method !== 'POST' && !refreshes++) return new Response(null, { status: 401 })
    const response = await request(String(url), options.method ?? 'GET', options.headers)
    if (failure !== 'corrupt' || options.method === 'POST') return response
    const bytes = new Uint8Array(await response.arrayBuffer())
    bytes[bytes.length - 1] ^= 1
    return new Response(bytes)
  }
  for (const row of assets.filter(asset => asset.packageFile)) {
    failure = 'expired'
    refreshes = 0
    const bytes = await acquireProtectedModel(route(row), new URL('.', route(row)).href)
    assert.equal(refreshes, 2)
    assert.equal(sha256(Buffer.from(bytes)), row.plaintext.sha256)
  }
  const fetchBassoon = () => acquireProtectedModel(route(bassoon), new URL('.', route(bassoon)).href)
  failure = 'corrupt'
  await assert.rejects(fetchBassoon(), { name: 'OperationError' })
  failure = undefined
  assert.equal(sha256(Buffer.from(await fetchBassoon())), bassoon.plaintext.sha256)
} finally {
  globalThis.fetch = nativeFetch
  delete globalThis.window
}
console.log('Final Worker checks passed: cross-asset authorization, expiry, unknown paths, methods, origins, CORS, corrupted ciphertext, refresh and exact recovery across all nine local packages.')
