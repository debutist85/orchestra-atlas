import { useStore } from 'zustand'
import { defaultListeningLoadStore as store } from '../../modules/audio-engine/playback/default-session-state'
import type { createListeningLoadStore } from '../../modules/audio-engine/playback/load-state'

export type { ListeningLoadState, ListeningLoadStatus } from '../../modules/audio-engine/playback/load-state'

type State = ReturnType<ReturnType<typeof createListeningLoadStore>['getState']>
export const useListeningLoadStore = Object.assign(
  <T = State>(selector?: (state: State) => T) => useStore(store, selector as (state: State) => T),
  store,
)
