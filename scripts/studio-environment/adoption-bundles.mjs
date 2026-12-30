import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { gzipSync, brotliCompressSync } from 'node:zlib'
const shell = 'src/app/ProductionExperience.tsx'
const map = 'src/modules/orchestra-map/rendering/OrchestraScene.ts'
const feature = 'src/app/transitions/ExploreScreen.tsx'
function analyze(root) {
  const manifest = JSON.parse(readFileSync(root + '/.vite/manifest.json'))
  const files = new Map()
  const visit = (id, closure, dynamic = false) => {
    if (closure.has(id)) return
    closure.add(id)
    const chunk = manifest[id]
    for (const child of chunk.imports ?? []) visit(child, closure, dynamic)
    if (dynamic) for (const child of chunk.dynamicImports ?? []) visit(child, closure, dynamic)
  }
  const startup = new Set()
  for (const id of ['index.html', shell, map]) visit(id, startup)
  const inspector = new Set()
  visit(feature, inspector, true)
  const metrics = ids => {
    const paths = [...new Set([...ids].flatMap(id => [manifest[id].file, ...(manifest[id].css ?? [])]))]
    for (const path of paths) {
      if (files.has(path)) continue
      const bytes = readFileSync(root + '/' + path)
      const source = bytes.toString()
      files.set(path, { bytes: bytes.length, gzip: gzipSync(bytes).length, brotli: brotliCompressSync(bytes).length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
        signatures: { gltfLoader: /GLTFLoader/.test(source), studio: /studio-pmrem:start|studio\.rgba16f\.gzip\.bin/.test(source), webgl: /WebGLRenderer/.test(source) } })
    }
    return Object.fromEntries(['js', 'css'].map(type => {
      const selected = paths.filter(path => path.endsWith('.' + type))
      return [type, { count: selected.length, files: selected, ...Object.fromEntries(['bytes', 'gzip', 'brotli'].map(key =>
        [key, selected.reduce((total, file) => total + files.get(file)[key], 0)])) }]
    }))
  }
  const initial = metrics(startup)
  const deferred = metrics([...inspector].filter(id => !startup.has(id)))
  for (const file of initial.js.files) {
    if (files.get(file).signatures.gltfLoader || files.get(file).signatures.studio) throw Error('Inspector startup leak: ' + file)
  }
  return { initial, deferred, files: Object.fromEntries(files), manifest,
    indexPreloads: [...readFileSync(root + '/index.html', 'utf8').matchAll(/<link[^>]+rel="modulepreload"[^>]+>/g)].map(match => match[0]) }
}
const root = process.argv[2] ?? '/tmp/atlas-adoption-public'
console.log(JSON.stringify(analyze(root), null, 2))
