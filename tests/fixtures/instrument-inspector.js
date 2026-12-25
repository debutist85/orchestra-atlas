import { createElement, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Object3D } from 'three'
import '/src/shared/styles/global.css'
import { InstrumentInspector } from '/src/modules/instrument-inspector/index.ts'

const positions = new Float32Array([0, 0.6, 0, 0, -0.6, 0, -0.3, 0, 0, 0, 0, 0.3, 0.3, 0, 0, 0, 0, -0.3])
const triangles = new Uint16Array([0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 2, 1, 3, 2, 1, 4, 3, 1, 5, 4, 1, 2, 5])
const bytes = new Uint8Array(positions.byteLength + triangles.byteLength)
bytes.set(new Uint8Array(positions.buffer))
bytes.set(new Uint8Array(triangles.buffer), positions.byteLength)
// Synthetic geometry exercises both an unobstructed anchor and one inside the mesh.
const gltf = JSON.stringify({
  asset: { version: '2.0' },
  scene: 0,
  scenes: [{ nodes: [0, 1, 2] }],
  nodes: [
    { mesh: 0, name: 'Fixture_Body' },
    // Just above the front face, inside the fitted geometry's projected extent.
    { name: 'Anchor_Bow', translation: [0, 0.31, 0.19] },
    { name: 'Anchor_Chinrest', translation: [0, 0, 0] },
  ],
  meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }],
  materials: [{ doubleSided: true }],
  buffers: [{ byteLength: bytes.length, uri: 'data:application/octet-stream;base64,' + btoa(String.fromCharCode(...bytes)) }],
  bufferViews: [
    { buffer: 0, byteLength: positions.byteLength },
    { buffer: 0, byteOffset: positions.byteLength, byteLength: triangles.byteLength },
  ],
  accessors: [
    { bufferView: 0, componentType: 5126, count: positions.length / 3, type: 'VEC3', min: [-0.3, -0.6, -0.3], max: [0.3, 0.6, 0.3] },
    { bufferView: 1, componentType: 5123, count: triangles.length, type: 'SCALAR' },
  ],
})
const fetchOriginal = window.fetch
const modelResponse = () => new Response(gltf, { headers: { 'Content-Type': 'model/gltf+json' } })
const host = document.querySelector('#inspector')
const published = new URLSearchParams(location.search).get('published')
if (published) Object.assign(host.style, { position: 'fixed', inset: '0', margin: '0', width: '100%', height: '100%' })
const root = createRoot(host)
const fixture = window.inspectorFixture = {
  status: [], firstFrames: [], selections: [], media: [], modelRequests: [], draws: 0, stage: null,
  failViolin: true,
  render(instrumentId, layout = { width: 820, height: 590, headerHeight: 44, playbackHeight: 24 }) {
    root.render(createElement(StrictMode, {}, createElement(InstrumentInspector, {
      instrumentId, layout, allowZoom: true,
      ref: handle => { fixture.stage = handle },
      onStatus: event => fixture.status.push([instrumentId, event.phase]),
      onSelection: part => fixture.selections.push(part),
      onFirstFrame: () => fixture.firstFrames.push(instrumentId),
      onMediaIntent: event => fixture.media.push([event.kind, event.phase]),
    })))
  },
  dispose() { root.render(null) },
}
const updateOrbit = OrbitControls.prototype.update
const updateWorldMatrix = Object3D.prototype.updateMatrixWorld
let body
Object3D.prototype.updateMatrixWorld = function (force) {
  updateWorldMatrix.call(this, force)
  if (this.name === 'Fixture_Body') body = this
}
OrbitControls.prototype.update = function (...args) {
  if (this.domElement?.closest('#inspector')) {
    fixture.pose = () => ({
      position: this.object.position.toArray(), target: this.target.toArray(),
      orientation: this.object.quaternion.toArray(), distance: this.getDistance(),
      shift: [this.object.view.offsetX, this.object.view.offsetY],
      projection: this.object.projectionMatrix.toArray(),
      modelMatrix: body.matrixWorld.toArray(),
      bounds: Object.values(fixture.stage.getGeometry().modelBounds),
    })
  }
  return updateOrbit.apply(this, args)
}
const drawElements = WebGL2RenderingContext.prototype.drawElements
WebGL2RenderingContext.prototype.drawElements = function (...args) {
  fixture.draws++
  return drawElements.apply(this, args)
}
window.fetch = (input, options) => {
  const url = new URL(input instanceof Request ? input.url : input, location.href)
  if (published || !url.pathname.endsWith('.glb')) return fetchOriginal(input, options)
  fixture.modelRequests.push(url.pathname)
  if (url.pathname.endsWith('cello.glb')) {
    return new Promise(resolve => { fixture.releaseCello = () => resolve(modelResponse()) })
  }
  return Promise.resolve(fixture.failViolin ? new Response(null, { status: 503 }) : modelResponse())
}
fixture.render(published || 'violin', published ? {} : undefined)
