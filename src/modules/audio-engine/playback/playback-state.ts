import { createStore } from 'zustand/vanilla'
import { clampPlaybackPosition, defaultPlayback } from './playback'

export type PlaybackStatus = 'paused' | 'playing'
export type PlaybackState = {
  status: PlaybackStatus
  hasStarted: boolean
  hasScheduledPlayback: boolean
  position: number
  duration: number
  tempoBpm: number
  epoch: number
}

type PlaybackStore = PlaybackState & {
  play: () => void
  pause: () => void
  toggle: () => void
  seek: (position: number) => void
  setClock: (position: number, exact?: boolean) => void
  setDuration: (duration: number) => void
  confirmPlayback: () => void
}

const initial: PlaybackState = {
  status: 'paused',
  hasStarted: false,
  hasScheduledPlayback: false,
  position: 0,
  duration: defaultPlayback.duration,
  tempoBpm: defaultPlayback.tempoBpm,
  epoch: 0,
}

export const createPlaybackStore = () => createStore<PlaybackStore>((set) => ({
  ...initial,
  play: () => set(state => ({
    status: 'playing',
    hasStarted: true,
    position: state.position >= state.duration ? 0 : state.position,
    epoch: state.position >= state.duration ? state.epoch + 1 : state.epoch,
  })),
  pause: () => set({ status: 'paused' }),
  confirmPlayback: () => set(state => state.hasScheduledPlayback ? state : { hasScheduledPlayback: true }),
  toggle: () => set(state => state.status === 'playing'
    ? { status: 'paused' }
    : {
      status: 'playing',
      hasStarted: true,
      position: state.position >= state.duration ? 0 : state.position,
      epoch: state.position >= state.duration ? state.epoch + 1 : state.epoch,
    }),
  seek: position => set(state => ({
    position: clampPlaybackPosition(position, state.duration),
    epoch: state.epoch + 1,
  })),
  setClock: (position, exact = false) => set(state => {
    const next = clampPlaybackPosition(position, state.duration)
    if (next >= state.duration && state.status === 'playing') return { position: state.duration, status: 'paused' }
    return next === state.position || (!exact && Math.abs(next - state.position) < 0.03) ? state : { position: next }
  }),
  setDuration: duration => set(state => {
    const next = Math.max(0, Number.isFinite(duration) ? duration : 0)
    return {
      duration: next,
      position: clampPlaybackPosition(state.position, next),
    }
  }),
}))
