import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, mkdir, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { assetPath, assetUrl, chunkPaths, downloadAsset, planAssets } from '../scripts/download-assets.mjs'

const directory = await mkdtemp(path.join(tmpdir(), 'atlas-download-'))
const base = 'https://example.invalid/media/'
const buffer = Buffer.from('verified model fixture')
const sha256 = createHash('sha256').update(buffer).digest('hex')
const asset = { path: '3d/test/test.glb', sha256 }
let requests = 0
const fetchImpl = async url => { requests++; assert.equal(url, `${base}${asset.path}`); return new Response(buffer) }
try {
  assert.equal(assetPath('public/images/test.webp'), 'images/test.webp')
  assert.equal(assetUrl(base, '/images/test.webp'), `${base}images/test.webp`)
  for (const name of ['../secret', 'images/../../secret', 'images\\secret', 'images/%2e%2e/test', 'images//test']) assert.throws(() => assetPath(name))
  assert.throws(() => assetUrl('https://user:password@example.invalid', asset.path))
  const options = { base, publicRoot: directory, fetchImpl }
  assert.equal(await downloadAsset(asset, options), 'downloaded')
  assert.deepEqual(await readFile(path.join(directory, asset.path)), buffer)
  assert.equal(await downloadAsset(asset, options), 'skipped')
  assert.equal(requests, 1, 'verified existing file needs no network request')
  await writeFile(path.join(directory, asset.path), 'stale bytes')
  assert.equal(await downloadAsset(asset, options), 'downloaded', 'stale model hash triggers replacement')
  assert.equal(await downloadAsset(asset, { ...options, force: true }), 'downloaded')
  const previous = await readFile(path.join(directory, asset.path))
  for (const response of [() => new Response('wrong bytes'), () => new Response('not found', { status: 404 }), () => new Response('<html>fallback</html>', { headers: { 'content-type': 'text/html' } }), () => new Response(new ReadableStream({ start(controller) { controller.enqueue(buffer); controller.error(new Error('Disconnected')) } }))]) {
    await assert.rejects(downloadAsset(asset, { ...options, force: true, fetchImpl: async () => response() }))
    assert.deepEqual(await readFile(path.join(directory, asset.path)), previous, 'failed downloads preserve existing file')
    assert.deepEqual(await readdir(path.dirname(path.join(directory, asset.path))), ['test.glb'], 'temporary files removed')
  }
  const outside = path.join(directory, 'outside')
  await mkdir(outside)
  await symlink(outside, path.join(directory, 'linked'))
  await assert.rejects(downloadAsset({ path: 'linked/file' }, options), /symlink/)
  assert.deepEqual(await readdir(outside), [])
  const manifest = { version: 1, format: 'aac', stems: ['violin', 'full_orchestra'], chunkCount: 2 }
  assert.deepEqual(chunkPaths('audio/example/chunks', manifest), ['audio/example/chunks/violin/000.m4a', 'audio/example/chunks/violin/001.m4a', 'audio/example/chunks/full_orchestra/000.m4a', 'audio/example/chunks/full_orchestra/001.m4a'])
  assert.throws(() => chunkPaths('audio/chunks', { ...manifest, stems: ['../escape'] }))
  assert.throws(() => chunkPaths('audio/chunks', { ...manifest, chunkCount: 1000000 }))
  assert.throws(() => chunkPaths('audio/chunks', { ...manifest, format: 'opus' }))
  const models = await planAssets(['3d'], { base })
  assert.equal(models.length, 16, 'shared Violin/Viola downloaded once')
  assert.ok(models.every(f => f.category === '3d' && /^[a-f0-9]{64}$/.test(f.sha256)))
  const plan = await planAssets(['images', 'audio', 'videos'], { base, fetchImpl: async url => {
    assert.ok(url.startsWith(base) && url.endsWith('/manifest.json'))
    return Response.json(manifest)
  } })
  assert.equal(plan.find(f => f.path === 'images/instruments/harp.webp')?.sourcePath, 'images/generated/neutral/harp.webp')
  assert.equal(plan.find(f => f.path === 'images/instruments/harp-sm.webp')?.sourcePath, 'images/generated/neutral/harp-sm.webp')
  assert.ok(!plan.some(f => f.path.endsWith('_legacy.json')))
  assert.ok(plan.some(f => f.path === 'videos/atmosphere/strings/lightweight.mp4'))
  assert.ok(plan.some(f => f.path.endsWith('/violin/001.m4a')))
  assert.ok(plan.some(f => f.path.endsWith('.gain.runtime.json')))
  assert.ok(plan.some(f => f.path === 'audio/instruments/violin/arco.m4a'))
  assert.ok(!plan.some(f => /\/raw\/|\/review\/|\.wav$|instrument-pack-staging/.test(f.path)))
  assert.equal(new Set(plan.map(f => f.path)).size, plan.length)
  console.log('Passed asset planning, category selection, chunk expansion, checksum/skip/force behavior, atomic failure handling and path containment.')
} finally { await rm(directory, { recursive: true, force: true }) }
