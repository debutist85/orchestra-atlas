import type { OrchestraInstrument } from '../../../domain/orchestra'
import type { ActivityFrame } from '../../audio-engine'
import { sampleBrightnessActivity, type BrightnessSample } from './brightness-response'
import { liquidOrbConfig } from './config'
import type { AudibleActivity } from '../rendering/audio-highlight'

export function createMapActivitySource(read: (visualLeadSeconds?: number) => Readonly<ActivityFrame>) {
  type Signal = AudibleActivity & BrightnessSample
  const buffers = [0, 1].map(() => ({ profile: null as ActivityFrame['profile'], activity: new Map<OrchestraInstrument, Signal>() }))
  let next = 0
  let instruments: OrchestraInstrument[] = []
  let lastProfile: ActivityFrame['profile'] = null
  const frame = { activity: buffers[0].activity, position: 0, playing: false, epoch: 0 }

  return () => {
    const response = liquidOrbConfig.brightnessResponse
    const { profile, position, status, epoch, audibleWeights } = read(response.leadMs / 1000)
    if (profile !== lastProfile) {
      lastProfile = profile
      instruments = Object.keys(profile?.instruments ?? {}) as OrchestraInstrument[]
    }
    // The scene retains the previous map for comparison. Fill the other
    // buffer so it can observe signal changes without per-node allocations.
    const buffer = buffers[next]
    next = 1 - next
    if (buffer.profile !== profile) {
      buffer.profile = profile
      buffer.activity.clear()
      for (const instrument of instruments) buffer.activity.set(instrument, { intensity: 0, active: false, attack: 0 })
    }
    frame.activity = buffer.activity
    frame.position = position
    frame.playing = status === 'playing'
    frame.epoch = epoch
    for (const instrument of instruments) {
      const signal = frame.activity.get(instrument)!
      const weight = audibleWeights ? audibleWeights.get(instrument) ?? 0 : 1
      sampleBrightnessActivity(profile, instrument, position, frame.playing && weight > 0, response, signal)
      signal.intensity *= weight
      signal.attack *= weight
      signal.active = signal.intensity > 0
    }
    return frame
  }
}
