import { useStore } from 'zustand'
import { defaultPlaybackStore as store } from '../features/listening/default-session-state'
import type { createPlaybackStore } from '../features/listening/playback-state'

export type { PlaybackState, PlaybackStatus } from '../features/listening/playback-state'

type State = ReturnType<ReturnType<typeof createPlaybackStore>['getState']>
export const usePlaybackStore = Object.assign(
  <T = State>(selector?: (state: State) => T) => useStore(store, selector as (state: State) => T),
  store,
)
