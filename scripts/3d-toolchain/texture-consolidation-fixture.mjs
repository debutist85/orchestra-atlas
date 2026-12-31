import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { sha256 } from '../lib/gltf-inventory.mjs'
import { output, readJson } from './texture-consolidate.mjs'

export async function makeTextureConsolidationFixture(variant) {
  assert(['baseline', 'candidate'].includes(variant))
  const files = new Map()
  for (const row of await readJson(output + '/manifest.json')) {
    const bytes = await readFile(row[variant])
    const pin = row[variant === 'baseline' ? 'before' : 'after']
    assert.equal(sha256(bytes), pin.sha256)
    files.set(row.route, { bytes, sha: pin.sha256 })
  }
  return (request, response, next) => {
    const file = files.get(request.url?.split('?')[0])
    if (!file) return next()
    response.writeHead(200, {
      'Content-Type': 'model/gltf-binary', 'Content-Length': file.bytes.length,
      'Cache-Control': 'no-store', ETag: '"' + file.sha + '"',
    }).end(request.method === 'HEAD' ? undefined : file.bytes)
  }
}
