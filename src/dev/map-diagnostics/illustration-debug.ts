import type { bindIllustrations } from '../../modules/orchestra-map/illustrations/illustrations'
import './illustration-debug.css'

const sizes = (bytes: number) => `${(bytes / 1024 ** 2).toFixed(1)} MiB`
const elapsed = (end?: number, start?: number) => end !== undefined && start !== undefined ? `${Math.round(end - start)} ms` : '—'
const name = (url: string) => url.split('/').at(-1)

export function bindIllustrationDebug(host: HTMLElement, illustrations: ReturnType<typeof bindIllustrations>) {
  const panel = document.createElement('pre')
  panel.className = 'map-illustration-debug'
  panel.hidden = true
  panel.setAttribute('aria-hidden', 'true')
  host.append(panel)
  let timer: number | undefined
  const draw = () => {
    const { destination, preferred, displayed, readyAtStart, firstPrepared, cached, bytes, maxBytes, queue, entries } =
      illustrations.snapshot()
    const lines = [
      `Illustration  ${destination ?? '/'}`,
      `Selected      ${preferred ? `${name(preferred.url)} (${preferred.variant})` : '—'}`,
      `Displaying    ${displayed ? name(displayed.url) : '—'}`,
      `At zoom start ${preferred ? readyAtStart ? 'ready' : 'waiting' : '—'}    prepared ${elapsed(firstPrepared, 0)}`,
      `Decoded cache ${cached} · ${sizes(bytes)} / ${sizes(maxBytes)}`,
      '',
    ]
    for (const entry of entries.filter(entry => entry.asset.url === preferred?.url ||
      entry.asset.url === displayed?.url || entry.state === 'downloading' || entry.state === 'decoding')) {
      const { asset, image, started, downloaded, finished, state, priority } = entry
      const width = image?.naturalWidth || asset.dimensions?.width
      const height = image?.naturalHeight || asset.dimensions?.height
      lines.push(`${name(asset.url)}  ${width && height ? `${width}×${height}` : '—'}  ${priority}`,
        `  Download ${state === 'downloading' ? 'active' : elapsed(downloaded, started)} · decode ${state === 'decoding' ? 'active' : elapsed(finished, downloaded)} · ${state === 'ready' ? 'render-ready' : state}`)
    }
    lines.push('', `Queue (${queue.length})`, ...queue.map(entry => `  ${entry.priority}  ${name(entry.asset.url)}`))
    const text = lines.join('\n')
    if (text !== panel.textContent) panel.textContent = text
  }
  const hide = () => {
    panel.hidden = true
    window.clearInterval(timer)
    timer = undefined
  }
  return {
    toggle() {
      if (!panel.hidden) return hide()
      panel.hidden = false
      draw()
      timer = window.setInterval(draw, 200)
    },
    dispose() {
      hide()
      panel.remove()
    },
  }
}
