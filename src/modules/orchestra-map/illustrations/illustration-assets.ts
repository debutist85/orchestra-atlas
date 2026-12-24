import variants from './illustration-variants.json'

export type IllustrationPriority = 'current' | 'intent' | 'background'
type Dimensions = { width: number; height: number; bytes: number }
export type IllustrationAsset = { url: string; variant: 'original' | 'small'; dimensions?: Dimensions }
export type IllustrationRequest = { asset: IllustrationAsset; priority: IllustrationPriority }
type Entry = IllustrationRequest & {
  state: 'queued' | 'downloading' | 'decoding' | 'ready' | 'error'
  image?: HTMLImageElement
  started?: number
  downloaded?: number
  finished?: number
  used: number
}

export type IllustrationPreparationEvent = {
  kind: 'download-start' | 'downloaded' | 'decoded' | 'error' | 'mounted' | 'variant-upgrade' | 'transition-resolution'
  timeMs: number
  asset: IllustrationAsset
  priority?: IllustrationPriority
  group?: string
  previousAsset?: IllustrationAsset
}

const rank = { current: 0, intent: 1, background: 2 }
const bytesPerPixel = 4
const inventory: Record<string, (Dimensions & { small?: Dimensions }) | undefined> = variants

export function illustrationAssets(source: string) {
  const name = source.split('/').at(-1)!
  const details = inventory[name]
  const original: IllustrationAsset = {
    url: source,
    variant: 'original', dimensions: details,
  }
  const small: IllustrationAsset | undefined = details?.small && {
    url: source.replace(/\.webp$/, '-sm.webp'), variant: 'small', dimensions: details.small,
  }
  return { original, small }
}

export function illustrationDevice() {
  const device = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } }
  const constrained = Boolean(device.connection?.saveData || /^(slow-)?2g$/.test(device.connection?.effectiveType ?? '') ||
    (device.deviceMemory !== undefined && device.deviceMemory <= 2))
  return { constrained, density: Math.min(window.devicePixelRatio || 1, constrained ? 1.5 : 3) }
}

export function selectIllustration(assets: ReturnType<typeof illustrationAssets>, cssWidth: number, density: number) {
  return assets.small && cssWidth * density <= assets.small.dimensions!.width ? assets.small : assets.original
}

