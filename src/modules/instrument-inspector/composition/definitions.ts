import authored from './inspector-compositions.json'
import type { OrchestraInstrument } from '../../../domain/orchestra'

export type InspectorProfile = 'landscape' | 'portrait'
export type Rotation = readonly [number, number, number]
export type ModelPosition = readonly [number, number]
export const centeredModelPosition: ModelPosition = [0, 0]
export type CaptionAnchor = readonly [number, number]
export type InspectorComposition = {
  model: { rotation: Rotation; scale: number; position?: ModelPosition }
  caption?: { position: CaptionAnchor }
}
export type InspectorCompositions = Record<string, Partial<Record<InspectorProfile, InspectorComposition>>>

export const defaultInspectorComposition: InspectorComposition = { model: { rotation: [0, 0, 0], scale: 1 } }

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

function tuple(value: unknown, length: number, min: number, max: number): value is number[] {
  return Array.isArray(value) && value.length === length
    && value.every(n => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max)
}

export function readInspectorComposition(value: unknown): InspectorComposition {
  const entry = record(value)
  const model = record(entry.model)
  const caption = record(entry.caption)
  return {
    model: {
      rotation: tuple(model.rotation, 3, -360, 360) ? [model.rotation[0], model.rotation[1], model.rotation[2]] : defaultInspectorComposition.model.rotation,
      scale: typeof model.scale === 'number' && Number.isFinite(model.scale)
        ? Math.min(1, Math.max(0.1, model.scale)) : 1,
      ...(tuple(model.position, 2, -1, 1) ? { position: [model.position[0], model.position[1]] } : {}),
    },
    ...(tuple(caption.position, 2, 0, 1) ? { caption: { position: [caption.position[0], caption.position[1]] } } : {}),
  }
}

export function readInspectorCompositions(value: unknown): InspectorCompositions {
  return Object.fromEntries(Object.entries(record(value)).filter(([id]) => /^[a-zA-Z][a-zA-Z0-9]*$/.test(id))
    .map(([id, entry]) => [id, Object.fromEntries((['landscape', 'portrait'] as const)
      .filter(profile => record(entry)[profile] !== undefined)
      .map(profile => [profile, readInspectorComposition(record(entry)[profile])]))]))
}

export const inspectorCompositions = readInspectorCompositions(authored)

export function inspectorCompositionFor(id: OrchestraInstrument, profile: InspectorProfile) {
  return Object.hasOwn(inspectorCompositions, id)
    ? inspectorCompositions[id][profile] ?? defaultInspectorComposition : defaultInspectorComposition
}
