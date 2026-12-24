import type { InspectorMediaIntent } from '../../modules/instrument-inspector'
import { listeningEngine } from '../../modules/audio-engine'

// A technique demonstration and the main orchestral playback must not
// compete. `epoch` (the store's own "a real reposition happened" counter)
// only bumps on seek, not on pause/play — it can't tell us "did the user
// touch the transport while we were holding it paused." A subscription can:
// if status changes for any reason other than our own call below while the
// demo holds it, that's an explicit user decision, and resuming on close
// would override it.
let resumeOnClose = false
let unsubscribeUserOverride: (() => void) | undefined

function stopWatchingForOverride() {
  unsubscribeUserOverride?.()
  unsubscribeUserOverride = undefined
}

export function pauseMainPlaybackForDemo() {
  if (listeningEngine.transportSnapshot().status !== 'playing') return
  resumeOnClose = true
  listeningEngine.pause()
  stopWatchingForOverride()
  unsubscribeUserOverride = listeningEngine.subscribeTransport(() => {
    if (listeningEngine.transportSnapshot().status === 'paused') return
    resumeOnClose = false
    stopWatchingForOverride()
  })
}

export function resumeMainPlaybackAfterDemo() {
  stopWatchingForOverride()
  if (resumeOnClose) listeningEngine.play()
  resumeOnClose = false
}

export function createInspectorMediaPolicy() {
  const active = new Set<symbol>()
  return ({ phase, source }: InspectorMediaIntent) => {
    if (phase === 'start') {
      if (active.size === 0) pauseMainPlaybackForDemo()
      active.add(source)
    } else if (active.delete(source) && active.size === 0) {
      resumeMainPlaybackAfterDemo()
    }
  }
}
