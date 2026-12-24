import { useStore } from 'zustand'
import { defaultListeningLoadStore as store } from '../features/listening/default-session-state'
import type { createListeningLoadStore } from '../features/listening/load-state'

export type { ListeningLoadState, ListeningLoadStatus } from '../features/listening/load-state'

type State = ReturnType<ReturnType<typeof createListeningLoadStore>['getState']>
export const useListeningLoadStore = Object.assign(
  <T = State>(selector?: (state: State) => T) => useStore(store, selector as (state: State) => T),
  store,
)
