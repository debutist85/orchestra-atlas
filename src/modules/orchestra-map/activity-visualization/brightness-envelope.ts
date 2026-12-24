import type { BrightnessResponseSettings } from './config.ts'

export type BrightnessEnvelope = { intensity: number; pulse: number }
const clamp = (value: number) => Math.max(0, Math.min(1, value))

function follow(current: number, target: number, delta: number, riseMs: number, fallMs: number) {
  const seconds = Math.max(1, target > current ? riseMs : fallMs) / 1000
  return current + (target - current) * (1 - Math.exp(-Math.max(0, delta) / seconds))
}

export function advanceBrightnessEnvelope(
  envelope: BrightnessEnvelope, intensity: number, attack: number, delta: number,
  settings: BrightnessResponseSettings,
) {
  envelope.intensity = follow(envelope.intensity, clamp(intensity), delta, settings.riseMs, settings.fallMs)
  envelope.pulse = follow(envelope.pulse, clamp(attack), delta, settings.pulseRiseMs, settings.pulseFallMs)
}

export function brightnessSignal(envelope: BrightnessEnvelope, settings: BrightnessResponseSettings) {
  const level = clamp(envelope.intensity) ** settings.contrast
  // A concave curve lifts quiet playing. Accents use only the remaining headroom,
  // so sustained loudness and attack pulses can never stack past the visual ceiling.
  const accent = clamp(clamp(envelope.pulse) * settings.pulseStrength)
  return clamp(level + (1 - level) * accent)
}
