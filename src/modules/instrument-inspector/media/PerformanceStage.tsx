import { useAnatomyStore } from '../inspector-session'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'

import { OrchestraFanLoader } from '../../../components/OrchestraFanLoader'
import { useStore } from 'zustand'
import { performanceEmbedOrigin, performanceEmbedUrl, type InstrumentPerformance } from '../content/explorable-instruments'
import { useInspectorSession, useMediaActivity } from '../inspector-session'
import { minimapClearance } from './performance-layout'
import { createCanvasGestures } from '../../../lib/model-inspector'
import { usePerformanceHistory } from './performance-history'

// Space kept between the minimap and the video, and the panel's own margin.
const MINIMAP_GAP = 16

type FullscreenFrame = HTMLIFrameElement & { webkitRequestFullscreen?: () => void }

// iPhone Safari cannot put an element (an iframe) into fullscreen; the
// button is left out there rather than offered and failing.
function canFullscreen() {
  const doc = document as Document & { webkitFullscreenEnabled?: boolean }
  return Boolean(doc.fullscreenEnabled || doc.webkitFullscreenEnabled)
}

function requestFrameFullscreen(frame: FullscreenFrame | null) {
  if (!frame) return
  if (frame.requestFullscreen) void frame.requestFullscreen().catch(() => {})
  else frame.webkitRequestFullscreen?.()
}

// Reveal the picture when it is actually moving: the iframe's load event
// comes while the player is still black, so a fade then would be invisible.
// Fallback for a blocked autoplay, which leaves the player waiting for a tap.
const REVEAL_FALLBACK_MS = 3000
const PLAYER_LOAD_TIMEOUT_MS = 12000
// Into the fan loader's 2.6s cycle: the inner arcs are drawn on arrival.
const LOADER_START_OFFSET = 1.2

// The embed's postMessage protocol (what the YouTube IFrame API wraps):
// after a "listening" handshake the player sends its state.
const PLAYER_ENDED = 0
const PLAYER_PLAYING = 1
const PLAYER_BUFFERING = 3

function playerMessage(data: unknown) {
  if (typeof data !== 'string') return undefined
  try {
    const message = JSON.parse(data) as { event?: unknown; info?: unknown } | null
    if (message?.event === 'onError') return { failed: true }
    if (message?.event === 'onReady' || message?.event === 'initialDelivery') return {}
    if (message?.event === 'onStateChange' && typeof message.info === 'number') return { state: message.info }
    if (message?.event === 'infoDelivery' && typeof message.info === 'object' && message.info) {
      const state = (message.info as { playerState?: unknown }).playerState
      if (typeof state === 'number') return { state }
    }
  } catch {
    // Other frames' messages need not be JSON.
  }
}

type VideoProps = { performance: InstrumentPerformance; instrumentName: string }

