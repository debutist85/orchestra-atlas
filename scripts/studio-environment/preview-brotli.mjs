import { startupAudioFixture } from './startup-audio-fixture.mjs'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { createServer, loadEnv, preview } from 'vite'

const [outDir, atlasFile, resolution, port = '4176'] = process.argv.slice(2)
if (!outDir || (atlasFile !== '-' && !['64', '128', '256'].includes(resolution))) {
  throw Error('Usage: preview-brotli.mjs BUILD ATLAS_OR_DASH RESOLUTION PORT')
}
const atlas = atlasFile === '-' ? undefined : await readFile(resolve(atlasFile))
const gzipAtlas = atlas && await readFile(resolve(atlasFile.replace(/\.br$/, '.gz')))
const gzipOnly = process.env.ATLAS_STUDIO_ENCODING === 'gzip'
const historicalPath = `/__studio-experiment/studio-r186-${resolution}.rgba16f.bin`
const selectedPath = '/__media/3d/studio/r186-128-ae0e8394329d5736/studio.rgba16f.gzip.bin'
const publicStudio = process.env.ATLAS_PUBLIC_STUDIO_CHECK === '1'
  ? new URL(selectedPath.replace('/__media/', ''), loadEnv('production', process.cwd(), 'VITE_').VITE_MEDIA_URL.replace(/\/+$/, '') + '/')
  : undefined
const nativeObservation = process.env.ATLAS_STARTUP_NATIVE_OBSERVER === '1' ? await Promise.all([
  readFile(resolve(outDir, 'index.html'), 'utf8'),
  readFile('tests/startup-benchmark-observer.js', 'utf8'),
  readFile('tests/model-benchmark-observer.js', 'utf8'),
]).then(([html, startup, model]) => html.replace('<head>',
  '<head><script>window.__atlasModelBenchmarkLifecycle=true;\n' + startup + ';\n' + model + '\n</script>')) : undefined
const fixturePlugin = {
  name: 'serve-studio-benchmark-fixtures',
  configureServer(server) { installFixtures(server) },
  configurePreviewServer(server) { installFixtures(server) },
}
const protectedVariant = process.env.ATLAS_ASSET_DELIVERY
const textureConsolidation = process.env.ATLAS_TEXTURE_CONSOLIDATION
const modelFixture = process.env.ATLAS_FINAL_COLLECTION === '1'
  ? await (await import('../protected-assets/final-fixture.mjs')).makePublicCollectionFixture()
  : textureConsolidation
  ? await (await import('../3d-toolchain/texture-consolidation-fixture.mjs')).makeTextureConsolidationFixture(textureConsolidation)
  : protectedVariant
  ? await (await import('../protected-assets/fixture.mjs')).makeFixture(protectedVariant, 'http://127.0.0.1:' + port)
  : process.env.ATLAS_MESHOPT_COLLECTION === '1'
  ? (await import('../3d-toolchain/meshopt-collection-fixture.mjs')).collectionFixture
  : process.env.ATLAS_MESHOPT_LOCAL === '1'
    ? (await import('../3d-toolchain/meshopt-fixture.mjs')).meshoptFixture : undefined
function installFixtures(previewServer) {
  if (modelFixture) previewServer.middlewares.use(modelFixture)
  if (process.env.ATLAS_STARTUP_AUDIO === 'silent-http') {
    const latency = Number(process.env.ATLAS_STARTUP_BED_DELAY_MS ?? 0)
    previewServer.middlewares.use((request, response, next) => {
      if (latency > 0 && request.url?.endsWith('/full_orchestra/000.m4a')) {
        setTimeout(() => startupAudioFixture(request, response, next), latency)
      } else {
        startupAudioFixture(request, response, next)
      }
    })
  }
  if (process.env.ATLAS_STARTUP_AUDIO === 'local-http') previewServer.middlewares.use(async (request, response, next) => {
    const path = request.url?.split('?')[0]
    if (!path?.startsWith('/__media/audio/beethoven-7th-2nd/')) return next()
    const relative = path.slice('/__media/'.length)
    // Serve only the expected runtime JSON and AAC paths from the local library.
    if (!/^audio\/beethoven-7th-2nd\/(?:activity\/[\w.-]+\.json|stems\/chunks\/(?:manifest\.json|[\w-]+\/\d+\.m4a))$/.test(relative)) {
      response.writeHead(404).end()
      return
    }
    try {
      const body = await readFile(resolve('public', relative))
      response.setHeader('Content-Type', path.endsWith('.m4a') ? 'audio/mp4' : 'application/json')
      response.setHeader('Content-Length', body.byteLength)
      response.setHeader('Cache-Control', 'no-store')
      response.end(request.method === 'HEAD' ? undefined : body)
    } catch {
      response.writeHead(404).end()
    }
  })
  if (nativeObservation) previewServer.middlewares.use((request, response, next) => {
    if (request.method !== 'GET' || !request.headers.accept?.includes('text/html')) return next()
    response.setHeader('Content-Type', 'text/html; charset=utf-8')
    response.setHeader('Cache-Control', 'no-store')
    response.end(nativeObservation)
  })
  previewServer.middlewares.use((request, response, next) => {
    const path = request.url?.split('?')[0]
    if (publicStudio && path === selectedPath) {
      response.writeHead(307, { Location: publicStudio.href, 'Cache-Control': 'no-store' }).end()
      return
    }
    if (!atlas || (path !== historicalPath && (resolution !== '128' || path !== selectedPath))) return next()
    if (process.env.ATLAS_STARTUP_ATLAS_FAILURE === '1') {
      response.statusCode = 503
      response.end('Startup atlas failure fixture')
      return
    }
    response.setHeader('Vary', 'Accept-Encoding')
    const capabilities = (request.headers['accept-encoding'] ?? '').split(',').map(value => value.trim().toLowerCase())
    const accepts = name => capabilities.some(value => {
      const [coding, ...parameters] = value.split(';').map(part => part.trim())
      return coding === name && !parameters.some(parameter => /^q=0(?:\.0*)?$/.test(parameter))
    })
    const encoding = path !== selectedPath && !gzipOnly && accepts('br') ? 'br' : accepts('gzip') ? 'gzip' : undefined
    if (!encoding) {
      response.statusCode = 406
      response.end('The local studio experiment requires Brotli or gzip')
      return
    }
    const body = encoding === 'br' ? atlas : gzipAtlas
    response.setHeader('Content-Type', 'application/octet-stream')
    response.setHeader('Content-Encoding', encoding)
    response.setHeader('Content-Length', body.byteLength)
    response.setHeader('Cache-Control', 'no-store')
    response.end(request.method === 'HEAD' ? undefined : body)
  })
}
const network = { host: '127.0.0.1', port: Number(port), strictPort: true }
const options = { plugins: [fixturePlugin] }
const server = outDir === 'dev'
  ? await createServer({ ...options, server: network })
  : await preview({ ...options, build: { outDir: resolve(outDir) }, preview: network })
if (outDir === 'dev') await server.listen()
server.printUrls()
