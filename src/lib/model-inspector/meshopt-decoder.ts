import type { ModelObservation } from './observation'

export const meshoptVariant = import.meta.env.MODE === 'meshopt-benchmark'
  ? import.meta.env.VITE_MESHOPT_BENCHMARK : undefined
export const meshoptEnabled = import.meta.env.VITE_MESHOPT_ENABLED === true

type Decoder = typeof import('three/addons/libs/meshopt_decoder.module.js').MeshoptDecoder
let prepared: Promise<Decoder> | undefined

const workerTrial = meshoptVariant === 'exact-worker'
// One four-byte zero attribute, encoded by the pinned MeshoptEncoder.
const workerProbe = Uint8Array.from({ length: 37 }, (_, i) => i === 0 ? 160 : 0)

async function bounded<T>(work: Promise<T>, ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([work, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(Error('Meshopt worker did not respond')), ms)
    })])
  } finally { clearTimeout(timer) }
}

async function startWorker(decoder: Decoder, observe?: ModelObservation): Promise<Decoder> {
  const withWorker = decoder as Decoder & { useWorkers: (count: number) => void }
  observe?.('meshopt:worker-start')
  try {
    withWorker.useWorkers(1)
    observe?.('meshopt:worker-created')
    const decoded = await bounded(decoder.decodeGltfBufferAsync(1, 4, workerProbe, 'ATTRIBUTES', 'NONE'), 2000)
    if (decoded.length !== 4 || decoded.some(value => value !== 0)) throw Error('Meshopt worker probe returned invalid bytes')
    observe?.('meshopt:worker-ready')
  } catch (error) {
    withWorker.useWorkers(0)
    throw error
  }
  return {
    ...decoder,
    async decodeGltfBufferAsync(count, stride, source, mode, filter) {
      try {
        return await bounded(decoder.decodeGltfBufferAsync(count, stride, source, mode, filter), 10000)
      } catch (error) {
        withWorker.useWorkers(0)
        prepared = undefined
        throw error
      }
    },
  }
}

export function prepareMeshopt(observe?: ModelObservation) {
  if (!prepared) {
    observe?.('meshopt:initialize-start')
    prepared = import('three/addons/libs/meshopt_decoder.module.js').then(async ({ MeshoptDecoder }) => {
      if (!MeshoptDecoder.supported) throw Error('Meshopt requires WebAssembly')
      observe?.('meshopt:wasm-wait-start')
      await MeshoptDecoder.ready
      const decoder = workerTrial ? await startWorker(MeshoptDecoder, observe) : MeshoptDecoder
      observe?.('meshopt:initialize-end')
      return decoder
    }).catch(error => {
      observe?.('meshopt:initialize-error')
      prepared = undefined
      throw error
    })
  }
  return prepared
}

// GLTFLoader checks this capability and calls the async method only for a
// Meshopt buffer view. Uncompressed files never await decoder preparation.
export function meshoptForLoader(observe?: ModelObservation) {
  return {
    supported: typeof WebAssembly !== 'undefined',
    async decodeGltfBufferAsync(...args: Parameters<Decoder['decodeGltfBufferAsync']>) {
      const [count, stride, source] = args
      const decoder = await prepareMeshopt(observe)
      observe?.('meshopt:decode-start', { encodedBytes: source.byteLength, decodedBytes: count * stride })
      const beforeSubmit = performance.now()
      const pending = decoder.decodeGltfBufferAsync(...args)
      observe?.('meshopt:decode-submitted', { wallMs: performance.now() - beforeSubmit })
      const decoded = await pending
      observe?.('meshopt:decode-end')
      return decoded
    },
  // The Three r186 declaration names the full decoder API. GLTFLoader's
  // async branch consumes only the two members implemented here.
  } as Decoder
}
