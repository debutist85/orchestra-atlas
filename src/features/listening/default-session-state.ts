import { createListeningLoadStore } from './load-state'
import { createPlaybackStore } from './playback-state'

// The default engine and legacy React hooks share these exact stores.
export const defaultPlaybackStore = createPlaybackStore()
export const defaultListeningLoadStore = createListeningLoadStore()
