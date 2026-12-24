import { useStore } from 'zustand'
import { defaultPlaybackStore as store } from '../../modules/audio-engine/playback/default-session-state'
import type { createPlaybackStore } from '../../modules/audio-engine/playback/playback-state'

export type { PlaybackState, PlaybackStatus } from '../../modules/audio-engine/playback/playback-state'

type State = ReturnType<ReturnType<typeof createPlaybackStore>['getState']>
export const usePlaybackStore = Object.assign(
  <T = State>(selector?: (state: State) => T) => useStore(store, selector as (state: State) => T),
  store,
)
