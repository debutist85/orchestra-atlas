import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, normalize } from 'node:path'

const files = new Set(readdirSync('src', { recursive: true })
  .map(path => join('src', path))
  .filter(path => /\.(?:ts|tsx|css|json)$/.test(path)))
const sources = [...files].filter(path => /\.tsx?$/.test(path))
const valueEdges = new Map()
const moduleAppCompatibility = new Set([
  'src/app/layout/explore-layout-store.ts',
  'src/app/routing/experience-store.ts',
])

function resolveImport(source, specifier) {
  const path = normalize(specifier.startsWith('/src/') ? specifier.slice(1) : join(dirname(source), specifier))
  return [path, path + '.ts', path + '.tsx', join(path, 'index.ts'), join(path, 'index.tsx')]
    .find(candidate => files.has(candidate))
}

function checkDependency(source, specifier, lazyImport = false) {
  const isAudio = source.startsWith('src/modules/audio-engine/')
  if (!specifier.startsWith('.') && !specifier.startsWith('/src/')) {
    if (isAudio) assert.ok(specifier === 'zustand/vanilla', `${source} imports ${specifier}`)
    return
  }
  const resolved = resolveImport(source, specifier)
  assert.ok(resolved, `${source} cannot resolve ${specifier}`)
  if (isAudio) {
    assert.match(resolved, /^src\/(modules\/audio-engine|domain|shared)\//, source)
  }
  if (source.startsWith('src/modules/instrument-inspector/')) {
    assert.doesNotMatch(resolved, /^src\/(app|modules\/(orchestra-map|audio-engine))\//, source)
  }
  if (source.startsWith('src/lib/model-inspector/')) {
    assert.match(resolved, /^src\/(lib|shared)\//, source)
  }
  if (!source.startsWith('src/dev/') && resolved.startsWith('src/dev/')) {
    assert.ok(lazyImport && source === 'src/app/App.tsx' && resolved === 'src/dev/DevelopmentApp.tsx',
      `${source} reaches development implementation ${resolved}`)
  }
  if (!source.startsWith('src/dev/') && !source.startsWith('src/modules/orchestra-map/legacy/')) {
    assert.ok(!resolved.startsWith('src/modules/orchestra-map/legacy/'),
      `${source} reaches the legacy Map development preview ${resolved}`)
  }
  if (source.startsWith('src/modules/')) {
    if (resolved.startsWith('src/app/')) {
      assert.ok(moduleAppCompatibility.has(resolved), `${source} imports shell implementation ${resolved}`)
    }
  }
  return resolved
}

const staticImports = /^[ \t]*(?:import|export)[ \t]+(?:(?<binding>[^"';()]+?)\s+from\s*)?(?<quote>['"])(?<specifier>[^"'\n]+)\k<quote>/gm
const lazyImports = /\bimport\(\s*(['"])([^"'\n]+)\1\s*\)/g
for (const source of sources) {
  const content = readFileSync(source, 'utf8')
  const edges = []
  for (const { groups: { binding = '', specifier } } of content.matchAll(staticImports)) {
    const target = checkDependency(source, specifier)
    const typeOnly = binding.startsWith('type ') || (binding.startsWith('{') &&
      binding.slice(1, binding.lastIndexOf('}')).split(',').filter(name => name.trim()).every(name => name.trim().startsWith('type ')))
    if (target && !typeOnly && /\.tsx?$/.test(target)) edges.push(target)
  }
  for (const [, , specifier] of content.matchAll(lazyImports)) checkDependency(source, specifier, true)
  if (source === 'src/app/App.tsx') {
    assert.match(content, /import\.meta\.env\.DEV\s*\?\s*lazy\(\(\)\s*=>\s*import\(['"]\.\.\/dev\/DevelopmentApp['"]\)\)\s*:\s*null/)
  }
  valueEdges.set(source, edges)
}

for (const file of files) {
  if (!file.endsWith('.css')) continue
  for (const [, specifier] of readFileSync(file, 'utf8').matchAll(/@import\s+["']([^"']+)["']/g)) {
    checkDependency(file, specifier)
  }
}

const visiting = new Set()
const done = new Set()
function visit(file) {
  if (done.has(file)) return
  assert.ok(!visiting.has(file), `Static value import cycle through ${[...visiting, file].join(' → ')}`)
  visiting.add(file)
  for (const dependency of valueEdges.get(file) ?? []) visit(dependency)
  visiting.delete(file)
  done.add(file)
}
for (const file of sources) visit(file)
console.log(`Verified ${sources.length} source files for import resolution, module boundaries and static value cycles.`)