function PerformanceVideo({ performance, instrumentName }: VideoProps) {
  const activity = useMediaActivity('performance')
  const frameRef = useRef<HTMLIFrameElement>(null)
  const figureRef = useRef<HTMLElement>(null)
  const creditRef = useRef<HTMLElement>(null)
  const [fullscreen] = useState(canFullscreen)
  const [loaded, setLoaded] = useState(false)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const fail = useCallback(() => {
    setFailed(true)
    activity.end()
  }, [activity])

  useEffect(() => {
    if (loaded || failed) return
    const timeout = window.setTimeout(fail, PLAYER_LOAD_TIMEOUT_MS)
    return () => window.clearTimeout(timeout)
  }, [fail, failed, loaded])
  // The player's state is only used for the reveal and captions below; the orchestra
  // simply yields for as long as the video is on screen.
  useEffect(() => {
    // Defer this lease until the panel survives development effect replay.
    let closed = false
    queueMicrotask(() => { if (!closed) activity.start() })
    return () => {
      closed = true
      activity.end()
    }
  }, [activity])

  useEffect(() => {
    if (!loaded || failed) return
    const frame = frameRef.current?.contentWindow
    if (!frame) return
    const send = (message: object) => frame.postMessage(JSON.stringify({ ...message, id: 'performance', channel: 'widget' }), performanceEmbedOrigin)
    let answered = false
    let ended = false
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== performanceEmbedOrigin || event.source !== frame) return
      const message = playerMessage(event.data)
      if (message?.failed) { fail(); return }
      if (!message) return
      answered = true
      const state = message?.state
      if (state === PLAYER_ENDED) ended = true
      // `start` only applies to the first load; YouTube's replay restarts at
      // 0:00, so return to the instrument's passage as soon as it does.
      if (ended && (state === PLAYER_PLAYING || state === PLAYER_BUFFERING)) {
        ended = false
        send({ event: 'command', func: 'seekTo', args: [performance.startSeconds, true] })
      }
      if (state !== PLAYER_PLAYING) return
      activity.start()
      setReady(true)

    }
    window.addEventListener('message', onMessage)
    // The player may not be listening yet when the frame loads; repeat the
    // handshake until it answers, as the official API does.
    const listen = () => {
      if (answered) return
      send({ event: 'listening' })
      send({ event: 'command', func: 'addEventListener', args: ['onError'] })
    }
    listen()
    const handshake = window.setInterval(listen, 250)
    const fallback = window.setTimeout(() => setReady(true), REVEAL_FALLBACK_MS)
    const handshakeDeadline = window.setTimeout(() => { if (!answered) fail() }, PLAYER_LOAD_TIMEOUT_MS)
    return () => {
      send({ event: 'command', func: 'stopVideo', args: [] })
      window.removeEventListener('message', onMessage)
      window.clearInterval(handshake)
      window.clearTimeout(fallback)
      window.clearTimeout(handshakeDeadline)
    }
  }, [activity, fail, failed, loaded, performance.startSeconds])

  useLayoutEffect(() => {
    const figure = figureRef.current
    const credit = creditRef.current
    if (!figure || !credit) return
    const measure = () => figure.style.setProperty('--performance-credit-height', `${credit.offsetHeight}px`)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(credit)
    return () => observer.disconnect()
  }, [failed])

  if (failed) return <p className="instrument-performance__error" role="status" data-performance-content>
    This performance could not be loaded.
  </p>

  return <>
    {/* Centered on the panel itself, not on the (offset) video frame. It
        often shows for only a second or so, so it starts mid-cycle (already
        drawn) and fades out as the video fades in rather than vanishing. */}
    <div className={`instrument-performance__loader absolute top-1/2 left-1/2 z-[1] -translate-x-1/2 -translate-y-1/2${ready ? ' is-done' : ''}`} aria-hidden={ready || undefined}>
      <OrchestraFanLoader label="Loading performance" startOffset={LOADER_START_OFFSET} />
    </div>
    <figure ref={figureRef} className="instrument-performance__figure">
      <div className="instrument-performance__video">
        <div className="relative aspect-video w-full" data-performance-content>
          <iframe
            ref={frameRef}
            className={`instrument-performance__media absolute inset-0 block size-full border-0 opacity-0${ready ? ' is-ready' : ''}`}
            src={performanceEmbedUrl(performance, window.location.origin)}
            title={`${performance.performer}, ${instrumentName}, ${performance.ensemble}`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            onLoad={() => setLoaded(true)}
            onError={fail}
          />
        </div>
        <figcaption ref={creditRef} data-performance-content className={`instrument-performance__caption flex items-center justify-between gap-4 opacity-0${ready ? ' is-ready' : ''} text-[clamp(0.62rem,0.52rem+0.2vw,0.75rem)] leading-[1.5] tracking-[0.2em] text-dust uppercase`}>
          <span>{performance.ensemble} · {performance.performer}</span>
          {fullscreen && (
            <button type="button"
              className="-mr-[12px] grid size-[44px] shrink-0 cursor-pointer place-items-center border-0 bg-transparent p-0 text-dust hover:text-ivory focus-visible:text-ivory focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-focus focus-visible:-outline-offset-2"
              aria-label="Watch fullscreen"
              onClick={() => requestFrameFullscreen(frameRef.current)}>
              {/* Lucide Maximize. Provenance and license: public/licenses/lucide.txt. */}
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M8 3H5a2 2 0 0 0-2 2v3" />
                <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
                <path d="M3 16v3a2 2 0 0 0 2 2h3" />
                <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
              </svg>
            </button>
          )}
        </figcaption>
      </div>
    </figure>
  </>
}

