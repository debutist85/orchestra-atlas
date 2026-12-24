import { gateAt, intensityAt, latestOnsetAt, orchestraIntensityAt, type ActivityProfile } from '../../audio-engine/activity/activity-profile.ts'
import { profileAttackAt } from './attack-response.ts'
import type { BrightnessResponseSettings } from './config.ts'

export { advanceBrightnessEnvelope, brightnessSignal, type BrightnessEnvelope } from './brightness-envelope.ts'

const clamp = (value: number) => Math.max(0, Math.min(1, value))

export type BrightnessSample = { intensity: number; attack: number }

function gatedIntensity(profile: ActivityProfile, track: string, time: number) {
  if (track === 'orchestra') return orchestraIntensityAt(profile, time)
  const gates = profile.gates?.[track]
  return gates && !gateAt(gates, time) ? 0 : intensityAt(profile, track, time)
}

export function sampleBrightnessActivity(
  profile: ActivityProfile | null, track: string, audibleTime: number, playing: boolean,
  settings: BrightnessResponseSettings, output: BrightnessSample = { intensity: 0, attack: 0 },
) {
  output.intensity = 0
  output.attack = 0
  if (!profile || !playing) return output
  // A visual-only lead on the existing audible clock; audio scheduling is untouched.
  const time = Math.max(0, audibleTime + settings.leadMs / 1000)
  if (time >= profile.duration) return output
  const intensity = clamp(gatedIntensity(profile, track, time))
  output.intensity = intensity
  if (intensity <= 0) return output
  const onsets = profile.onsets?.[track]
  if (onsets) {
    // An empty explicit onset list intentionally disables derived attacks.
    const onset = latestOnsetAt(onsets, time)
    output.attack = onset && time - onset.time < settings.pulseWindowMs / 1000 ? clamp(onset.strength) : 0
  } else {
    const previous = gatedIntensity(profile, track, time - settings.lookbackMs / 1000)
    const rise = clamp((intensity - previous - settings.noiseFloor) / settings.fullRise)
    output.attack = Math.max(rise, profileAttackAt(profile, track, time))
  }
  return output
}
