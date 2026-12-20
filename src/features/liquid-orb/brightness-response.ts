import { instrumentActivityAt, orchestraIntensityAt, type ActivityProfile } from '../listening/activity-profile.ts'
import { profileAttackAt } from './attack-response.ts'
import type { BrightnessResponseSettings } from './config.ts'

export { advanceBrightnessEnvelope, brightnessSignal, type BrightnessEnvelope } from './brightness-envelope.ts'

const clamp = (value: number) => Math.max(0, Math.min(1, value))

export function sampleBrightnessActivity(
  profile: ActivityProfile | null, track: string, audibleTime: number, playing: boolean,
  settings: BrightnessResponseSettings,
) {
  if (!profile || !playing) return { intensity: 0, attack: 0 }
  // A visual-only lead on the existing audible clock; audio scheduling is untouched.
  const time = Math.max(0, audibleTime + settings.leadMs / 1000)
  if (time >= profile.duration) return { intensity: 0, attack: 0 }
  const sample = (at: number) => {
    if (track === 'orchestra') return orchestraIntensityAt(profile, at)
    const activity = instrumentActivityAt(profile, track, at, true)
    return activity.active ? activity.intensity : 0
  }
  const intensity = clamp(sample(time))
  const onsets = profile.onsets?.[track]
  if (onsets) {
    // Binary lookup remains correct on seeks and source changes; an empty list
    // intentionally disables synthetic envelope-derived attacks for this track.
    let low = 0, high = onsets.length - 1, found = -1
    while (low <= high) {
      const middle = (low + high) >> 1
      if (onsets[middle].time <= time) { found = middle; low = middle + 1 } else high = middle - 1
    }
    const onset = found >= 0 ? onsets[found] : null
    const attack = onset && time - onset.time < settings.pulseWindowMs / 1000 ? clamp(onset.strength) : 0
    return { intensity, attack: intensity > 0 ? attack : 0 }
  }
  const previous = sample(time - settings.lookbackMs / 1000)
  const rise = clamp((intensity - previous - settings.noiseFloor) / settings.fullRise)
  return {
    intensity,
    attack: intensity > 0 ? Math.max(rise, profileAttackAt(profile, track, time)) : 0,
  }
}
