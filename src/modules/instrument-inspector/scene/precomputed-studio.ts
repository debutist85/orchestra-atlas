import * as THREE from 'three'
import type { ModelObservation } from '../../../lib/model-inspector/observation'

import { mediaUrl } from '../../../shared/utilities/media-url'

const faceSize = 128
const width = 3 * faceSize
const height = 4 * faceSize
const atlasBytes = width * height * 8
const atlasPath = '3d/studio/r186-128-ae0e8394329d5736/studio.rgba16f.gzip.bin'

// A document owns one decoded CPU atlas. Each Inspector owns its GPU texture.
type AtlasResult = { pixels: Uint16Array } | { error: unknown }
let atlas: Promise<AtlasResult> | undefined
let decoded = false

async function loadAtlas(observe?: ModelObservation) {
  if (THREE.REVISION !== '186') throw Error('Studio atlas is incompatible with this Three.js revision')
  observe?.('environment:fetch-start')
  const response = await fetch(mediaUrl(atlasPath), { signal: AbortSignal.timeout(20000) })
  observe?.('environment:response', { status: response.status })
  if (!response.ok) throw Error('Studio atlas fetch failed: ' + response.status)
  // Cross-origin delivery may hide Content-Encoding. The bounded decoded
  // size still rejects a compressed body served without HTTP decoding.
  const encoding = response.headers.get('content-encoding')
  if (encoding && encoding !== 'gzip') throw Error('Unexpected Studio atlas HTTP encoding')
  const body = response.body
  if (!body) throw Error('Studio atlas has an empty response')
  const data = new Uint8Array(atlasBytes)
  const reader = body.getReader()
  let offset = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (offset + value.byteLength > data.byteLength) {
        await reader.cancel()
        throw Error('Studio atlas exceeds expected size')
      }
      data.set(value, offset)
      offset += value.byteLength
    }
  } finally {
    reader.releaseLock()
  }
  if (offset !== atlasBytes) throw Error('Studio atlas has an unexpected size')
  observe?.('environment:body', { bytes: offset, representation: 'http-decoded' })
  observe?.('environment:decode-start')
  const pixels = new Uint16Array(data.buffer)
  if (new Uint8Array(new Uint16Array([1]).buffer)[0] !== 1) {
    for (let i = 0; i < pixels.length; i++) pixels[i] = (pixels[i] >>> 8) | (pixels[i] << 8)
  }
  observe?.('environment:decode-end', { bytes: offset })
  return pixels
}

export function acquireStudioAtlas(observe?: ModelObservation) {
  observe?.('environment:acquire', { source: decoded ? 'decoded' : atlas ? 'pending' : 'fetch' })
  return atlas ??= loadAtlas(observe).then(pixels => {
    decoded = true
    return { pixels }
  }, (error: unknown) => {
    atlas = undefined
    return { error }
  })
}

export function createStudioAtlasTexture(renderer: THREE.WebGLRenderer, pixels: Uint16Array, observe?: ModelObservation) {
  observe?.('environment:texture-start')
  const texture = new THREE.DataTexture(pixels, width, height, THREE.RGBAFormat, THREE.HalfFloatType,
    THREE.UVMapping, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping,
    THREE.LinearFilter, THREE.LinearFilter, undefined, THREE.LinearSRGBColorSpace)
  texture.mapping = THREE.CubeUVReflectionMapping
  texture.flipY = false
  texture.generateMipmaps = false
  texture.needsUpdate = true
  observe?.('environment:texture-end')
  try {
    observe?.('environment:upload-start')
    renderer.initTexture(texture)
    observe?.('environment:upload-end')
    return texture
  } catch (error) {
    texture.dispose()
    throw error
  }
}