export function createIllustrationCache(onChange: () => void, constrained = illustrationDevice().constrained) {
  const entries = new Map<string, Entry>()
  const maxBytes = (constrained ? 18 : 40) * 1024 ** 2
  const maxCount = constrained ? 5 : 10
  const maxConcurrent = constrained ? 1 : 2
  let protectedUrls = new Set<string>()
  let sequence = 0
  let active = 0
  let idle: number | undefined
  let disposed = false
  let observe: ((event: IllustrationPreparationEvent) => void) | undefined

  const footprint = (entry: Entry) => entry.image ? entry.image.naturalWidth * entry.image.naturalHeight * bytesPerPixel : 0
  const release = (entry: Entry) => {
    if (!entry.image) return
    entry.image.onload = entry.image.onerror = null
    entry.image.removeAttribute('src')
    entry.image = undefined
  }
  const evict = () => {
    const ready = [...entries.values()].filter(entry => entry.state === 'ready')
    let bytes = ready.reduce((total, entry) => total + footprint(entry), 0)
    let count = ready.length
    if (count <= maxCount && bytes <= maxBytes) return
    ready.sort((a, b) => a.used - b.used)
    for (const entry of ready) {
      if (count <= maxCount && bytes <= maxBytes) break
      if (protectedUrls.has(entry.asset.url) || entry.image?.isConnected) continue
      bytes -= footprint(entry)
      count--
      release(entry)
      entries.delete(entry.asset.url)
    }
  }

  const start = (entry: Entry) => {
    active++
    const image = new Image()
    image.decoding = 'async'
    image.fetchPriority = entry.priority === 'background' ? 'low' : 'high'
    entry.image = image
    entry.started = performance.now()
    entry.state = 'downloading'
    const finish = (ready: boolean) => {
      if (disposed) return
      entry.finished = performance.now()
      entry.state = ready ? 'ready' : 'error'
      entry.used = ++sequence
      if (import.meta.env.DEV) observe?.({ kind: ready ? 'decoded' : 'error', timeMs: entry.finished, asset: entry.asset, priority: entry.priority })
      if (!ready) release(entry)
      active--
      evict()
      onChange()
      pump()
    }
    image.onerror = () => finish(false)
    image.onload = () => {
      image.onload = image.onerror = null
      entry.downloaded = performance.now()
      entry.state = 'decoding'
      if (import.meta.env.DEV) observe?.({ kind: 'downloaded', timeMs: entry.downloaded, asset: entry.asset, priority: entry.priority })
      onChange()
      void image.decode().then(() => finish(true), () => finish(false))
    }
    if (import.meta.env.DEV) observe?.({ kind: 'download-start', timeMs: entry.started, asset: entry.asset, priority: entry.priority })
    image.src = entry.asset.url
    onChange()
  }

  const queued = () => [...entries.values()].filter(entry => entry.state === 'queued')
    .sort((a, b) => rank[a.priority] - rank[b.priority])
  function pump() {
    if (disposed || active >= maxConcurrent) return
    for (const entry of queued()) {
      if (active >= maxConcurrent) break
      if (entry.priority !== 'background') start(entry)
      else if (!active && !constrained && idle === undefined) {
        const run = () => {
          idle = undefined
          if (!disposed && !active) {
            const next = queued()[0]
            if (next) start(next)
          }
        }
        idle = typeof requestIdleCallback === 'function' ? requestIdleCallback(run, { timeout: 800 })
          : window.setTimeout(run, 80)
      }
    }
  }

  return {
    plan(requests: readonly IllustrationRequest[], retain: ReadonlySet<string>) {
      const priorities = new Map<string, IllustrationRequest>()
      for (const request of requests) {
        const previous = priorities.get(request.asset.url)
        if (!previous || rank[request.priority] < rank[previous.priority]) priorities.set(request.asset.url, request)
      }
      protectedUrls = new Set(retain)
      for (const entry of entries.values()) {
        const next = priorities.get(entry.asset.url)
        if (!next && entry.state === 'queued') entries.delete(entry.asset.url)
        if (!next) continue
        entry.priority = next.priority
        if (entry.state === 'downloading' && entry.image) entry.image.fetchPriority = next.priority === 'background' ? 'low' : 'high'
        priorities.delete(entry.asset.url)
      }
      for (const [url, request] of priorities) entries.set(url, { ...request, state: 'queued', used: 0 })
      evict()
      pump()
    },
    ready(asset: IllustrationAsset | undefined) {
      const entry = asset && entries.get(asset.url)
      if (entry?.state !== 'ready') return
      entry.used = ++sequence
      return entry.image
    },
    setObserver(listener?: (event: IllustrationPreparationEvent) => void) {
      if (import.meta.env.DEV) observe = listener
    },
    inspect(asset: IllustrationAsset) {
      const entry = entries.get(asset.url)
      return { asset, state: entry?.state ?? 'absent', downloaded: entry?.downloaded !== undefined,
        decoded: entry?.state === 'ready', ready: entry?.state === 'ready' }
    },
    failed(asset: IllustrationAsset) { return entries.get(asset.url)?.state === 'error' },
    evict,
    snapshot() {
      const cached = [...entries.values()].filter(entry => entry.state === 'ready')
      return { cached: cached.length, bytes: cached.reduce((total, entry) => total + footprint(entry), 0),
        maxBytes, queue: queued(), entries: [...entries.values()] }
    },
    dispose() {
      disposed = true
      if (idle !== undefined) {
        if (typeof cancelIdleCallback === 'function') cancelIdleCallback(idle)
        else window.clearTimeout(idle)
      }
      for (const entry of entries.values()) release(entry)
      entries.clear()
    },
  }
}