// The video owns the slide. Navigation stays in the Inspector's fixed
// coordinate space alongside the existing miniature.
export function PerformanceStage({ id, performance, instrumentName, browserHistory = false }: {
  id: string; performance: InstrumentPerformance; instrumentName: string; browserHistory?: boolean
}) {
  const session = useInspectorSession()
  const open = useAnatomyStore(state => state.performanceOpen)
  const phase = useStore(session.performancePresentation)
  const minimap = useStore(session.layoutStore, state => state.contextualMap ?? null)
  const panelRef = useRef<HTMLDivElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  const [reserved, setReserved] = useState({ left: 0, top: 0 })
  const close = useAnatomyStore(state => state.closePerformance)
  const dismiss = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    close()
  }
  usePerformanceHistory(id, open, browserHistory, close)
  useLayoutEffect(() => session.anatomyStore.subscribe((next, previous) => {
    if (next.performanceOpen && !previous.performanceOpen && document.activeElement instanceof HTMLElement) {
      returnFocus.current ??= document.activeElement
    }
  }), [session])

  useLayoutEffect(() => {
    if (open) {
      returnFocus.current ??= document.activeElement instanceof HTMLElement ? document.activeElement : null
      closeButton.current?.focus({ preventScroll: true })
      return
    }
    if (phase !== 'overview' || !returnFocus.current) return
    const active = document.activeElement
    if (active === document.body || active === closeButton.current) returnFocus.current.focus({ preventScroll: true })
    returnFocus.current = null
  }, [open, phase])

  useLayoutEffect(() => {
    const panel = panelRef.current
    if (!open || !panel) return
    const protectedTarget = (event: Event) =>
      event.target instanceof Element && Boolean(event.target.closest('[data-performance-content]'))
    let fromContent = false
    const down = (event: PointerEvent) => { fromContent = protectedTarget(event) }
    panel.addEventListener('pointerdown', down)
    const release = createCanvasGestures(panel, {
      onTap: event => fromContent || protectedTarget(event),
      onClick: event => {
        if (protectedTarget(event)) return
        event.stopPropagation()
        close()
      },
    })
    return () => { panel.removeEventListener('pointerdown', down); release() }
  }, [close, open])

  useLayoutEffect(() => {
    const panel = panelRef.current
    const stage = panel?.offsetParent
    if (!open || !panel || !(stage instanceof HTMLElement)) return
    const measure = () => {
      const bounds = stage.getBoundingClientRect()
      const rest = { left: bounds.right - panel.offsetWidth, top: bounds.top + panel.offsetTop, width: panel.offsetWidth, height: panel.offsetHeight }
      const landscape = panel.offsetWidth >= panel.offsetHeight
      const left = minimapClearance(rest, minimap, MINIMAP_GAP)
      const miniBottom = !landscape && minimap ? minimap.top + minimap.height - rest.top + MINIMAP_GAP : 0
      const top = Math.max(miniBottom, (closeButton.current?.offsetTop ?? 0) + (closeButton.current?.offsetHeight ?? 0))
      setReserved(previous => previous.left === left && previous.top === top ? previous : { left, top })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(panel)
    if (closeButton.current) observer.observe(closeButton.current)
    return () => observer.disconnect()
  }, [open, minimap])

  return <>
    <div ref={panelRef} id={id} role="region" aria-label={`${instrumentName} performance`}
      className="instrument-demo instrument-performance absolute top-0 right-0 z-[4] h-full w-full overflow-hidden bg-(--stage-background)"
      style={{ '--performance-reserved-left': `${reserved.left}px`,
        '--performance-reserved-top': `${reserved.top}px` } as CSSProperties}
      data-open={open} aria-hidden={!open || undefined} inert={!open}>
      {open && <PerformanceVideo performance={performance} instrumentName={instrumentName} />}
    </div>
    {open && minimap && <button type="button" className="atlas-miniature-return instrument-performance__minimap"
      style={minimap} aria-label="Return to instrument Inspector" onClick={dismiss} />}
    <button ref={closeButton} type="button" className="instrument-performance__close"
      aria-label="Close performance" hidden={!open} onClick={dismiss}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
        <path d="m6 6 12 12M18 6 6 18" />
      </svg>
    </button>
  </>
}
