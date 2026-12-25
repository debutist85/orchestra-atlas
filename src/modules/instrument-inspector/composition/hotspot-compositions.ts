import authored from './hotspot-compositions.json'
import type { OrchestraInstrument } from '../../../domain/orchestra'
import type { CameraPreset } from '../content/anatomy-camera'
import type { CaptionAnchor, InspectorProfile, ModelPosition } from './definitions'

export type HotspotComposition = {
  camera?: CameraPreset
  position?: ModelPosition
  description?: { position: CaptionAnchor }
}

type Profiles = Partial<Record<InspectorProfile, HotspotComposition>>
type LegacyCamera = (profile: InspectorProfile) => { exact?: CameraPreset; fallback?: CameraPreset }

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

function tuple(value: unknown, length: number, min = -Infinity, max = Infinity): value is number[] {
  return Array.isArray(value) && value.length === length && value.every(n => Number.isFinite(n) && n >= min && n <= max)
}

export function readHotspotComposition(value: unknown): HotspotComposition {
  const { camera: input, position, description: note } = record(value)
  const { position: eye, target, duration } = record(input)
  const anchor = record(note).position
  const camera: CameraPreset | undefined = tuple(eye, 3) && tuple(target, 3) && eye.some((n, i) => n !== target[i])
    ? { position: [eye[0], eye[1], eye[2]], target: [target[0], target[1], target[2]],
      ...(typeof duration === 'number' && Number.isFinite(duration) && duration >= 0 ? { duration } : {}) }
    : undefined
  return {
    ...(camera && { camera }),
    ...(tuple(position, 2, -1, 1) && { position: [position[0], position[1]] }),
    ...(tuple(anchor, 2, 0, 1) && { description: { position: [anchor[0], anchor[1]] } }),
  }
}

const compositions = new Map(Object.entries(authored).map(([id, parts]) => [
  id, new Map(Object.entries(parts).map(([part, profiles]) => [
    part, Object.fromEntries(Object.entries(profiles).map(([profile, value]) => [profile, readHotspotComposition(value)])) as Profiles,
  ])),
]))

export function resolveHotspotComposition(
  profiles: Profiles | undefined, profile: InspectorProfile, legacy: LegacyCamera, preview?: HotspotComposition,
): HotspotComposition {
  const entry = profiles?.[profile]
  const other = profiles?.[profile === 'portrait' ? 'landscape' : 'portrait']
  const { exact, fallback } = legacy(profile)
  return {
    camera: preview?.camera ?? entry?.camera ?? exact ?? other?.camera ?? fallback,
    position: preview?.position ?? entry?.position,
    description: preview?.description ?? entry?.description,
  }
}

export function hotspotCompositionFor(id: OrchestraInstrument, part: string, profile: InspectorProfile, legacy: LegacyCamera, preview?: HotspotComposition) {
  return resolveHotspotComposition(compositions.get(id)?.get(part), profile, legacy, preview)
}
