import { createHash, randomUUID } from 'node:crypto'
import { createReadStream, createWriteStream } from 'node:fs'
import { lstat, mkdir, readFile, readdir, rename, rm } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { createServer, loadEnv } from 'vite'

const projectRoot = fileURLToPath(new URL('../', import.meta.url))
export const categories = ['images', 'audio', '3d', 'videos']
const help = `Download Orchestra Atlas runtime assets into public/.

Usage: npm run assets:download -- --images --audio --3d
       npm run assets:download -- --all

Options:
  --images, --audio, --3d, --videos  Choose categories (can combine)
  --all                            Download all four categories
  --dry-run                        List files; fetch audio manifest only
  --force                          Replace existing files
  --help                           Show this help

Reads VITE_MEDIA_URL from .env.local or the environment. No R2 credentials
are required. Existing files are skipped; known model checksums are verified.
Source WAVs, review files and model staging copies are excluded.`

export function assetPath(value) {
  const relative = value.replace(/^\/+/, '').replace(/^public\//, '')
  if (!relative || relative.split('/').some(part => !part || part === '.' || part === '..') || /[\\%?#:]/.test(relative) || [...relative].some(character => character.charCodeAt(0) < 32)) {
    throw new Error('Invalid asset path')
  }
  return relative
}

export function assetUrl(base, relative) {
  const url = new URL(base)
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) throw new Error('VITE_MEDIA_URL must be an HTTP(S) base URL without credentials or query parameters')
  url.pathname = url.pathname.replace(/\/+$/, '') + '/' + assetPath(relative).split('/').map(encodeURIComponent).join('/')
  return url.href
}

export function chunkPaths(directory, manifest) {
  if (manifest?.version !== 1 || manifest.format !== 'aac' || !Number.isInteger(manifest.chunkCount) || manifest.chunkCount < 1 || !Array.isArray(manifest.stems) || !manifest.stems.length || manifest.stems.length * manifest.chunkCount > 10000) {
    throw new Error('Unsupported audio chunk manifest (expected version 1 AAC, at most 10,000 chunks)')
  }
  if (manifest.stems.some(stem => typeof stem !== 'string' || !/^[\w-]+$/.test(stem))) throw new Error('Invalid audio stem ID')
  return manifest.stems.flatMap(stem => Array.from({ length: manifest.chunkCount }, (_, index) => assetPath(`${directory}/${stem}/${String(index).padStart(3, '0')}.m4a`)))
}

export async function planAssets(selected, { root = projectRoot, base, fetchImpl = fetch } = {}) {
  const files = new Map()
  const add = (category, name, extra = {}) => {
    if (!selected.includes(category)) return
    const relative = assetPath(name)
    files.set(relative, { category, path: relative, ...extra })
  }
  // Reuse the application's catalogue with local URLs, independently of the
  // developer's delivery settings. No browser or WebGL is initialized.
  const server = await createServer({ root, configFile: false, envDir: false, define: { 'import.meta.env.VITE_MEDIA_URL': '""' }, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' })
  try {
    if (selected.includes('images')) {
      const { identityLayouts } = await server.ssrLoadModule('/src/modules/orchestra-map/identity-layout.ts')
      const { illustrationAssets } = await server.ssrLoadModule('/src/modules/orchestra-map/illustrations/illustration-assets.ts')
      const { neutralIllustrationPath } = await server.ssrLoadModule('/src/shared/utilities/media-url.ts')
      for (const layouts of [identityLayouts.orchestra, ...Object.values(identityLayouts.families), ...Object.values(identityLayouts.instruments)]) {
        for (const layout of Object.values(layouts)) {
          if (!layout.figure) continue
          const { original, small } = illustrationAssets(layout.figure.src)
          add('images', original.url, { sourcePath: neutralIllustrationPath(original.url) })
          if (small) add('images', small.url, { sourcePath: neutralIllustrationPath(small.url) })
        }
      }
    }
    if (selected.includes('3d')) {
      const { modelAssetPath } = await server.ssrLoadModule('/src/modules/instrument-inspector/content/explorable-instruments.ts')
      const { instrumentCatalog } = await server.ssrLoadModule('/src/modules/orchestra-map/catalog.ts')
      for (const row of instrumentCatalog) {
        const model = modelAssetPath(row.instrument)
        if (model) add('3d', model)
      }
      // Rights records are already committed. Use their hashes to detect stale
      // local or remote models, without downloading over the checked-in JSON.
      for (const name of await readdir(path.join(root, 'public/licenses/optimized'))) {
        if (!name.endsWith('.json')) continue
        const record = JSON.parse(await readFile(path.join(root, 'public/licenses/optimized', name), 'utf8'))
        const entry = files.get(record.assetPath)
        if (entry && record.assetSha256) entry.sha256 = record.assetSha256
      }
    }
    if (selected.includes('audio') || selected.includes('videos')) {
      const { instrumentPartActions, partActions, demonstrationsFor } = await server.ssrLoadModule('/src/modules/instrument-inspector/content/technique.ts')
      for (const [instrument, parts] of Object.entries(instrumentPartActions)) {
        for (const part of Object.keys(parts)) for (const action of partActions(instrument, part)) {
          for (const demo of demonstrationsFor(instrument, action)) add(demo.type === 'audio' ? 'audio' : 'videos', demo.src)
        }
      }
    }
    if (selected.includes('videos')) {
      const { atmosphereClips } = await server.ssrLoadModule('/src/modules/orchestra-map/atmosphere.ts')
      for (const clip of atmosphereClips) {
        add('videos', clip.poster)
        for (const sources of Object.values(clip.variants)) for (const source of sources) add('videos', source.src)
      }
    }
    if (selected.includes('audio')) {
      const { excerptCatalog } = await server.ssrLoadModule('/src/modules/audio-engine/resources/excerpt.ts')
      for (const excerpt of Object.values(excerptCatalog)) {
        for (const name of ['activityUrl', 'gainActivityUrl', 'visualActivityUrl']) if (excerpt[name]) add('audio', excerpt[name])
        if (!excerpt.chunkDirectory) throw new Error(`No chunk directory for ${excerpt.id}`)
        const directory = assetPath(excerpt.chunkDirectory)
        const manifestPath = `${directory}/manifest.json`
        const response = await fetchImpl(assetUrl(base, manifestPath), { signal: AbortSignal.timeout(60000) })
        if (!response.ok) throw new Error(`Audio manifest ${manifestPath}: HTTP ${response.status}`)
        const buffer = Buffer.from(await response.arrayBuffer())
        const manifest = JSON.parse(buffer.toString())
        for (const chunk of chunkPaths(directory, manifest)) add('audio', chunk)
        add('audio', manifestPath, { buffer, sha256: createHash('sha256').update(buffer).digest('hex') })
      }
    }
  } finally { await server.close() }
  return [...files.values()].sort((a, b) => a.path.localeCompare(b.path))
}

async function fileHash(file) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(file)) hash.update(chunk)
  return hash.digest('hex')
}

// Reject symlink ancestors so a download cannot escape public/ through a link.
async function checkDestination(root, relative) {
  let current = root
  for (const part of ['', ...assetPath(relative).split('/')]) {
    if (part) current = path.join(current, part)
    try { if ((await lstat(current)).isSymbolicLink()) throw new Error('Destination contains a symlink') }
    catch (error) { if (error.code !== 'ENOENT') throw error }
  }
}

export async function downloadAsset(asset, { base, publicRoot, force = false, fetchImpl = fetch }) {
  const relative = assetPath(asset.path)
  await checkDestination(publicRoot, relative)
  const target = path.join(publicRoot, relative)
  try {
    const existing = await lstat(target)
    if (!existing.isFile()) throw new Error('Destination is not a regular file')
    if (!force && existing.size > 0 && (!asset.sha256 || await fileHash(target) === asset.sha256)) return 'skipped'
  } catch (error) { if (error.code !== 'ENOENT') throw error }
  await mkdir(path.dirname(target), { recursive: true })
  const temporary = `${target}.download-${process.pid}-${randomUUID()}`
  try {
    const response = asset.buffer ? null : await fetchImpl(assetUrl(base, asset.sourcePath ?? relative), { signal: AbortSignal.timeout(120000) })
    if (response && !response.ok) throw new Error(`HTTP ${response.status}`)
    if (response?.headers.get('content-type')?.includes('text/html')) throw new Error('Received HTML instead of an asset')
    const source = asset.buffer ? Readable.from([asset.buffer]) : Readable.fromWeb(response.body)
    const hash = createHash('sha256')
    let bytes = 0
    await pipeline(source, new Transform({ transform(chunk, encoding, callback) { bytes += chunk.length; hash.update(chunk); callback(null, chunk) } }), createWriteStream(temporary, { flags: 'wx' }))
    if (!bytes) throw new Error('Empty response')
    if (asset.sha256 && hash.digest('hex') !== asset.sha256) throw new Error('SHA-256 mismatch')
    await rename(temporary, target)
    return 'downloaded'
  } finally { await rm(temporary, { force: true }) }
}

export async function main(args = process.argv.slice(2)) {
  if (!args.length || args.includes('--help')) { console.log(help); return }
  const allowed = [...categories.map(c => `--${c}`), '--all', '--dry-run', '--force']
  for (const arg of args) if (!allowed.includes(arg)) throw new Error(`Unknown option: ${arg}`)
  const selected = args.includes('--all') ? categories : categories.filter(c => args.includes(`--${c}`))
  if (!selected.length) throw new Error('Choose --images, --audio, --3d, --videos or --all')
  const base = loadEnv('development', projectRoot, 'VITE_').VITE_MEDIA_URL
  if (!base) throw new Error('Set VITE_MEDIA_URL in .env.local before downloading')
  assetUrl(base, 'check')
  const files = await planAssets(selected, { base })
  console.log(`Selected ${files.length} files (${selected.join(', ')}).`)
  if (args.includes('--dry-run')) { for (const file of files) console.log(file.path); return }
  const counts = { downloaded: 0, skipped: 0, failed: 0 }
  let next = 0
  await Promise.all(Array.from({ length: Math.min(4, files.length) }, async () => {
    while (next < files.length) {
      const file = files[next++]
      try {
        const status = await downloadAsset(file, { base, publicRoot: path.join(projectRoot, 'public'), force: args.includes('--force') })
        counts[status]++
        console.log(`${status}: ${file.path}`)
      } catch (error) {
        counts.failed++
        console.error(`failed: ${file.path} (${error.code ?? (error.message === 'fetch failed' ? 'network error' : error.message)})`)
      }
    }
  }))
  console.log(`${counts.downloaded} downloaded, ${counts.skipped} skipped, ${counts.failed} failed.`)
  if (counts.failed) process.exitCode = 1
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(error.message); process.exitCode = 1 })
