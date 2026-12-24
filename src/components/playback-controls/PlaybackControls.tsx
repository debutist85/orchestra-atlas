import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'

import { defaultPlayback, formatPlaybackTime } from '../../modules/audio-engine/playback/playback'
import { listeningEngine } from '../../modules/audio-engine/listening-engine'
import './playback-controls.css'

type PlaybackEngine = Pick<typeof listeningEngine,
  'transportSnapshot' | 'subscribeTransport' | 'loadSnapshot' | 'subscribeLoad' | 'play' | 'pause' | 'seek' | 'pulseLevels'>

export function PlaybackControls({ engine = listeningEngine, onRetry }: { engine?: PlaybackEngine; onRetry?: () => void } = {}) {
  const { status, hasStarted, position, duration } = useSyncExternalStore(engine.subscribeTransport, engine.transportSnapshot)
  const load = useSyncExternalStore(engine.subscribeLoad, engine.loadSnapshot)
  const { seek } = engine
  const pulsesRef = useRef<HTMLDivElement>(null)
  const ready = load.status === 'ready'
  const playing = ready && status === 'playing'

  // The range input's onChange fires continuously while dragging (it's the
  // native `input` event, not `change`), and seek() bumps epoch on every
  // call — committing on every one of those fired a real chunk-preload
  // fetch cycle for every intermediate position swept through, not just the
  // final target. While actively dragging (tracked via pointer down/up),
  // only update this local value for visual feedback; commit the real
  // seek() once on release. Keyboard stepping (no pointerdown involved)
  // still commits immediately, so arrow-key nudges stay responsive.
  const [scrubPosition, setScrubPosition] = useState<number | null>(null)
  const isDragging = useRef(false)
  const displayPosition = scrubPosition ?? position
  const progress = duration > 0 ? displayPosition / duration : 0

  const commitScrub = (event: ReactPointerEvent<HTMLInputElement>) => {
    if (!isDragging.current) return
    isDragging.current = false
    // A plain click on the thumb (pointerdown/up with no movement) never
    // fires onChange, so scrubPosition stays null — only seek if the value
    // actually changed during the drag, or every simple click would bump
    // epoch and trigger a full reconcile cycle for no real change.
    if (scrubPosition !== null) seek(Number(event.currentTarget.value))
    setScrubPosition(null)
  }

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const bars = pulsesRef.current?.children
    if (!playing || !bars) return
    let frame = 0
    const reset = () => {
      for (const bar of bars) (bar as HTMLElement).style.removeProperty('scale')
    }
    const draw = () => {
      frame = requestAnimationFrame(draw)
      const levels = engine.pulseLevels()
      for (let index = 0; index < bars.length; index++) {
        // Tailwind's scale-y-* utility sets the CSS `scale` property, not a
        // `transform: scaleY(...)` function — the two compose independently
        // rather than one overriding the other, so writing `transform` here
        // left the class's own scale-y-[0.16] still multiplying in underneath
        // every frame (0.16 * our value), which is why raising our value had
        // almost no visible effect. Set the same `scale` property instead so
        // this actually replaces the class's value.
        (bars[index] as HTMLElement).style.scale = `1 ${levels[index] ?? 0.16}`
      }
    }
    const updateMotion = () => {
      cancelAnimationFrame(frame)
      if (reduced.matches) reset()
      else frame = requestAnimationFrame(draw)
    }
    reduced.addEventListener('change', updateMotion)
    updateMotion()
    return () => {
      reduced.removeEventListener('change', updateMotion)
      cancelAnimationFrame(frame)
      reset()
    }
  }, [engine, playing])

  // Rendering the toggle/pulses immediately but the scrubber only once ready
  // shifted the transport layout the moment loading finished. Wait for a
  // resolved status (ready or error) and show the whole interface — or just
  // the error message — as a single, layout-stable reveal instead.
  if (load.status === 'loading') return null

  return (
    <fieldset className="playback box-border w-[min(100%,29rem)] max-w-full [@container_atlas-canvas_(max-width:600px)]:w-full gap-[0.55rem] px-1 [@container_atlas-canvas_(max-width:600px)]:gap-1 [@container_atlas-canvas_(max-width:600px)]:px-0 m-0 grid min-w-0 grid-cols-[48px_max-content_minmax(0,1fr)_max-content_auto] items-center border-0">
      <legend className="sr-only">Playback</legend>
      {load.status === 'error' ? (
        <div className="col-span-full flex min-h-11 items-center gap-3 text-[0.72rem] tracking-[0.04em] text-mist uppercase">
          <output role="status">Recording unavailable</output>
          {onRetry && <button type="button" className="pointer-events-auto min-h-11 px-2 focus-visible:outline-focus"
            onClick={onRetry}>Retry</button>}
        </div>
      ) : (
        <>
          <button
            type="button"
            className={[
              'playback__toggle pointer-events-auto grid size-12 min-h-0 min-w-12 place-items-center box-border rounded-full border-0 bg-transparent p-0 text-control-label tracking-control text-text-control uppercase whitespace-nowrap cursor-pointer transition-colors duration-200 ease-in-out disabled:cursor-default disabled:text-text-secondary enabled:hover:text-white enabled:hover:bg-white/12 focus-visible:outline-none focus-visible:shadow-[0_0_0_var(--focus-ring-width)_var(--color-focus)]',
              !hasStarted && 'playback__toggle--inviting',
            ].filter(Boolean).join(' ')}
            onClick={playing ? engine.pause : engine.play}
            aria-label={playing ? 'Pause' : 'Play'}
          >
            {playing
              ? (
                <svg className="block size-[25px] fill-current" viewBox="0 0 12 12" aria-hidden="true">
                  <rect x="2.2" y="1.5" width="2.4" height="9" />
                  <rect x="7.4" y="1.5" width="2.4" height="9" />
                </svg>
              )
              : (
                <svg className="block size-[25px] fill-current" viewBox="0 0 12 12" aria-hidden="true">
                  <path d="M3.2 1.4v9.2L10.4 6z" />
                </svg>
              )}
          </button>
          <span className="w-[2.5em] flex-none text-[0.8rem] tracking-[0.02em] leading-none text-mist tabular-nums" aria-hidden="true">{formatPlaybackTime(displayPosition)}</span>
          <input
            className="playback__progress pointer-events-auto h-4 w-full min-w-0 m-0 p-0 appearance-none bg-transparent cursor-pointer"
            type="range"
            min={0}
            max={duration}
            step={0.01}
            value={displayPosition}
            aria-label="Playback position"
            aria-valuetext={`${formatPlaybackTime(displayPosition)} of ${formatPlaybackTime(duration)}`}
            style={{ '--playback-progress': `${progress * 100}%` } as CSSProperties}
            onPointerDown={() => { isDragging.current = true }}
            onChange={event => {
              const value = Number(event.target.value)
              if (isDragging.current) setScrubPosition(value)
              else seek(value)
            }}
            onPointerUp={commitScrub}
            onPointerCancel={commitScrub}
          />
          <span className="w-[2.5em] flex-none text-right text-[0.8rem] tracking-[0.02em] leading-none text-mist tabular-nums" aria-hidden="true">{formatPlaybackTime(duration)}</span>
          <div ref={pulsesRef} className="flex items-end gap-[3px] h-[24px] px-[15px] pb-px" aria-hidden="true">
            {Array.from({ length: defaultPlayback.pulseCount }, (_, index) => (
              <span key={index} className="block w-[3px] h-[24px] origin-bottom bg-[rgb(239_239_234/75%)] scale-y-[0.16]" />
            ))}
          </div>
        </>
      )}
    </fieldset>
  )
}
