import type { ModelObservation } from './observation'

export async function acquireProtectedModel(identity: string, endpoint: string, observe?: ModelObservation) {
  const publicUrl = new URL(identity, window.location.href)
  const asset = publicUrl.pathname.split('/').pop()!
  const base = new URL(endpoint, window.location.origin)
  const sessionUrl = new URL('session', base)
  const assetUrl = new URL(asset, base)

  // A new session is made only on cache miss. An authorization failure can
  // refresh it once. The cache and loader continue to use the stable identity.
  for (let attempt = 0; attempt < 2; attempt++) {
    observe?.('delivery:session-start')
    const session = await fetch(sessionUrl, { method: 'POST', cache: 'no-store', redirect: 'error' })
    if (!session.ok) throw new Error(`Instrument session failed: ${session.status}`)
    const { token, key } = await session.json()
    if (typeof token !== 'string') throw new Error('Invalid instrument session')
    const encrypted = base.pathname.endsWith('/c/')
    if (encrypted && typeof key !== 'string') throw new Error('Missing instrument key')
    const cryptoKey = encrypted ? await crypto.subtle.importKey('raw',
      Uint8Array.from(atob(key), character => character.charCodeAt(0)), 'AES-GCM', false, ['decrypt']) : undefined
    observe?.('delivery:session-end')
    observe?.('fetch:start')
    const response = await fetch(assetUrl, {
      headers: { Authorization: 'Bearer ' + token }, cache: 'no-store', redirect: 'error',
    })
    observe?.('fetch:response', { status: response.status })
    if (response.status === 401 && attempt === 0) continue
    if (!response.ok) throw new Error(`Instrument delivery failed: ${response.status}`)
    const bytes = await response.arrayBuffer()
    observe?.('fetch:body', { bytes: bytes.byteLength })
    if (!cryptoKey) return bytes

    const envelope = new Uint8Array(bytes)
    const header = envelope.subarray(0, 16)
    if (bytes.byteLength < 32 || String.fromCharCode(...header.subarray(0, 4)) !== 'OA55') {
      throw new Error('Invalid instrument envelope')
    }
    observe?.('delivery:decrypt-start')
    const plaintext = await crypto.subtle.decrypt({
      name: 'AES-GCM', iv: header.subarray(4), additionalData: header,
    }, cryptoKey, envelope.subarray(16))
    observe?.('delivery:decrypt-end')
    return plaintext
  }
  throw new Error('Instrument session retry exhausted')
}

export async function acquireModelBytes(url: string, observe?: ModelObservation) {
  const endpoint = import.meta.env.VITE_ASSET_DELIVERY_ENDPOINT as string | undefined
  // The catalogue supplies an absolute protected URL under the configured
  // delivery endpoint. File names and geometry encoding do not select policy.
  if (endpoint && url.startsWith(endpoint)) return acquireProtectedModel(url, new URL('.', url).href, observe)
  observe?.('fetch:start')
  const response = await fetch(url)
  observe?.('fetch:response', { status: response.status })
  if (!response.ok) throw new Error(`Unable to load instrument model: ${response.status}`)
  const bytes = await response.arrayBuffer()
  observe?.('fetch:body', { bytes: bytes.byteLength })
  return bytes
}
