export type OrbSettings = {
  speed: number; complexity: number; distortion: number; strands: number
  thickness: number; brightness: number; folds: number; ambient: number
  highlights: number; glow: number; glowRadius: number; opacity: number; color: string
}

// Shared art direction for /dev/liquid-orb and the instanced constellation.
// Instrument color comes from orchestra-map/config.ts (color band → instrument → section).
export const liquidOrbConfig = {
  material: {
    speed: .65, complexity: 1, distortion: 0, strands: 7,
    thickness: 1.5, brightness: 1, folds: 0, ambient: .2,
    highlights: 2.4, glow: .65, glowRadius: 1, opacity: 1, color: '#35c9ff',
  } satisfies OrbSettings,
  states: {
    dimmed: { opacity: .08, glow: .3, glowRadius: .75, speed: .55 },
    highlighted: { glowBoost: 3, glowRadiusBoost: .65, brightnessBoost: .5, ambient:.5 },
    selected: { brightnessMultiplier: 2 },
    // Playing intensity ranges; Idle shares dimmed speed and retains the base flow.
    playing: {
      speed: [.45, 2], distortion: [.55, 1.6], complexity: [.7, 1.4],
      density: [.5, 1.6], glow: [.75, 1.4],
    },
  },
  response: { intensityRise: 5, intensityFall: 2.5 },
  attack: {
    enabled: true, strength: 1, maxStrength: 2, amplitude: .45,
    lookbackSeconds: .08, noiseFloor: .02, fullRise: .2,
    entryCeiling: .5, entryGain: 2, riseRate: 45, fallRate: 8,
  },
  rendering: {
    maxStrands: 8, halfExtent: 1.4, darkVolumeOpacity: .85,
    // Fine-to-broad blur layers: retain the close halo, suppress distant spill.
    bloomLayerWeights: [1, .85, .45, .15, .03],
  },
  filled: {
    brightness: .6, idleBrightnessBoost: 2,
    musicCoreBoost: 2.7, coreResponse: 1.15,
    musicBloomBoost: .43, bloomResponse: 1.15,
    bloomStrength: .075, idleBloomBoost: .08, bloomRadius: .2, bloomThreshold: .8,
  },
  hover: {
    opacity: .94, width: 3, durationMs: 85,
  },
  brightnessResponse: {
    leadMs: 20, contrast: .8, pulseStrength: 1,
    riseMs: 20, fallMs: 90, pulseRiseMs: 8, pulseFallMs: 100,
    pulseWindowMs: 60, lookbackMs: 70, noiseFloor: .005, fullRise: .1,
  },
  prototype: {
    zoom: { default: 1.25, min: .1, max: 3, step: .05 },
    viewExtent: 2.2,
    // Size references resolve through the full map seating configuration.
    sizes: {
      small: { label: 'Small · Violin', instrument: 'violin' },
      medium: { label: 'Medium · Cello', instrument: 'cello' },
      large: { label: 'Large · Timpani', instrument: 'timpani' },
    },
  },
  constellation: {
    // Keep the Inspector loading light more restrained at close range.
    instrumentLoadingMultiplier: .65,
    enabled: true,
    // The orb contains its own compact glow. Avoid doubling it with legacy effects.
    legacyGhosts: true, legacyActivityRings: false,
  },
}

export type OrbSize = keyof typeof liquidOrbConfig.prototype.sizes

export type FilledNodeSettings = typeof liquidOrbConfig.filled

export type BrightnessResponseSettings = typeof liquidOrbConfig.brightnessResponse

export type OrbHoverSettings = typeof liquidOrbConfig.hover

export const musicalCoreLift = (signal: number, settings: FilledNodeSettings) =>
  settings.musicCoreBoost * signal ** settings.coreResponse

// Focused cores already have twice the resting luminance, so they need
// less additional lift to reach the same perceived illumination range.
export const focusedCoreLiftScale = .67
export const coreTint = (lift: number) => Math.min(.1, lift * .045)

export const musicalBloomLift = (signal: number, settings: FilledNodeSettings) =>
  settings.musicBloomBoost * signal ** settings.bloomResponse

export const filledBloomEmission = (brightness: number, bloomLift: number, settings: FilledNodeSettings, fade = 1, idle = 0) =>
  (brightness + .25 * fade) * (settings.bloomStrength + bloomLift + idle * settings.idleBloomBoost) / .1
