import assert from 'node:assert/strict'
import { mkdtemp, readdir, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { gzipSync, brotliCompressSync } from 'node:zlib'
import { build } from 'vite'

const output = await mkdtemp(join(tmpdir(), 'atlas-production-isolation-'))
const chunks = new Map()
const violations = []
const developmentSource = /(?:^|\/)src\/(?:dev\/|modules\/[^/]+\/(?:diagnostics|legacy)\/)/
const developmentCSS = /\.map-node-debug-label|\.map-debug-ui|\.production-orchestra-map__guides|\.map-camera-calibration|\.inspector-calibration|\.instrument-explore__debug|\[data-hotspot-calibrating/
const developmentKey = /forceQuality|map-node-debug-label|orchestra-atlas:hotspot-draft|orchestra-atlas\.camera-calibration\.v1|atlas\.(?:(?:inspector|hotspot)-)?composition-editor\.v1|\/dev\/(?:activity-review|liquid-orb)|inspector-composition-preview|atlas\.model-pose|atlas\.lighting/
const developmentAsset = /^3d\/instrument-pack-staging\/meshopt-(?:mixed|final-v[12])\/|(?:^|\/)\.gitkeep$|^audio\/[^/]+\/stems\/raw\/|^audio\/beethoven-7th-2nd\/activity\/beethoven-7th-2nd_legacy\.json$/
const previousLocalModels = process.env.VITE_LOCAL_MODELS
process.env.VITE_LOCAL_MODELS = 'false'
const sourceName = id => relative(process.cwd(), id.replace(/^\0/, '').split('?')[0]).replaceAll('\\', '/')

try {
  await build({
    mode: 'production',
    build: { outDir: output, emptyOutDir: true },
    plugins: [{
      name: 'check-production-isolation',
      generateBundle(_, bundle) {
        for (const artifact of Object.values(bundle)) {
          if (artifact.type !== 'chunk') continue
          chunks.set(artifact.fileName, { entry: artifact.isEntry, imports: artifact.imports })
          for (const [id, info] of Object.entries(artifact.modules)) {
            const name = sourceName(id)
            // CSS modules can emit styles with zero rendered JavaScript.
            if (developmentSource.test(name) && (info.renderedLength > 0 || name.endsWith('.css'))) {
              const importers = this.getModuleInfo(id)?.importers.map(sourceName) ?? []
              violations.push(`${artifact.fileName} includes ${name} (imported by ${importers.join(', ') || 'entry'})`)
            }
          }
        }
      },
    }],
  })

  const files = (await readdir(output, { recursive: true, withFileTypes: true }))
    .filter(entry => entry.isFile())
    .map(entry => relative(output, join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
  for (const file of files) {
    if (developmentAsset.test(file)) violations.push(`unexpected copied development asset ${file}`)
    if (file.endsWith('.js') || file.endsWith('.css')) {
      const code = await readFile(join(output, file), 'utf8')
      const signature = file.endsWith('.css') ? developmentCSS.exec(code) : developmentKey.exec(code)
      if (signature) violations.push(`${file} contains ${signature[0]}`)
    }
  }

  // Verify public runtime files by relative path, including resources whose
  // URLs are assembled at runtime rather than imported by JavaScript.
  const source = resolve('public')
  const publicFiles = (await readdir(source, { recursive: true, withFileTypes: true }))
    .filter(entry => entry.isFile())
    .map(entry => relative(source, join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
  const emitted = new Set(files)
  for (const path of publicFiles) if (!developmentAsset.test(path) && !emitted.has(path)) {
    violations.push(`missing public runtime asset ${path}`)
  }
  assert.equal(violations.length, 0, violations.join('\n'))

  const initial = new Set()
  function visit(file) {
    if (initial.has(file) || !chunks.has(file)) return
    initial.add(file)
    for (const next of chunks.get(file).imports) visit(next)
  }
  for (const [file, chunk] of chunks) if (chunk.entry) visit(file)
  const decoder = [...chunks.keys()].filter(file => /(?:^|\/)meshopt_decoder\.module-/.test(file))
  assert.equal(decoder.length, 1, 'production emits one Meshopt decoder chunk')
  assert(!initial.has(decoder[0]), 'the Meshopt decoder stays outside the static entry graph')
  const sizes = async paths => {
    const result = { bytes: 0, gzip: 0, brotli: 0 }
    for (const file of paths) {
      const contents = await readFile(join(output, file))
      result.bytes += contents.length
      result.gzip += gzipSync(contents).length
      result.brotli += brotliCompressSync(contents).length
    }
    return result
  }
  const distribution = await Promise.all(files.map(file => stat(join(output, file))))
  console.log(JSON.stringify({
    initialJavaScript: await sizes(initial),
    meshoptDecoder: await sizes(decoder),
    totalJavaScript: await sizes(chunks.keys()),
    inspector: await sizes([...chunks.keys()].filter(file => /(?:InstrumentModel|instrument-inspector)-/.test(file))),
    css: await sizes(files.filter(file => file.endsWith('.css'))),
    chunks: chunks.size,
    distributionBytes: distribution.reduce((total, file) => total + file.size, 0),
    excludedPublicFiles: publicFiles.filter(path => developmentAsset.test(path)),
  }, null, 2))
  console.log('Production isolation passed for rendered modules, CSS and copied assets.')
} finally {
  if (previousLocalModels === undefined) delete process.env.VITE_LOCAL_MODELS
  else process.env.VITE_LOCAL_MODELS = previousLocalModels
  await rm(output, { recursive: true, force: true })
}
