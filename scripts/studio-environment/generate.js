import * as THREE from 'three'
import { compareFormats } from './formats.js'
import { createStudioEnvironment } from '../../src/modules/instrument-inspector/scene/instrument-lighting'

function bake(renderer, size) {
  const target = createStudioEnvironment(renderer, undefined, size)
  try {
    renderer.setRenderTarget(target)
    const gl = renderer.getContext()
    const { width, height, texture } = target
    const values = new Uint16Array(width * height * 4)
    const readType = gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE)
    if (readType === gl.HALF_FLOAT) {
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.HALF_FLOAT, values)
    } else {
      const floats = new Float32Array(values.length)
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.FLOAT, floats)
      for (let i = 0; i < floats.length; i++) {
        const bits = THREE.DataUtils.toHalfFloat(floats[i])
        if (THREE.DataUtils.fromHalfFloat(bits) !== floats[i]) throw Error('Readback lost half-float precision')
        values[i] = bits
      }
    }
    const error = gl.getError()
    if (error !== gl.NO_ERROR) throw Error('WebGL readback error ' + error)
    let hdr = 0
    for (let i = 0; i < values.length; i += 4) if (values[i] > 0x3c00 && values[i] < 0x7c00) hdr++
    if (!hdr) throw Error('Nothing above one in the captured atlas')
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    const metadata = { width, height, cubeFaceSize: height / 4, initialSigma: 0.04, near: 0.1, far: 100,
      origin: [0, 0, 0], revision: THREE.REVISION, browser: navigator.userAgent,
      renderer: debug && gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),
      readType, hdrRedTexels: hdr, component: 'binary16-le', format: 'RGBA', storage: 'bottom-up',
      mapping: texture.mapping, type: texture.type, colorSpace: texture.colorSpace, flipY: texture.flipY,
      minFilter: texture.minFilter, magFilter: texture.magFilter, wrapS: texture.wrapS, wrapT: texture.wrapT,
      generateMipmaps: texture.generateMipmaps, bytes: values.byteLength }
    return { values, metadata }
  } finally {
    renderer.setRenderTarget(null)
    target.dispose()
  }
}

window.generateStudio = (size = 256) => {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  try {
    const first = bake(renderer, size)
    const second = bake(renderer, size)
    const littleEndian = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1
    if (!littleEndian) throw Error('Generation needs little-endian uint16 storage')
    window.studioAtlas = new Uint8Array(first.values.buffer)
    let repeatDifferences = 0
    let maxAbsoluteDifference = 0
    for (let i = 0; i < first.values.length; i++) {
      if (first.values[i] === second.values[i]) continue
      repeatDifferences++
      maxAbsoluteDifference = Math.max(maxAbsoluteDifference,
        Math.abs(THREE.DataUtils.fromHalfFloat(first.values[i]) - THREE.DataUtils.fromHalfFloat(second.values[i])))
    }
    return { ...first.metadata, repeatDifferences, maxAbsoluteDifference }
  } finally {
    renderer.dispose()
    renderer.forceContextLoss()
  }
}

window.compareStudioFormats = compareFormats
