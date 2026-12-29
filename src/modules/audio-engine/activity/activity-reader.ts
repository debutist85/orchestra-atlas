import { mediaUrl } from '../../../shared/utilities/media-url'
import { fetchActivityProfile, gateAt, intensityAt, latestOnsetAt, orchestraIntensityAt, type ActivityProfile } from './activity-profile'
import type { ExcerptDefinition } from '../resources/excerpt'
import type { OrchestraInstrument } from '../../../domain/orchestra'
import type { PlaybackStatus } from '../playback/playback-state'

export type ActivityFrame = {
  excerptId: string
  position: number
  status: PlaybackStatus
  epoch: number
  audibleStarted: boolean
  /** Borrowed normalized source weights, sampled with the requested visual lead. */
  audibleWeights?: ReadonlyMap<OrchestraInstrument, number>
  profileStatus: 'idle' | 'loading' | 'revised' | 'fallback' | 'unavailable'
  /** Borrowed profile data. Consumers must treat its arrays and objects as read-only. */
  profile: ActivityProfile | null
}

export type ActivitySample = {
  active: boolean
  intensity: number
  onset: Readonly<{ time: number; strength: number }> | null
}

export async function fetchExcerptActivity(excerpt: ExcerptDefinition, path: string, signal: AbortSignal) {
  const profile = await fetchActivityProfile(mediaUrl(path), signal)
  return profile.excerptId === excerpt.id ? profile : null
}

export function sampleActivityAt(frame: Readonly<ActivityFrame>, track: string, output: ActivitySample) {
  const { profile, position } = frame
  if (!profile || frame.status !== 'playing' || position >= profile.duration) {
    output.active = false
    output.intensity = 0
    output.onset = null
    return output
  }
  const intensity = track === 'orchestra' ? orchestraIntensityAt(profile, position) : intensityAt(profile, track, position)
  const gates = profile.gates?.[track]
  output.active = gates ? gateAt(gates, position) : intensity > 0
  output.intensity = intensity
  output.onset = latestOnsetAt(profile.onsets?.[track], position)
  return output
}

export function createActivityReader(excerpt: ExcerptDefinition) {
  let gain: ActivityProfile | null = null
  let revised: ActivityProfile | null = null
  let controller: AbortController | null = null
  let request: Promise<void> | null = null
  let finished = false
  let gainFinished = false
  const listeners = new Set<() => void>()
  const changed = () => { for (const listener of listeners) listener() }
  const frame: ActivityFrame = {
    excerptId: excerpt.id, position: 0, status: 'paused', epoch: 0, audibleStarted: false,
    profileStatus: 'idle', profile: null,
  }

  return {
    load() {
      if (request) return request
      const next = new AbortController()
      controller = next
      const path = excerpt.visualActivityUrl ?? excerpt.activityOutput.replace(/\.json$/, '.revised.json')
      request = fetchExcerptActivity(excerpt, path, next.signal).catch(() => null).then(profile => {
        if (next.signal.aborted) return
        revised = profile
        finished = true
        changed()
      })
      changed()
      return request
    },
    gainProfile(profile: ActivityProfile | null) {
      gain = profile
      gainFinished = true
      changed()
    },
    // One borrowed frame per session. Valid until the next read.
    read(position: number, status: PlaybackStatus, epoch: number, audibleStarted: boolean, audibleWeights?: ActivityFrame['audibleWeights']): Readonly<ActivityFrame> {
      frame.position = position
      frame.status = status
      frame.epoch = epoch
      frame.audibleStarted = audibleStarted
      frame.audibleWeights = audibleWeights
      frame.profile = revised ?? gain
      frame.profileStatus = revised ? 'revised' : gain ? 'fallback'
        : request && !finished ? 'loading' : finished || gainFinished ? 'unavailable' : 'idle'
      return frame
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    changed,
    dispose() {
      controller?.abort()
      controller = null
      request = null
      gain = revised = null
      finished = gainFinished = false
      frame.profile = null
      frame.audibleWeights = undefined
      frame.profileStatus = 'idle'
      listeners.clear()
    },
  }
}
