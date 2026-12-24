import assert from 'node:assert/strict'
import { createServer } from 'vite'

const publicBase = 'https://media.example.test/assets'
const illustrationBase = publicBase + '/images/generated/neutral'
const server = await createServer({
  configFile: false,
  define: {
    'import.meta.env.VITE_ILLUSTRATION_URL': JSON.stringify('https://obsolete-illustrations.example.test/'),
    'import.meta.env.VITE_MEDIA_URL': JSON.stringify(publicBase + '///'),
  },
  server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom',
})
const images = []
const idleCallbacks = new Map()
const globals = {
  Image: class {
    naturalWidth = 0
    naturalHeight = 0
    isConnected = false
    constructor() { images.push(this) }
    decode() { return new Promise(resolve => { this.finishDecode = resolve }) }
    removeAttribute() { this.src = '' }
  },
  requestIdleCallback(callback) {
    const id = idleCallbacks.size + 1
    idleCallbacks.set(id, callback)
    return id
  },
  cancelIdleCallback(id) { idleCallbacks.delete(id) },
}
const original = Object.fromEntries(Object.keys(globals).map(key => [key, globalThis[key]]))
Object.assign(globalThis, globals)

try {
  const { createIllustrationCache, illustrationAssets, selectIllustration } =
    await server.ssrLoadModule('/src/modules/orchestra-map/illustrations/illustration-assets.ts')
  const { identityFigures } = await server.ssrLoadModule('/src/modules/orchestra-map/identity-layout.ts')
  const { generatedIllustrationUrl, localMediaUrl, mediaUrl } = await server.ssrLoadModule('/src/shared/utilities/media-url.ts')
  const figure = identityFigures({ level: 'family', familyId: 'strings' }).landscape
  assert.equal(figure.src, illustrationBase + '/strings.webp')
  assert.equal(illustrationAssets(figure.src).small.url, illustrationBase + '/strings-sm.webp')
  assert.equal(generatedIllustrationUrl('strings-tinted.webp'), publicBase + '/images/generated/strings-tinted.webp')
  assert.equal(mediaUrl('public/audio/stem.m4a'), '/__media/audio/stem.m4a')
  assert.equal(localMediaUrl('/3d/violin/violin.glb'), '/3d/violin/violin.glb')
  const variants = illustrationAssets('/images/instruments/strings.webp')
  assert.equal(selectIllustration(variants, 280, 1).variant, 'small')
  assert.equal(selectIllustration(variants, 280, 3).variant, 'original')
  assert.equal(illustrationAssets('/images/instruments/oboe.webp').small.url, '/images/instruments/oboe-sm.webp')
  assert.equal(illustrationAssets('/__media/images/instruments/strings.webp').small.url,
    '/__media/images/instruments/strings-sm.webp', 'the resolved media prefix is applied exactly once')

  const cache = createIllustrationCache(() => {}, false)
  const preparation = []
  cache.setObserver(event => preparation.push(event))
  const request = (asset, priority) => ({ asset, priority })
  const background = illustrationAssets('/images/instruments/woodwinds.webp').small
  cache.plan([request(background, 'background')], new Set())
  assert.equal(images.length, 0, 'background work waits for idle')
  cache.plan([request(background, 'background'), request(variants.small, 'intent'), request(variants.small, 'current')], new Set())
  cache.plan([request(background, 'background'), request(variants.small, 'current')], new Set())
  assert.equal(images.length, 1, 'visible and intent requests for the same URL are coalesced')
  assert.equal(images[0].fetchPriority, 'high')
  images[0].naturalWidth = 543
  images[0].naturalHeight = 724
  images[0].onload()
  assert.equal(cache.snapshot().entries.find(entry => entry.asset === variants.small).state, 'decoding')
  assert.equal(cache.ready(variants.small), undefined, 'download completion does not expose an undecoded image')
  assert.deepEqual(cache.inspect(variants.small), {
    asset: variants.small, state: 'decoding', downloaded: true, decoded: false, ready: false,
  })
  images[0].finishDecode()
  await Promise.resolve()
  assert.equal(cache.ready(variants.small), images[0])
  assert.equal(cache.inspect(variants.small).ready, true)
  assert.deepEqual(preparation.map(event => event.kind), ['download-start', 'downloaded', 'decoded'])
  assert.ok(preparation.every(event => event.asset === variants.small && event.priority === 'current'))
  cache.setObserver()
  cache.plan([request(variants.small, 'current')], new Set())
  assert.equal(images.length, 1, 'a decoded cache hit reuses the same image')
  assert.equal(cache.snapshot().bytes, 543 * 724 * 4)
  cache.dispose()
  assert.equal(idleCallbacks.size, 0)
  assert.equal(images[0].src, '')

  const pressure = createIllustrationCache(() => {}, false)
  for (const asset of [variants.original, background]) {
    pressure.plan([request(asset, 'current')], new Set([asset.url]))
    const loading = images.at(-1)
    loading.naturalWidth = loading.naturalHeight = 2600
    loading.onload()
    loading.finishDecode()
    await Promise.resolve()
  }
  assert.equal(pressure.ready(variants.original), undefined, 'the cache evicts unpinned decoded assets over budget')
  assert.ok(pressure.ready(background), 'the current asset stays available')
  assert.ok(pressure.snapshot().bytes < pressure.snapshot().maxBytes)
  pressure.dispose()
  console.log('Passed illustration variant selection, idle priority, request deduplication, explicit decode, eviction, and cleanup.')
} finally {
  for (const [key, value] of Object.entries(original)) {
    if (value === undefined) delete globalThis[key]
    else globalThis[key] = value
  }
  await server.close()
}
